using Api.Modules.Inventory.Models;

namespace Api.Modules.Advisor.Repositories;

public interface IAdvisorRepository
{
    Task<IReadOnlyList<LaptopModel>> GetAvailableModelsWithinBudgetAsync(
        decimal budget,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<string>> GetCatalogBrandNamesAsync(CancellationToken cancellationToken);

    Task<decimal?> GetMaximumAvailablePriceAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<LaptopModel>> GetAvailableModelsByIdsAsync(
        IReadOnlyCollection<long> modelIds,
        CancellationToken cancellationToken);
}
