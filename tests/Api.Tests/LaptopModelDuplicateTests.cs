using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Xunit;

namespace Api.Tests;

public sealed class LaptopModelDuplicateTests
{
    private static readonly Brand Dell = new() { Id = 1, Name = "Dell" };
    private static readonly Brand Hp = new() { Id = 2, Name = "HP" };

    private static LaptopModel Stored(long id, Brand brand, string name = "Inspiron 15", int? ramGb = 16) =>
        new()
        {
            Id = id,
            BrandId = brand.Id,
            Brand = brand,
            Name = name,
            ProcessorOrChip = "Intel Core i5-1235U",
            CpuCores = 10,
            CpuThreads = 12,
            RamGb = ramGb,
            StorageGb = 512,
            StorageType = "SSD",
            Gpu = null,
            GpuType = null,
            GpuVramGb = null,
            Price = 15000m,
            Sku = "SKU-" + id
        };

    private static SaveLaptopModelRequest Request(
        long brandId = 1,
        string name = "Inspiron 15",
        int? ramGb = 16,
        string processor = "Intel Core i5-1235U",
        decimal price = 9999m,
        string? sku = null) =>
        new()
        {
            BrandId = brandId,
            Sku = sku,
            Name = name,
            ProcessorOrChip = processor,
            CpuCores = 10,
            CpuThreads = 12,
            RamGb = ramGb,
            StorageGb = 512,
            StorageType = "SSD",
            Gpu = null,
            GpuType = null,
            GpuVramGb = null,
            CpuLevel = "medio",
            GpuLevel = "básico",
            Price = price
        };

    [Fact]
    public async Task CreateRejectsSameBrandNameAndSpecs()
    {
        var repository = new ModelListRepository([Dell, Hp], [Stored(1, Dell)]);
        var service = new LaptopModelService(repository);

        var (result, model) = await service.CreateAsync(Request(), CancellationToken.None);

        Assert.Equal(ModelWriteResult.DuplicateModel, result);
        Assert.Null(model);
        Assert.Empty(repository.Added);
    }

    [Fact]
    public async Task CreateIgnoresPriceAndSkuWhenComparing()
    {
        var repository = new ModelListRepository([Dell, Hp], [Stored(1, Dell)]);
        var service = new LaptopModelService(repository);

        var (result, _) = await service.CreateAsync(Request(price: 1m, sku: "OTRO-SKU"), CancellationToken.None);

        Assert.Equal(ModelWriteResult.DuplicateModel, result);
        Assert.Empty(repository.Added);
    }

    [Fact]
    public async Task CreateAcceptsSameNameWithDifferentRam()
    {
        var repository = new ModelListRepository([Dell, Hp], [Stored(1, Dell)]);
        var service = new LaptopModelService(repository);

        var (result, model) = await service.CreateAsync(Request(ramGb: 32), CancellationToken.None);

        Assert.Equal(ModelWriteResult.Success, result);
        Assert.Equal(32, model!.RamGb);
        Assert.Single(repository.Added);
    }

    [Fact]
    public async Task CreateAcceptsSameNameAndSpecsForDifferentBrand()
    {
        var repository = new ModelListRepository([Dell, Hp], [Stored(1, Dell)]);
        var service = new LaptopModelService(repository);

        var (result, _) = await service.CreateAsync(Request(brandId: 2), CancellationToken.None);

        Assert.Equal(ModelWriteResult.Success, result);
        Assert.Single(repository.Added);
    }

    [Fact]
    public async Task CreateRejectsNameAndProcessorDifferingOnlyInCaseAndSpaces()
    {
        var repository = new ModelListRepository([Dell, Hp], [Stored(1, Dell)]);
        var service = new LaptopModelService(repository);

        var (result, _) = await service.CreateAsync(
            Request(name: "  INSPIRON 15 ", processor: " intel core I5-1235U  "),
            CancellationToken.None);

        Assert.Equal(ModelWriteResult.DuplicateModel, result);
        Assert.Empty(repository.Added);
    }

    [Fact]
    public async Task CreateTreatsNullSpecsAsEqual()
    {
        var stored = Stored(1, Dell, ramGb: null);
        var repository = new ModelListRepository([Dell, Hp], [stored]);
        var service = new LaptopModelService(repository);

        var (nullResult, _) = await service.CreateAsync(Request(ramGb: null), CancellationToken.None);
        var (valueResult, _) = await service.CreateAsync(Request(ramGb: 16), CancellationToken.None);

        Assert.Equal(ModelWriteResult.DuplicateModel, nullResult);
        Assert.Equal(ModelWriteResult.Success, valueResult);
    }

    [Fact]
    public async Task UpdateExcludesTheModelItself()
    {
        var existing = Stored(1, Dell);
        var repository = new ModelListRepository([Dell, Hp], [existing]) { Existing = existing };
        var service = new LaptopModelService(repository);

        var result = await service.UpdateAsync(1, Request(price: 20000m), CancellationToken.None);

        Assert.Equal(ModelWriteResult.Success, result);
        Assert.Equal(20000m, existing.Price);
        Assert.Equal(1, repository.SaveCount);
    }

    [Fact]
    public async Task UpdateRejectsBecomingIdenticalToAnotherModel()
    {
        var other = Stored(1, Dell);
        var existing = Stored(2, Dell, ramGb: 32);
        var repository = new ModelListRepository([Dell, Hp], [other, existing]) { Existing = existing };
        var service = new LaptopModelService(repository);

        var result = await service.UpdateAsync(2, Request(ramGb: 16), CancellationToken.None);

        Assert.Equal(ModelWriteResult.DuplicateModel, result);
        Assert.Equal(32, existing.RamGb);
        Assert.Equal(0, repository.SaveCount);
    }

    // Runs the real repository match expression against an in-memory list.
    private sealed class ModelListRepository(Brand[] brands, List<LaptopModel> models) : ILaptopModelRepository
    {
        public List<LaptopModel> Added { get; } = [];
        public LaptopModel? Existing { get; init; }
        public int SaveCount { get; private set; }

        public Task<IReadOnlyList<LaptopModel>> GetAllAsync(LaptopModelQuery query, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(models);
        public Task<LaptopModel?> GetByIdAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(Existing);
        public Task<LaptopModel?> GetByIdForUpdateAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(Existing?.Id == id ? Existing : null);
        public Task<Brand?> GetBrandByIdAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(brands.FirstOrDefault(brand => brand.Id == id));
        public Task<bool> SkuExistsAsync(long brandId, string sku, long? excludedModelId, CancellationToken cancellationToken) =>
            Task.FromResult(false);
        public Task<bool> ExactModelExistsAsync(LaptopModel candidate, long? excludedModelId, CancellationToken cancellationToken) =>
            Task.FromResult(models.AsQueryable().Any(LaptopModelRepository.ExactMatch(candidate, excludedModelId)));
        public Task<bool> BrandExistsAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(brands.Any(brand => brand.Id == id));
        public Task<bool> HasUnitsAsync(long modelId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task AddAsync(LaptopModel model, CancellationToken cancellationToken)
        {
            Added.Add(model);
            return Task.CompletedTask;
        }
        public Task SaveChangesAsync(CancellationToken cancellationToken)
        {
            SaveCount++;
            return Task.CompletedTask;
        }
        public Task DeleteAsync(LaptopModel model, CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
