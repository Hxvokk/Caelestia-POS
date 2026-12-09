namespace Api.Modules.Inventory.Contracts;

public sealed record LaptopModelResponse(
    long Id,
    long BrandId,
    string BrandName,
    string? Sku,
    string Name,
    string ProcessorOrChip,
    int? CpuCores,
    int? CpuThreads,
    int? UnifiedMemoryGb,
    int? RamGb,
    int StorageGb,
    string StorageType,
    string? Gpu,
    string? GpuType,
    decimal? GpuVramGb,
    string? CpuLevel,
    string? GpuLevel,
    decimal Price,
    string? ImageUrl,
    DateTimeOffset CreatedAt);
