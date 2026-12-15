using Api.Data;
using Api.Modules.Inventory.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Modules.Advisor.Repositories;

public sealed class AdvisorRepository(AppDbContext dbContext) : IAdvisorRepository
{
    public async Task<IReadOnlyList<LaptopModel>> GetAvailableModelsWithinBudgetAsync(
        decimal budget,
        CancellationToken cancellationToken) =>
        await dbContext.LaptopModels
            .AsNoTracking()
            .Include(model => model.Brand)
            .Where(model =>
                model.Price <= budget &&
                model.Units.Any(unit => unit.Status == "disponible"))
            .OrderBy(model => model.Price)
            .ThenBy(model => model.Id)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<string>> GetCatalogBrandNamesAsync(CancellationToken cancellationToken) =>
        await dbContext.Brands.Select(brand => brand.Name).ToListAsync(cancellationToken);

    public async Task<decimal?> GetMaximumAvailablePriceAsync(CancellationToken cancellationToken) =>
        await dbContext.LaptopModels
            .AsNoTracking()
            .Where(model => model.Units.Any(unit => unit.Status == "disponible"))
            .MaxAsync(model => (decimal?)model.Price, cancellationToken);

    public async Task<IReadOnlyList<LaptopModel>> GetAvailableModelsByIdsAsync(
        IReadOnlyCollection<long> modelIds,
        CancellationToken cancellationToken)
    {
        var ids = modelIds.Distinct().ToArray();
        return await dbContext.LaptopModels
            .AsNoTracking()
            .Include(model => model.Brand)
            .Where(model =>
                ids.Contains(model.Id) &&
                model.Units.Any(unit => unit.Status == "disponible"))
            .ToListAsync(cancellationToken);
    }
}
