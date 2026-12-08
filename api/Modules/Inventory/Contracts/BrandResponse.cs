namespace Api.Modules.Inventory.Contracts;

public sealed record BrandResponse(long Id, string Name, string? LogoUrl = null);
