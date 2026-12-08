using System.ComponentModel.DataAnnotations;
using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Xunit;

namespace Api.Tests;

public sealed class LaptopModelRulesTests
{
    private static SaveLaptopModelRequest Request(
        long brandId = 1,
        string? cpuLevel = "medio",
        string? gpuLevel = "básico",
        int? unifiedMemoryGb = null) =>
        new()
        {
            BrandId = brandId,
            Name = "Modelo de prueba",
            ProcessorOrChip = "Procesador",
            StorageGb = 512,
            StorageType = "SSD",
            Price = 15000m,
            CpuLevel = cpuLevel,
            GpuLevel = gpuLevel,
            UnifiedMemoryGb = unifiedMemoryGb
        };

    private static IList<ValidationResult> Validate(SaveLaptopModelRequest request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }

    [Fact]
    public void RequestRequiresCpuLevel()
    {
        var results = Validate(Request(cpuLevel: null));

        Assert.Contains(results, result => result.MemberNames.Contains(nameof(SaveLaptopModelRequest.CpuLevel)));
    }

    [Fact]
    public void RequestRequiresGpuLevel()
    {
        var results = Validate(Request(gpuLevel: null));

        Assert.Contains(results, result => result.MemberNames.Contains(nameof(SaveLaptopModelRequest.GpuLevel)));
    }

    [Fact]
    public void RequestAcceptsKnownLevels()
    {
        Assert.Empty(Validate(Request(cpuLevel: "alto", gpuLevel: "medio")));
    }

    [Fact]
    public async Task CreateRejectsUnifiedMemoryForNonAppleBrand()
    {
        var repository = new FakeModelRepository(new Brand { Id = 1, Name = "Dell" });
        var service = new LaptopModelService(repository);

        var (result, model) = await service.CreateAsync(Request(unifiedMemoryGb: 16), CancellationToken.None);

        Assert.Equal(ModelWriteResult.UnifiedMemoryNotAllowed, result);
        Assert.Null(model);
        Assert.Empty(repository.Added);
    }

    [Fact]
    public async Task CreateAcceptsUnifiedMemoryForAppleBrand()
    {
        var repository = new FakeModelRepository(new Brand { Id = 1, Name = "Apple" });
        var service = new LaptopModelService(repository);

        var (result, model) = await service.CreateAsync(Request(unifiedMemoryGb: 16), CancellationToken.None);

        Assert.Equal(ModelWriteResult.Success, result);
        Assert.Equal(16, model!.UnifiedMemoryGb);
    }

    [Fact]
    public async Task CreateAcceptsMissingUnifiedMemoryForAnyBrand()
    {
        var repository = new FakeModelRepository(new Brand { Id = 1, Name = "Dell" });
        var service = new LaptopModelService(repository);

        var (result, _) = await service.CreateAsync(Request(), CancellationToken.None);

        Assert.Equal(ModelWriteResult.Success, result);
    }

    [Fact]
    public async Task UpdateRejectsUnifiedMemoryForNonAppleBrand()
    {
        var brand = new Brand { Id = 1, Name = "ASUS" };
        var existing = new LaptopModel { Id = 5, BrandId = 1, Brand = brand, Name = "Anterior", ProcessorOrChip = "CPU", StorageType = "SSD" };
        var repository = new FakeModelRepository(brand) { Existing = existing };
        var service = new LaptopModelService(repository);

        var result = await service.UpdateAsync(5, Request(unifiedMemoryGb: 8), CancellationToken.None);

        Assert.Equal(ModelWriteResult.UnifiedMemoryNotAllowed, result);
        Assert.Equal("Anterior", existing.Name);
        Assert.Equal(0, repository.SaveCount);
    }

    private sealed class FakeModelRepository(Brand brand) : ILaptopModelRepository
    {
        public List<LaptopModel> Added { get; } = [];
        public LaptopModel? Existing { get; init; }
        public int SaveCount { get; private set; }

        public Task<IReadOnlyList<LaptopModel>> GetAllAsync(LaptopModelQuery query, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>([]);
        public Task<LaptopModel?> GetByIdAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(Existing);
        public Task<LaptopModel?> GetByIdForUpdateAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(Existing);
        public Task<Brand?> GetBrandByIdAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult<Brand?>(id == brand.Id ? brand : null);
        public Task<bool> SkuExistsAsync(long brandId, string sku, long? excludedModelId, CancellationToken cancellationToken) =>
            Task.FromResult(false);
        public Task<bool> ExactModelExistsAsync(LaptopModel candidate, long? excludedModelId, CancellationToken cancellationToken) =>
            Task.FromResult(false);
        public Task<bool> BrandExistsAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(id == brand.Id);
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
