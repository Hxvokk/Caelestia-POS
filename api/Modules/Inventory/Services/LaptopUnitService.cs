using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Api.Modules.Inventory.Services;

public sealed class LaptopUnitService(ILaptopUnitRepository repository) : ILaptopUnitService
{
    private const int MaxBatchSerialAttempts = 5;

    public async Task<IReadOnlyList<LaptopUnitResponse>> GetAllAsync(
        LaptopUnitQuery query,
        CancellationToken cancellationToken)
    {
        var units = await repository.GetAllAsync(query, cancellationToken);
        return units.Select(ToResponse).ToArray();
    }

    public async Task<LaptopUnitResponse?> GetByIdAsync(long id, CancellationToken cancellationToken)
    {
        var unit = await repository.GetByIdAsync(id, cancellationToken);
        return unit is null ? null : ToResponse(unit);
    }

    public async Task<(UnitWriteResult Result, LaptopUnitResponse? Unit)> CreateAsync(
        SaveLaptopUnitRequest request,
        CancellationToken cancellationToken)
    {
        if (!await repository.ModelExistsAsync(request.ModelId, cancellationToken))
        {
            return (UnitWriteResult.ModelNotFound, null);
        }

        var serialNumber = request.SerialNumber.Trim();
        if (await repository.SerialNumberExistsAsync(serialNumber, cancellationToken))
        {
            return (UnitWriteResult.DuplicateSerialNumber, null);
        }

        var unit = new LaptopUnit
        {
            LaptopModelId = request.ModelId,
            SerialNumber = serialNumber,
            Status = "disponible"
        };

        try
        {
            await repository.AddAsync(unit, cancellationToken);
            var createdUnit = await repository.GetByIdAsync(unit.Id, cancellationToken);
            return (UnitWriteResult.Success, createdUnit is null ? null : ToResponse(createdUnit));
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            return (UnitWriteResult.DuplicateSerialNumber, null);
        }
    }

    public async Task<UnitWriteResult> UpdateAsync(
        long id,
        SaveLaptopUnitRequest request,
        CancellationToken cancellationToken)
    {
        var unit = await repository.GetByIdForUpdateAsync(id, cancellationToken);
        if (unit is null)
        {
            return UnitWriteResult.UnitNotFound;
        }

        if (unit.Status != "disponible" || await repository.HasSaleHistoryAsync(id, cancellationToken))
        {
            return UnitWriteResult.UnitNotAvailable;
        }

        if (!await repository.ModelExistsAsync(request.ModelId, cancellationToken))
        {
            return UnitWriteResult.ModelNotFound;
        }

        var serialNumber = request.SerialNumber.Trim();
        if (await repository.SerialNumberExistsForOtherUnitAsync(id, serialNumber, cancellationToken))
        {
            return UnitWriteResult.DuplicateSerialNumber;
        }

        unit.LaptopModelId = request.ModelId;
        unit.SerialNumber = serialNumber;

        try
        {
            await repository.SaveChangesAsync(cancellationToken);
            return UnitWriteResult.Success;
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            return UnitWriteResult.DuplicateSerialNumber;
        }
    }

    public async Task<UnitDeleteResult> DeleteAsync(long id, CancellationToken cancellationToken)
    {
        var unit = await repository.GetByIdForUpdateAsync(id, cancellationToken);
        if (unit is null)
        {
            return UnitDeleteResult.UnitNotFound;
        }

        if (unit.Status != "disponible" || await repository.HasSaleHistoryAsync(id, cancellationToken))
        {
            return UnitDeleteResult.HasSaleHistory;
        }

        try
        {
            await repository.DeleteAsync(unit, cancellationToken);
            return UnitDeleteResult.Deleted;
        }
        catch (DbUpdateException exception) when (IsForeignKeyViolation(exception))
        {
            return UnitDeleteResult.HasSaleHistory;
        }
    }

    public async Task<(UnitBatchResult Result, UnitBatchResponse? Response)> CreateBatchAsync(
        CreateUnitBatchRequest request,
        CancellationToken cancellationToken)
    {
        var modelIds = request.Items.Select(item => item.ModelId).Distinct().ToArray();
        var models = (await repository.GetModelsWithBrandAsync(modelIds, cancellationToken))
            .ToDictionary(model => model.Id);
        if (modelIds.Any(modelId => !models.ContainsKey(modelId)))
        {
            return (UnitBatchResult.ModelNotFound, null);
        }

        var prefixes = models.Values.ToDictionary(
            model => model.Id,
            model => UnitSerialGenerator.Prefix(model.Brand.Name, model.Sku, model.Id));

        for (var attempt = 0; attempt < MaxBatchSerialAttempts; attempt++)
        {
            var taken = new HashSet<string>(
                await repository.GetSerialNumbersWithPrefixesAsync(prefixes.Values.Distinct().ToArray(), cancellationToken),
                StringComparer.Ordinal);

            var units = new List<LaptopUnit>();
            foreach (var item in request.Items)
            {
                foreach (var serial in UnitSerialGenerator.Next(prefixes[item.ModelId], taken, item.Quantity))
                {
                    taken.Add(serial);
                    units.Add(new LaptopUnit
                    {
                        LaptopModelId = item.ModelId,
                        SerialNumber = serial,
                        Status = "disponible"
                    });
                }
            }

            try
            {
                await repository.AddBatchAsync(units, cancellationToken);
            }
            catch (DbUpdateException exception) when (IsUniqueViolation(exception))
            {
                // Another request took one of these serials: read them again and regenerate the sequence.
                continue;
            }

            var created = units
                .Select(unit => new LaptopUnitResponse(
                    unit.Id,
                    unit.LaptopModelId,
                    models[unit.LaptopModelId].Name,
                    models[unit.LaptopModelId].BrandId,
                    models[unit.LaptopModelId].Brand.Name,
                    unit.SerialNumber,
                    unit.Status,
                    unit.RegisteredAt))
                .ToArray();
            return (UnitBatchResult.Success, new UnitBatchResponse(created, created.Length));
        }

        return (UnitBatchResult.SerialConflict, null);
    }

    private static LaptopUnitResponse ToResponse(LaptopUnit unit) =>
        new(
            unit.Id,
            unit.LaptopModelId,
            unit.LaptopModel.Name,
            unit.LaptopModel.BrandId,
            unit.LaptopModel.Brand.Name,
            unit.SerialNumber,
            unit.Status,
            unit.RegisteredAt);

    private static bool IsUniqueViolation(DbUpdateException exception) =>
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation
        };

    private static bool IsForeignKeyViolation(DbUpdateException exception) =>
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.ForeignKeyViolation
        };
}
