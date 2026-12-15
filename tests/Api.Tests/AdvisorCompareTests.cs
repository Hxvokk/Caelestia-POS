using System.ComponentModel.DataAnnotations;
using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Controllers;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Advisor.Services;
using Api.Modules.Inventory.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Xunit;

namespace Api.Tests;

public sealed class AdvisorCompareTests
{
    private static readonly LaptopModel[] Catalog =
    [
        CreateModel(1, "Office Basic", 12_000m, ram: 8, unified: null, storage: 256, gpu: null, vram: null, level: "básico"),
        CreateModel(2, "Creator Max", 30_000m, ram: 32, unified: null, storage: 512, gpu: "RTX 4060", vram: 8, level: "alto"),
        CreateModel(3, "Storage Plus", 20_000m, ram: 16, unified: null, storage: 2048, gpu: "RTX 3050", vram: 4, level: "medio")
    ];

    [Fact]
    public async Task UsesAiAnswerWhenAvailable()
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: "  Creator Max es mejor para edición.  ");
        var controller = CreateController(ai);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        var response = AssertOk(result);
        Assert.True(response.UsedAi);
        Assert.Equal("Creator Max es mejor para edición.", response.Answer);
        Assert.Equal([1L, 2L], response.Models.Select(model => model.ModelId));
        Assert.Equal("Creator Max", response.Models[1].ModelName);
        Assert.Equal("Marca de prueba", response.Models[1].BrandName);
        Assert.Equal([1L, 2L], ai.LastModels!.Select(model => model.Id));
        Assert.Equal(1, ai.CallCount);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task BlankOrNullAiAnswerFallsBackToLocalRules(string? aiAnswer)
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: aiAnswer);
        var controller = CreateController(ai);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál es más barata?" },
            CancellationToken.None);

        var response = AssertOk(result);
        Assert.False(response.UsedAi);
        Assert.Contains("Office Basic", response.Answer);
        Assert.Equal(1, ai.CallCount);
    }

    [Fact]
    public async Task AiAnswerShowsComparedModelPricesWithDollarSignAndThousandsCommas()
    {
        var models = new[]
        {
            CreateModel(1, "Nitro V 16", 46899m, ram: 32, unified: null, storage: 1000, gpu: "RTX 5070", vram: 8, level: "alto"),
            CreateModel(2, "Aspire 14 AI", 24079m, ram: 32, unified: null, storage: 1000, gpu: "Intel Arc 140V", vram: null, level: "básico")
        };
        var ai = new FakeComparisonAiClient(
            isConfigured: true,
            answer: "Nitro V 16: precio 46899. Aspire 14 AI por 24079 con 1000 GB y 32 GB.");
        var controller = CreateController(ai, models);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "Diferencias clave" },
            CancellationToken.None);

        var response = AssertOk(result);
        Assert.Equal("Nitro V 16: precio $46,899. Aspire 14 AI por $24,079 con 1000 GB y 32 GB.", response.Answer);
    }

    [Fact]
    public async Task WithoutApiKeyUsesLocalRulesAndNeverCallsAi()
    {
        var ai = new FakeComparisonAiClient(isConfigured: false, answer: "no debe usarse");
        var controller = CreateController(ai);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        var response = AssertOk(result);
        Assert.False(response.UsedAi);
        Assert.NotEqual("no debe usarse", response.Answer);
        Assert.False(string.IsNullOrWhiteSpace(response.Answer));
        Assert.Equal(0, ai.CallCount);
    }

    [Fact]
    public async Task UnknownModelIsRejectedWithSpanishProblem()
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: "x");
        var controller = CreateController(ai);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 999], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        AssertUnavailableProblem(result);
        Assert.Equal(0, ai.CallCount);
    }

    [Fact]
    public async Task ModelWithoutAvailableUnitsIsRejectedWithSpanishProblem()
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: "x");
        var soldOut = CreateModel(4, "Sold Out", 15_000m, ram: 16, unified: null, storage: 512, gpu: null, vram: null, level: null, availableUnits: 0);
        var controller = CreateController(ai, [.. Catalog, soldOut]);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1, 4], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        AssertUnavailableProblem(result);
        Assert.Equal(0, ai.CallCount);
    }

    [Fact]
    public async Task ContactDetailsAreRemovedBeforeCallingAi()
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: "Respuesta.");
        var controller = CreateController(ai);

        await controller.Compare(
            new AdvisorCompareRequest
            {
                ModelIds = [1, 2],
                Question = "¿Cuál le conviene? escribir a ana@example.com",
                Needs = "Diseño, llamar al +52 55 1234 5678"
            },
            CancellationToken.None);

        Assert.NotNull(ai.LastQuestion);
        Assert.DoesNotContain("ana@example.com", ai.LastQuestion);
        Assert.Contains("[correo omitido]", ai.LastQuestion);
        Assert.NotNull(ai.LastNeeds);
        Assert.DoesNotContain("1234 5678", ai.LastNeeds);
        Assert.Contains("[teléfono omitido]", ai.LastNeeds);
    }

    [Theory]
    [InlineData("¿Cuál tiene mejor precio?", "Office Basic")]
    [InlineData("¿Cuál es más económica?", "Office Basic")]
    [InlineData("¿Cuál tiene más RAM?", "Creator Max")]
    [InlineData("¿Cuál tiene más memoria?", "Creator Max")]
    [InlineData("¿Cuál tiene más almacenamiento?", "Storage Plus")]
    [InlineData("¿Cuál tiene el SSD más grande?", "Storage Plus")]
    [InlineData("¿Cuál tiene mejor GPU?", "Creator Max")]
    [InlineData("¿Cuál es mejor para juegos?", "Creator Max")]
    public async Task LocalKeywordRulesNameTheRightModel(string question, string expectedModel)
    {
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2, 3], Question = question },
            CancellationToken.None);

        Assert.False(response.UsedAi);
        Assert.Contains(expectedModel, FirstSentence(response.Answer));
        Assert.True(CountSentences(response.Answer) <= 3);
    }

    [Fact]
    public async Task LocalGpuRuleSaysDataIsMissingWhenNoGpuInformationExists()
    {
        var first = CreateModel(10, "Plain A", 10_000m, ram: 8, unified: null, storage: 256, gpu: null, vram: null, level: null);
        var second = CreateModel(11, "Plain B", 11_000m, ram: 8, unified: null, storage: 256, gpu: null, vram: null, level: null);
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null), [first, second]);

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [10, 11], Question = "¿Cuál tiene mejor gráfica?" },
            CancellationToken.None);

        Assert.Contains("no tiene datos suficientes", response.Answer);
    }

    [Fact]
    public async Task LocalMemoryRuleCountsUnifiedMemory()
    {
        var apple = CreateModel(20, "MacBook Pro", 40_000m, ram: null, unified: 36, storage: 512, gpu: null, vram: null, level: "alto");
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null), [.. Catalog, apple]);

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [2, 20], Question = "¿Cuál tiene más memoria?" },
            CancellationToken.None);

        Assert.Contains("MacBook Pro", FirstSentence(response.Answer));
        Assert.Contains("36 GB", response.Answer);
    }

    [Fact]
    public async Task LocalGeneralSummaryMentionsCheapestMemoryStorageAndNeedMatch()
    {
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest
            {
                ModelIds = [1, 2, 3],
                Question = "Dame un resumen de estos modelos",
                Needs = "edición con RTX 4060"
            },
            CancellationToken.None);

        Assert.False(response.UsedAi);
        Assert.Contains("El más económico es Marca de prueba Office Basic", response.Answer);
        Assert.Contains("más memoria: Marca de prueba Creator Max", response.Answer);
        Assert.Contains("más almacenamiento: Marca de prueba Storage Plus", response.Answer);
        Assert.Contains("Para lo que necesitas destaca Marca de prueba Creator Max", response.Answer);
        Assert.True(CountSentences(response.Answer) <= 3);
    }

    [Fact]
    public async Task LocalGeneralSummaryWithoutNeedsOmitsNeedSentence()
    {
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 3], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        Assert.Contains("Office Basic", response.Answer);
        Assert.Contains("Storage Plus", response.Answer);
        Assert.DoesNotContain("Para lo que necesitas", response.Answer);
    }

    [Fact]
    public async Task SingleModelDescribesItsStrengths()
    {
        var service = CreateService(new FakeComparisonAiClient(isConfigured: false, answer: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [2], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        Assert.False(response.UsedAi);
        Assert.StartsWith("Marca de prueba Creator Max ofrece", response.Answer);
        Assert.Contains("32 GB", response.Answer);
        Assert.Contains("RTX 4060", response.Answer);
        Assert.DoesNotContain("El más", response.Answer);
        Assert.Single(response.Models);
    }

    [Fact]
    public async Task BlankQuestionIsRejectedByTheController()
    {
        var ai = new FakeComparisonAiClient(isConfigured: true, answer: "x");
        var controller = CreateController(ai);

        var result = await controller.Compare(
            new AdvisorCompareRequest { ModelIds = [1], Question = "   " },
            CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal("Escribe la pregunta para comparar los modelos.", problem.Title);
        Assert.Equal(0, ai.CallCount);
    }

    [Fact]
    public void ValidRequestPassesValidation()
    {
        var errors = Validate(new AdvisorCompareRequest
        {
            ModelIds = [1, 2, 3],
            Question = new string('a', 300),
            Needs = new string('b', 1000)
        });

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData(new long[0], "Selecciona entre uno y tres modelos para comparar.")]
    [InlineData(new long[] { 1, 2, 3, 4 }, "Selecciona entre uno y tres modelos para comparar.")]
    [InlineData(new long[] { 1, 1 }, "No repitas modelos en la comparación.")]
    [InlineData(new long[] { 0, 2 }, "Los modelos seleccionados no son válidos.")]
    public void InvalidModelIdsAreRejected(long[] modelIds, string message)
    {
        var errors = Validate(new AdvisorCompareRequest { ModelIds = modelIds, Question = "¿Cuál?" });

        var error = Assert.Single(errors);
        Assert.Equal(message, error.ErrorMessage);
        Assert.Contains(nameof(AdvisorCompareRequest.ModelIds), error.MemberNames);
    }

    [Theory]
    [InlineData("", "Escribe la pregunta para comparar los modelos.")]
    [InlineData("   ", "Escribe la pregunta para comparar los modelos.")]
    [InlineData(null, "Escribe la pregunta para comparar los modelos.")]
    public void EmptyQuestionIsRejected(string? question, string message)
    {
        var errors = Validate(new AdvisorCompareRequest { ModelIds = [1], Question = question! });

        var error = Assert.Single(errors);
        Assert.Equal(message, error.ErrorMessage);
        Assert.Contains(nameof(AdvisorCompareRequest.Question), error.MemberNames);
    }

    [Fact]
    public void QuestionOverThreeHundredCharactersIsRejected()
    {
        var errors = Validate(new AdvisorCompareRequest { ModelIds = [1], Question = new string('a', 301) });

        var error = Assert.Single(errors);
        Assert.Equal("La pregunta no puede superar 300 caracteres.", error.ErrorMessage);
    }

    [Fact]
    public void NeedsOverOneThousandCharactersIsRejected()
    {
        var errors = Validate(new AdvisorCompareRequest
        {
            ModelIds = [1],
            Question = "¿Cuál?",
            Needs = new string('a', 1001)
        });

        var error = Assert.Single(errors);
        Assert.Equal("La necesidad no puede superar 1000 caracteres.", error.ErrorMessage);
    }

    private static List<ValidationResult> Validate(AdvisorCompareRequest request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }

    private static AdvisorCompareResponse AssertOk(ActionResult<AdvisorCompareResponse> result)
    {
        var ok = Assert.IsType<OkObjectResult>(result.Result);
        return Assert.IsType<AdvisorCompareResponse>(ok.Value);
    }

    private static void AssertUnavailableProblem(ActionResult<AdvisorCompareResponse> result)
    {
        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
        Assert.Equal("Alguno de los modelos seleccionados ya no está disponible.", problem.Title);
    }

    private static string FirstSentence(string answer) => answer.Split(". ")[0];

    private static int CountSentences(string answer) =>
        answer.Split('.', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Count(sentence => sentence.Length > 0 && !char.IsDigit(sentence[0]));

    private static AdvisorController CreateController(
        FakeComparisonAiClient ai,
        IReadOnlyList<LaptopModel>? models = null) =>
        new(CreateService(ai, models));

    private static RecommendationService CreateService(
        FakeComparisonAiClient ai,
        IReadOnlyList<LaptopModel>? models = null) =>
        new(new StockAwareAdvisorRepository(models ?? Catalog), ai);

    private static LaptopModel CreateModel(
        long id,
        string name,
        decimal price,
        int? ram,
        int? unified,
        int storage,
        string? gpu,
        decimal? vram,
        string? level,
        int availableUnits = 1)
    {
        var model = new LaptopModel
        {
            Id = id,
            Name = name,
            Price = price,
            RamGb = ram,
            UnifiedMemoryGb = unified,
            StorageGb = storage,
            StorageType = "SSD",
            ProcessorOrChip = "CPU de prueba",
            Gpu = gpu,
            GpuVramGb = vram,
            GpuLevel = level,
            Brand = new Brand { Id = 1, Name = "Marca de prueba" }
        };
        for (var index = 0; index < availableUnits; index++)
        {
            model.Units.Add(new LaptopUnit { Id = (id * 100) + index, Status = "disponible", SerialNumber = $"SERIAL-{id}-{index}" });
        }
        model.Units.Add(new LaptopUnit { Id = (id * 100) + 99, Status = "vendida" });
        return model;
    }

    private sealed class StockAwareAdvisorRepository(IReadOnlyList<LaptopModel> models) : IAdvisorRepository
    {
        private IEnumerable<LaptopModel> Available =>
            models.Where(model => model.Units.Any(unit => unit.Status == "disponible"));

        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsWithinBudgetAsync(
            decimal budget,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(
                Available.Where(model => model.Price <= budget).OrderBy(model => model.Price).ToArray());

        public Task<IReadOnlyList<string>> GetCatalogBrandNamesAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<string>>(models.Select(model => model.Brand.Name).Distinct().ToArray());

        public Task<decimal?> GetMaximumAvailablePriceAsync(CancellationToken cancellationToken) =>
            Task.FromResult(Available.Select(model => (decimal?)model.Price).Max());

        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsByIdsAsync(
            IReadOnlyCollection<long> modelIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(
                Available.Where(model => modelIds.Contains(model.Id)).ToArray());
    }

    private sealed class FakeComparisonAiClient(bool isConfigured, string? answer) : IRecommendationAiClient
    {
        public bool IsConfigured { get; } = isConfigured;
        public int CallCount { get; private set; }
        public string? LastQuestion { get; private set; }
        public string? LastNeeds { get; private set; }
        public IReadOnlyList<LaptopModel>? LastModels { get; private set; }

        public Task<IReadOnlyList<long>?> RankAsync(
            string needs,
            string? software,
            string? resolution,
            IReadOnlyList<LaptopModel> candidates,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<long>?>(null);

        public Task<ComparisonAiAnswer?> AnswerComparisonAsync(
            string question,
            string? needs,
            IReadOnlyList<LaptopModel> models,
            CancellationToken cancellationToken)
        {
            CallCount++;
            LastQuestion = question;
            LastNeeds = needs;
            LastModels = models;
            return Task.FromResult(answer is null ? null : new ComparisonAiAnswer(true, answer));
        }
    }
}
