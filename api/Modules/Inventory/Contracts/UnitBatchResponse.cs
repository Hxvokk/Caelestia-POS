namespace Api.Modules.Inventory.Contracts;

public sealed record UnitBatchResponse(IReadOnlyList<LaptopUnitResponse> Created, int Total);
