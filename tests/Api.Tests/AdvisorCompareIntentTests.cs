using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Advisor.Services;
using Api.Modules.Inventory.Models;
using Xunit;

namespace Api.Tests;

public sealed class AdvisorCompareIntentTests
{
    private const string OffTopicMessage = "Solo puedo ayudarte con preguntas sobre las laptops que seleccionaste.";

    private static readonly LaptopModel[] Catalog =
    [
        CreateModel(1, "Office Basic", 12_000m, ram: 8, storage: 256, gpu: null, vram: null, level: "básico"),
        CreateModel(2, "Creator Max", 30_000m, ram: 32, storage: 512, gpu: "RTX 4060", vram: 8, level: "alto"),
        CreateModel(3, "Storage Plus", 20_000m, ram: 16, storage: 2048, gpu: "RTX 3050", vram: 4, level: "medio")
    ];

    [Theory]
    [InlineData("¿Cuál es mejor?", ComparisonIntent.Best)]
    [InlineData("Diferencias clave", ComparisonIntent.Differences)]
    [InlineData("¿Cuál rinde más para mi uso?", ComparisonIntent.UseFit)]
    [InlineData("¿Mejor relación calidad-precio?", ComparisonIntent.Value)]
    [InlineData("Cuéntame sus ventajas", ComparisonIntent.Other)]
    [InlineData("¿Sirve para mi uso?", ComparisonIntent.UseFit)]
    [InlineData("¿Vale lo que cuesta?", ComparisonIntent.Value)]
    [InlineData("¿Cuál me llevo?", ComparisonIntent.Best)]
    [InlineData("Compara la Office vs la Creator", ComparisonIntent.Differences)]
    [InlineData("¿cuánto es 2+2?", ComparisonIntent.Other)]
    public void QuickButtonsAndFreeQuestionsMapToTheirIntent(string question, ComparisonIntent expected)
    {
        Assert.Equal(expected, ComparisonIntentClassifier.Classify(question));
    }

    [Fact]
    public async Task FourQuickButtonsGiveFourDifferentLocalAnswers()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));
        string[] buttons =
        [
            "¿Cuál es mejor?",
            "Diferencias clave",
            "¿Cuál rinde más para mi uso?",
            "¿Mejor relación calidad-precio?"
        ];

        var answers = new List<string>();
        foreach (var question in buttons)
        {
            var response = await service.CompareAsync(
                new AdvisorCompareRequest { ModelIds = [1, 2], Question = question, Needs = "edición de video" },
                CancellationToken.None);
            Assert.False(response.UsedAi);
            Assert.NotEqual(OffTopicMessage, response.Answer);
            answers.Add(response.Answer);
        }

        Assert.Equal(4, answers.Distinct().Count());
    }

    [Fact]
    public async Task LocalBestNamesOneWinnerWithAReasonAndATradeOff()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 3], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        Assert.StartsWith("Te recomiendo Marca de prueba Storage Plus", response.Answer);
        Assert.Contains("Como contra", response.Answer);
        Assert.Contains("Marca de prueba Office Basic", response.Answer);
    }

    [Fact]
    public async Task LocalDifferencesListsFactsWithoutAWinner()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "Diferencias clave", Needs = "edición" },
            CancellationToken.None);

        Assert.Contains("Precio:", response.Answer);
        Assert.Contains("Memoria:", response.Answer);
        Assert.Contains("Almacenamiento", response.Answer);
        Assert.Contains("$12,000", response.Answer);
        Assert.Contains("32 GB", response.Answer);
        Assert.DoesNotContain("recomiendo", response.Answer, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("mejor", response.Answer, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("destaca", response.Answer, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task LocalUseFitPicksTheModelForTheNeedsAndCitesItsSpecs()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál rinde más para mi uso?", Needs = "juegos con RTX 4060" },
            CancellationToken.None);

        Assert.Contains("Marca de prueba Creator Max", response.Answer);
        Assert.Contains("RTX 4060", response.Answer);
        Assert.Contains("32 GB", response.Answer);
    }

    [Fact]
    public async Task LocalUseFitSaysWhenNeedsAreMissing()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál rinde más para mi uso?" },
            CancellationToken.None);

        Assert.StartsWith("No me dijiste para qué la usarás", response.Answer);
    }

    [Fact]
    public async Task LocalValueNamesTheBestValueWithFigures()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2, 3], Question = "¿Mejor relación calidad-precio?" },
            CancellationToken.None);

        Assert.StartsWith("La mejor relación calidad-precio es Marca de prueba Storage Plus", response.Answer);
        Assert.Contains("$20,000", response.Answer);
        Assert.Contains("por cada $10,000", response.Answer);
    }

    [Fact]
    public async Task SingleModelButtonsGiveDifferentAnswers()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));
        string[] buttons = ["Cuéntame sus ventajas", "¿Sirve para mi uso?", "¿Vale lo que cuesta?"];

        var answers = new List<string>();
        foreach (var question in buttons)
        {
            var response = await service.CompareAsync(
                new AdvisorCompareRequest { ModelIds = [2], Question = question, Needs = "edición de video" },
                CancellationToken.None);
            Assert.NotEqual(OffTopicMessage, response.Answer);
            Assert.Contains("Creator Max", response.Answer);
            answers.Add(response.Answer);
        }

        Assert.Equal(3, answers.Distinct().Count());
    }

    [Theory]
    [InlineData("¿cuánto es 2+2?")]
    [InlineData("¿Quién ganó el mundial?")]
    public async Task OffTopicQuestionIsRefusedLocally(string question)
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = question },
            CancellationToken.None);

        Assert.Equal(OffTopicMessage, response.Answer);
        Assert.False(response.UsedAi);
        Assert.Equal([1L, 2L], response.Models.Select(model => model.ModelId));
    }

    [Fact]
    public async Task QuestionNamingASelectedModelIsNotRefused()
    {
        var service = CreateService(new FakeAi(isConfigured: false, result: null));

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Qué tal la Creator Max?" },
            CancellationToken.None);

        Assert.NotEqual(OffTopicMessage, response.Answer);
    }

    [Fact]
    public async Task AiMarkingTheQuestionIrrelevantYieldsTheFixedMessageWithoutLeakingAiText()
    {
        var ai = new FakeAi(isConfigured: true, result: new ComparisonAiAnswer(false, "2 + 2 = 4"));
        var service = CreateService(ai);

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿cuánto es 2+2?" },
            CancellationToken.None);

        Assert.Equal(OffTopicMessage, response.Answer);
        Assert.True(response.UsedAi);
        Assert.DoesNotContain("4", response.Answer);
        Assert.Equal(1, ai.CallCount);
    }

    [Fact]
    public async Task AiMarkingAnOnTopicQuestionIrrelevantStillRefuses()
    {
        var ai = new FakeAi(isConfigured: true, result: new ComparisonAiAnswer(false, null));
        var service = CreateService(ai);

        var response = await service.CompareAsync(
            new AdvisorCompareRequest { ModelIds = [1, 2], Question = "¿Cuál es mejor?" },
            CancellationToken.None);

        Assert.Equal(OffTopicMessage, response.Answer);
        Assert.True(response.UsedAi);
    }

    [Fact]
    public async Task ContactDetailsAreStillRemovedBeforeCallingAi()
    {
        var ai = new FakeAi(isConfigured: true, result: new ComparisonAiAnswer(true, "Respuesta."));
        var service = CreateService(ai);

        var response = await service.CompareAsync(
            new AdvisorCompareRequest
            {
                ModelIds = [1, 2],
                Question = "Diferencias clave, escribe a ana@example.com",
                Needs = "llamar al +52 55 1234 5678"
            },
            CancellationToken.None);

        Assert.Equal("Respuesta.", response.Answer);
        Assert.True(response.UsedAi);
        Assert.DoesNotContain("ana@example.com", ai.LastQuestion);
        Assert.DoesNotContain("1234 5678", ai.LastNeeds);
    }

    private static RecommendationService CreateService(FakeAi ai) =>
        new(new FakeRepository(Catalog), ai);

    private static LaptopModel CreateModel(
        long id,
        string name,
        decimal price,
        int? ram,
        int storage,
        string? gpu,
        decimal? vram,
        string? level) => new()
        {
            Id = id,
            Name = name,
            Price = price,
            RamGb = ram,
            StorageGb = storage,
            StorageType = "SSD",
            ProcessorOrChip = "CPU de prueba",
            Gpu = gpu,
            GpuVramGb = vram,
            GpuLevel = level,
            Brand = new Brand { Id = 1, Name = "Marca de prueba" },
            Units = [new LaptopUnit { Id = id * 100, Status = "disponible" }]
        };

    private sealed class FakeRepository(IReadOnlyList<LaptopModel> models) : IAdvisorRepository
    {
        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsWithinBudgetAsync(
            decimal budget,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(models.Where(model => model.Price <= budget).ToArray());

        public Task<IReadOnlyList<string>> GetCatalogBrandNamesAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<string>>(models.Select(model => model.Brand.Name).Distinct().ToArray());

        public Task<decimal?> GetMaximumAvailablePriceAsync(CancellationToken cancellationToken) =>
            Task.FromResult(models.Select(model => (decimal?)model.Price).Max());

        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsByIdsAsync(
            IReadOnlyCollection<long> modelIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(models.Where(model => modelIds.Contains(model.Id)).ToArray());
    }

    private sealed class FakeAi(bool isConfigured, ComparisonAiAnswer? result) : IRecommendationAiClient
    {
        public bool IsConfigured { get; } = isConfigured;
        public int CallCount { get; private set; }
        public string? LastQuestion { get; private set; }
        public string? LastNeeds { get; private set; }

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
            return Task.FromResult(result);
        }
    }
}
