using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Controllers;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Advisor.Services;
using Api.Modules.Inventory.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Xunit;

namespace Api.Tests;

public sealed class RecommendationBudgetTests
{
    [Fact]
    public async Task BudgetAboveMostExpensiveAvailableModelIsRejectedWithSpanishProblem()
    {
        var ai = new FakeRecommendationAiClient(isConfigured: true, rankedIds: [1]);
        var controller = CreateController(
            ai,
            CreateModel(1, "Office", 15_000m, availableUnits: 1),
            CreateModel(2, "Studio", 20_999m, availableUnits: 2),
            CreateModel(3, "Gaming", 45_000m, availableUnits: 0));

        var result = await controller.Recommend(
            new LaptopRecommendationRequest { Budget = 21_000m, Needs = "oficina" },
            CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
        Assert.Equal("El presupuesto máximo permitido es $20,999.00.", problem.Title);
        Assert.Null(ai.LastNeeds);
    }

    [Fact]
    public async Task BudgetEqualToMostExpensiveAvailableModelIsAccepted()
    {
        var ai = new FakeRecommendationAiClient(isConfigured: false, rankedIds: null);
        var controller = CreateController(
            ai,
            CreateModel(1, "Office", 15_000m, availableUnits: 1),
            CreateModel(2, "Studio", 20_999m, availableUnits: 2));

        var result = await controller.Recommend(
            new LaptopRecommendationRequest { Budget = 20_999m, Needs = "oficina" },
            CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<LaptopRecommendationResponse>(ok.Value);
        Assert.Equal("recomendado", response.Status);
        Assert.Equal([1L, 2L], response.Recommendations.Select(item => item.ModelId));
    }

    [Fact]
    public async Task WithoutStockTheCapFallsBackToOneHundredThousand()
    {
        var ai = new FakeRecommendationAiClient(isConfigured: false, rankedIds: null);
        var controller = CreateController(
            ai,
            CreateModel(1, "Gaming", 45_000m, availableUnits: 0));

        var atFallback = await controller.Recommend(
            new LaptopRecommendationRequest { Budget = 100_000m, Needs = "juegos" },
            CancellationToken.None);
        var overFallback = await controller.Recommend(
            new LaptopRecommendationRequest { Budget = 100_000.01m, Needs = "juegos" },
            CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(atFallback.Result);
        Assert.Equal("sin_candidatos", Assert.IsType<LaptopRecommendationResponse>(ok.Value).Status);
        var badRequest = Assert.IsType<BadRequestObjectResult>(overFallback.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal("El presupuesto máximo permitido es $100,000.00.", problem.Title);
    }

    [Fact]
    public async Task InRangeBudgetKeepsAiRankingBehavior()
    {
        var ai = new FakeRecommendationAiClient(isConfigured: true, rankedIds: [2, 1]);
        var controller = CreateController(
            ai,
            CreateModel(1, "Office", 15_000m, availableUnits: 1),
            CreateModel(2, "Studio", 20_999m, availableUnits: 1));

        var result = await controller.Recommend(
            new LaptopRecommendationRequest { Budget = 20_000m, Needs = "oficina" },
            CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<LaptopRecommendationResponse>(ok.Value);
        Assert.True(response.UsedAi);
        Assert.Equal([1L], response.Recommendations.Select(item => item.ModelId));
        Assert.Equal("oficina", ai.LastNeeds);
    }

    private static AdvisorController CreateController(
        FakeRecommendationAiClient ai,
        params LaptopModel[] models) =>
        new(new RecommendationService(new StockAwareAdvisorRepository(models), ai));

    private static LaptopModel CreateModel(long id, string name, decimal price, int availableUnits)
    {
        var model = new LaptopModel
        {
            Id = id,
            Name = name,
            Price = price,
            RamGb = 16,
            StorageGb = 512,
            ProcessorOrChip = "CPU de prueba",
            Brand = new Brand { Id = 1, Name = "Marca de prueba" }
        };
        for (var index = 0; index < availableUnits; index++)
        {
            model.Units.Add(new LaptopUnit { Id = (id * 100) + index, Status = "disponible" });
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
