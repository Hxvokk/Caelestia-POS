using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Advisor.Services;
using Api.Modules.Inventory.Models;
using Xunit;

namespace Api.Tests;

public sealed class RecommendationServiceTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task EachUseGetsItsOwnBestModelsInsteadOfTheSameThree(bool useAi)
    {
        var gaming = await IdsFor("Necesito una laptop para videojuegos", 50_000m, useAi);
        var programming = await IdsFor("Necesito una laptop para programación", 50_000m, useAi);
        var office = await IdsFor("Necesito una laptop para oficina", 50_000m, useAi);
        var design = await IdsFor("Necesito una laptop para diseño", 50_000m, useAi);

        Assert.Equal(new long[] { 4, 5, 6 }, gaming.OrderBy(id => id));
        Assert.Equal(new long[] { 3, 5, 6 }, programming.OrderBy(id => id));
        Assert.Equal(new long[] { 3, 4, 6 }, office.OrderBy(id => id));
        Assert.Contains(6L, design);
        Assert.NotEqual(gaming.OrderBy(id => id), office.OrderBy(id => id));
        Assert.NotEqual(gaming.OrderBy(id => id), programming.OrderBy(id => id));
    }

    [Theory]
    [InlineData("Necesito una laptop para videojuegos")]
    [InlineData("Necesito una laptop para oficina")]
    [InlineData("Necesito una laptop para programación")]
    [InlineData("Necesito una laptop para diseño")]
    public async Task NeverRecommendsAMachineFarBelowTheBudget(string needs)
    {
        // With $50,000 nothing under $30,000 makes sense, even for office work.
        var ids = await IdsFor(needs, 50_000m, useAi: false);

        Assert.DoesNotContain(1L, ids);
        Assert.DoesNotContain(2L, ids);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ALowerBudgetStaysCloseToItAndStillFitsTheUse(bool useAi)
    {
        // With $40,000 only two models reach the 60% floor, so the three closest to the budget are used.
        var gaming = await IdsFor("Necesito una laptop para videojuegos", 40_000m, useAi);
        var office = await IdsFor("Necesito una laptop para oficina", 40_000m, useAi);

        Assert.Equal(4L, gaming.First());
        Assert.DoesNotContain(5L, gaming);
        Assert.DoesNotContain(6L, office);
        Assert.DoesNotContain(1L, gaming);
        Assert.DoesNotContain(1L, office);
    }

    [Fact]
    public async Task AnAiHintCannotPushWeakModelsAheadOfTheBestFitForTheUse()
    {
        var gaming = await IdsFor("Necesito una laptop para videojuegos", 50_000m, useAi: true, ai: [1, 2, 3]);

        Assert.Equal(new long[] { 4, 5, 6 }, gaming.OrderBy(id => id));
    }

    private static async Task<long[]> IdsFor(string needs, decimal budget, bool useAi, long[]? ai = null)
    {
        var service = new RecommendationService(
            new FakeAdvisorRepository(UseCatalog()),
            new FakeRecommendationAiClient(useAi, ai ?? [1, 2, 3]));
        var result = await service.RecommendAsync(
            new LaptopRecommendationRequest { Budget = budget, Needs = needs },
            CancellationToken.None);
        return result.Recommendations.Select(model => model.ModelId).ToArray();
    }

    private static LaptopModel[] UseCatalog() =>
    [
        Detailed(1, "Oficina Básica", 12_000m, 8, 256, "Intel Core 3 100U"),
        Detailed(2, "Oficina Plus", 18_000m, 16, 512, "Intel Core 5 120U"),
        Detailed(3, "Dev Pro", 32_000m, 32, 1024, "AMD Ryzen 7 7840HS", "Radeon 780M", "básico", null),
        Detailed(4, "Gamer RTX", 38_000m, 16, 512, "Intel Core i7-13700H", "RTX 4060", "alto", 8m),
        Detailed(5, "Gamer Ultra", 49_000m, 32, 1024, "Intel Core i9-14900HX", "RTX 4070", "alto", 8m),
        Detailed(6, "Creator", 45_000m, 32, 2048, "AMD Ryzen 9 7945HX", "RTX 4060", "alto", 8m)
    ];

    private static LaptopModel Detailed(
        long id,
        string name,
        decimal price,
        int ram,
        int storage,
        string processor,
        string? gpu = null,
        string? level = null,
        decimal? vram = null)
    {
        var model = CreateModel(id, name, price, ram, storage, gpu);
        model.ProcessorOrChip = processor;
        model.GpuLevel = level;
        model.GpuVramGb = vram;
        return model;
    }

    [Fact]
    public async Task LocalFallbackOnlyReturnsCandidatesWithinBudgetAndExplicitRequirements()
    {
        var models = new[]
        {
            CreateModel(1, "ThinkPad Pro", 24_000m, ram: 16, storage: 512, gpu: "RTX 4050"),
            CreateModel(2, "ThinkPad Air", 21_000m, ram: 8, storage: 512, gpu: "RTX 4050"),
            CreateModel(3, "Gaming Pro", 32_000m, ram: 32, storage: 1024, gpu: "RTX 4070"),
            CreateModel(4, "Office Pro", 20_000m, ram: 16, storage: 256, gpu: null)
        };
        var ai = new FakeRecommendationAiClient(isConfigured: false, rankedIds: null);
        var service = new RecommendationService(new FakeAdvisorRepository(models), ai);

        var response = await service.RecommendAsync(
            new LaptopRecommendationRequest
            {
                Budget = 25_000m,
                Needs = "trabajo de diseño",
                MinimumRamGb = 16,
                MinimumStorageGb = 512,
                RequiredGpu = "RTX 4050"
            },
            CancellationToken.None);

        Assert.Equal("recomendado", response.Status);
        Assert.False(response.UsedAi);
        var recommendation = Assert.Single(response.Recommendations);
        Assert.Equal(1, recommendation.ModelId);
        Assert.Contains("Cumple la memoria mínima", recommendation.MatchSummary);
    }

    [Fact]
    public async Task AiCanOnlyOrderCandidatesThatPassedBackendValidation()
    {
        var models = new[]
        {
            CreateModel(1, "Workstation A", 24_000m, ram: 16, storage: 512, gpu: "RTX 4050"),
            CreateModel(2, "Workstation B", 23_000m, ram: 16, storage: 512, gpu: "RTX 4060")
        };
        var ai = new FakeRecommendationAiClient(isConfigured: true, rankedIds: [999, 2, 1]);
        var service = new RecommendationService(new FakeAdvisorRepository(models), ai);

        var response = await service.RecommendAsync(
            new LaptopRecommendationRequest
            {
                Budget = 25_000m,
                Needs = "edición de video",
                MinimumRamGb = 16,
                MinimumStorageGb = 512,
                RequiredGpu = "RTX 40"
            },
            CancellationToken.None);

        Assert.True(response.UsedAi);
        Assert.Equal([2L, 1L], response.Recommendations.Select(item => item.ModelId));
    }

    [Fact]
    public async Task ContactDetailsAreRedactedBeforeCallingAi()
    {
        var model = CreateModel(1, "Model A", 10_000m, ram: 8, storage: 256, gpu: null);
        var ai = new FakeRecommendationAiClient(isConfigured: true, rankedIds: [1]);
        var service = new RecommendationService(new FakeAdvisorRepository([model]), ai);

        await service.RecommendAsync(
            new LaptopRecommendationRequest
            {
                Budget = 12_000m,
                Needs = "Oficina para ana@example.com, llamar al +52 55 1234 5678"
            },
            CancellationToken.None);

        Assert.NotNull(ai.LastNeeds);
        Assert.DoesNotContain("ana@example.com", ai.LastNeeds);
        Assert.DoesNotContain("1234 5678", ai.LastNeeds);
        Assert.Contains("[correo omitido]", ai.LastNeeds);
        Assert.Contains("[teléfono omitido]", ai.LastNeeds);
    }

    [Fact]
    public async Task ReturnsClearNoCandidatesMessageWhenNothingMeetsRequirements()
    {
        var model = CreateModel(1, "Basic Laptop", 15_000m, ram: 8, storage: 256, gpu: null);
        var ai = new FakeRecommendationAiClient(isConfigured: true, rankedIds: [1]);
        var service = new RecommendationService(new FakeAdvisorRepository([model]), ai);

        var response = await service.RecommendAsync(
            new LaptopRecommendationRequest
            {
                Budget = 10_000m,
                Needs = "estudio",
                MinimumRamGb = 16
            },
            CancellationToken.None);

        Assert.Equal("sin_candidatos", response.Status);
        Assert.Empty(response.Recommendations);
        Assert.False(response.UsedAi);
        Assert.Null(ai.LastNeeds);
    }

    [Theory]
    [InlineData("Apple")]
    [InlineData("MacBook")]
    public async Task RequestedBrandWinsBeforePriceFitAndAiRanking(string requestedBrand)
    {
        var models = new[]
        {
            CreateModel(1, "MacBook Neo", 20_000m, 16, 512, null, "Apple"),
            CreateModel(2, "Acer 1", 61_000m, 32, 1024, "RTX 4070", "Acer"),
            CreateModel(3, "Acer 2", 62_000m, 32, 1024, "RTX 4070", "Acer"),
            CreateModel(4, "Acer 3", 63_000m, 32, 1024, "RTX 4070", "Acer")
        };
        var service = new RecommendationService(new FakeAdvisorRepository(models), new FakeRecommendationAiClient(true, [2, 3, 4]));

        var result = await service.RecommendAsync(
            new LaptopRecommendationRequest { Needs = $"{requestedBrand} para diseño gráfico", Budget = 70_000m }, CancellationToken.None);

        Assert.Collection(result.Recommendations, model => Assert.Equal(1L, model.ModelId));
    }

    [Fact]
    public async Task RequestedBrandOutsideTheBudgetReturnsLabeledAlternatives()
    {
        var models = new[]
        {
            CreateModel(1, "MacBook", 70_001m, 16, 512, null, "Apple"),
            CreateModel(2, "Acer", 61_000m, 32, 1024, null, "Acer")
        };
        var service = new RecommendationService(new FakeAdvisorRepository(models), new FakeRecommendationAiClient(false, null));

        var result = await service.RecommendAsync(
            new LaptopRecommendationRequest { Needs = "Apple para diseño gráfico", Budget = 70_000m }, CancellationToken.None);

        Assert.Collection(result.Recommendations, model => Assert.Equal(2L, model.ModelId));
        Assert.Contains("No hay modelos Apple con stock que cumplan el presupuesto y los requisitos", result.Message);
        Assert.Contains("otras marcas", result.Message);
    }

    private static LaptopModel CreateModel(
        long id,
        string name,
        decimal price,
        int? ram,
        int storage,
        string? gpu,
        string brand = "Marca de prueba") =>
        new()
        {
            Id = id,
            Name = name,
            Price = price,
            RamGb = ram,
            StorageGb = storage,
            ProcessorOrChip = "CPU de prueba",
            Gpu = gpu,
            Brand = new Brand { Id = 1, Name = brand }
        };

    private sealed class FakeAdvisorRepository(IReadOnlyList<LaptopModel> models) : IAdvisorRepository
    {
        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsWithinBudgetAsync(
            decimal budget,
            CancellationToken cancellationToken) =>
            Task.FromResult(models);

        public Task<IReadOnlyList<string>> GetCatalogBrandNamesAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<string>>(models.Select(model => model.Brand.Name).Distinct().ToArray());

        public Task<decimal?> GetMaximumAvailablePriceAsync(CancellationToken cancellationToken) =>
            Task.FromResult<decimal?>(null);

        public Task<IReadOnlyList<LaptopModel>> GetAvailableModelsByIdsAsync(
            IReadOnlyCollection<long> modelIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(
                models.Where(model => modelIds.Contains(model.Id)).ToArray());
    }

    private sealed class FakeRecommendationAiClient(
        bool isConfigured,
        IReadOnlyList<long>? rankedIds) : IRecommendationAiClient
    {
        public bool IsConfigured { get; } = isConfigured;
        public string? LastNeeds { get; private set; }

        public Task<IReadOnlyList<long>?> RankAsync(
            string needs,
            string? software,
            string? resolution,
            IReadOnlyList<LaptopModel> candidates,
            CancellationToken cancellationToken)
        {
            LastNeeds = needs;
            return Task.FromResult(rankedIds);
        }

        public Task<ComparisonAiAnswer?> AnswerComparisonAsync(
            string question,
            string? needs,
            IReadOnlyList<LaptopModel> models,
            CancellationToken cancellationToken) =>
            Task.FromResult<ComparisonAiAnswer?>(null);
    }
}
