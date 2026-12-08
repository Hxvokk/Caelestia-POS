using System.Diagnostics;
using Api.Data;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;
using Xunit;

namespace Api.Tests;

public sealed class PostgreSqlIntegrationTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("caelestia_test")
        .WithUsername("test")
        .WithPassword("test-only-password")
        .Build();

    private DbContextOptions<AppDbContext> _options = null!;
    private long _unitId;
    private Guid _userId;

    public async Task InitializeAsync()
    {
        if (!PostgreSqlIntegrationFactAttribute.IsEnabled)
        {
            return;
        }

        await _postgres.StartAsync();
        _options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(_postgres.GetConnectionString())
            .Options;

        await using var dbContext = new AppDbContext(_options);
        await dbContext.Database.EnsureCreatedAsync();

        _userId = Guid.NewGuid();
        var brand = new Brand { Name = "Automated Integration Fixture" };
        var model = new LaptopModel
        {
            Brand = brand,
            Name = "Temporary Integration Fixture",
            ProcessorOrChip = "Synthetic test CPU",
            StorageGb = 512,
            StorageType = "SSD",
            Price = 12_000m
        };

        dbContext.UserProfiles.Add(new UserProfile
        {
            Id = _userId,
            Name = "Integration Test",
            Email = "integration-test@example.invalid",
            Role = "administrador",
            IsActive = true
        });
        dbContext.Brands.Add(brand);
        dbContext.LaptopModels.Add(model);
        await dbContext.SaveChangesAsync();

        var units = Enumerable.Range(1, 500)
            .Select(index => new LaptopUnit
            {
                LaptopModelId = model.Id,
                SerialNumber = $"AUTOMATED-TEST-{index:D4}",
                Status = "disponible"
            })
            .ToArray();
        dbContext.LaptopUnits.AddRange(units);
        await dbContext.SaveChangesAsync();
        _unitId = units[0].Id;
    }

    public async Task DisposeAsync()
    {
        if (PostgreSqlIntegrationFactAttribute.IsEnabled)
        {
            await _postgres.DisposeAsync();
        }
    }

    [PostgreSqlIntegrationFact]
    public async Task ConcurrentSalesOfOneUnitPersistOnlyOneSale()
    {
        var startGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        async Task<(SaleCreateResult Result, SaleResponse? Sale, string? Error)> AttemptSaleAsync()
        {
            await startGate.Task;
            await using var dbContext = new AppDbContext(_options);
            var service = new SaleService(dbContext);
            return await service.CreateAsync(
                _userId,
                new CreateSaleRequest
                {
                    UnitIds = [_unitId],
                    PaymentMethod = "debito",
                    SimulatedCardResult = "aprobado"
                },
                CancellationToken.None);
        }

        var firstSale = AttemptSaleAsync();
        var secondSale = AttemptSaleAsync();
        startGate.SetResult();
        var results = await Task.WhenAll(firstSale, secondSale);

        Assert.Single(results, result => result.Result == SaleCreateResult.Success);
        Assert.Single(results, result =>
            result.Result is SaleCreateResult.UnitUnavailable or SaleCreateResult.Conflict);

        await using var verificationContext = new AppDbContext(_options);
        Assert.Equal(1, await verificationContext.Sales.LongCountAsync());
        Assert.Equal(1, await verificationContext.SaleDetails.LongCountAsync());
        Assert.Equal(1, await verificationContext.SalePayments.LongCountAsync());
        Assert.Equal(
            "vendida",
            await verificationContext.LaptopUnits
                .Where(unit => unit.Id == _unitId)
                .Select(unit => unit.Status)
                .SingleAsync());
    }

    [PostgreSqlIntegrationFact]
    public async Task ListingFiveHundredUnitsCompletesWithinThreeSeconds()
    {
        await using var dbContext = new AppDbContext(_options);
        var repository = new LaptopUnitRepository(dbContext);

        _ = await repository.GetAllAsync(new LaptopUnitQuery(), CancellationToken.None);
        var stopwatch = Stopwatch.StartNew();
        var units = await repository.GetAllAsync(new LaptopUnitQuery(), CancellationToken.None);
        stopwatch.Stop();

        Assert.Equal(500, units.Count);
        Assert.True(
            stopwatch.Elapsed < TimeSpan.FromSeconds(3),
            $"Listing 500 isolated test units took {stopwatch.Elapsed.TotalMilliseconds:F0} ms.");
    }

    [PostgreSqlIntegrationFact]
    public async Task BatchCreationGeneratesUniqueSerialsAndContinuesTheSequence()
    {
        await using var seedContext = new AppDbContext(_options);
        var brand = new Brand { Name = "Batch Fixture" };
        var first = new LaptopModel { Brand = brand, Name = "Batch One", Sku = "B1", ProcessorOrChip = "Synthetic", StorageGb = 256, StorageType = "SSD", Price = 9_000m };
        var second = new LaptopModel { Brand = brand, Name = "Batch Two", Sku = "B2", ProcessorOrChip = "Synthetic", StorageGb = 256, StorageType = "SSD", Price = 9_500m };
        seedContext.LaptopModels.AddRange(first, second);
        await seedContext.SaveChangesAsync();

        async Task<(UnitBatchResult Result, UnitBatchResponse? Response)> RunAsync(params (long ModelId, int Quantity)[] items)
        {
            await using var dbContext = new AppDbContext(_options);
            var service = new LaptopUnitService(new LaptopUnitRepository(dbContext));
            return await service.CreateBatchAsync(
                new CreateUnitBatchRequest { Items = items.Select(i => new CreateUnitBatchItem { ModelId = i.ModelId, Quantity = i.Quantity }).ToList() },
                CancellationToken.None);
        }

        var firstRun = await RunAsync((first.Id, 3), (second.Id, 2));
        Assert.Equal(UnitBatchResult.Success, firstRun.Result);
        Assert.Equal(5, firstRun.Response!.Total);

        var secondRun = await RunAsync((first.Id, 2));
        Assert.Equal(UnitBatchResult.Success, secondRun.Result);

        await using var verification = new AppDbContext(_options);
        var serials = await verification.LaptopUnits
            .Where(unit => unit.LaptopModelId == first.Id || unit.LaptopModelId == second.Id)
            .Select(unit => unit.SerialNumber)
            .ToListAsync();
        Assert.Equal(7, serials.Count);
        Assert.Equal(serials.Count, serials.Distinct().Count());
        Assert.Equal(5, serials.Count(serial => serial.Contains("B1")));
        Assert.Contains(serials, serial => serial.EndsWith("-005"));
    }

    [PostgreSqlIntegrationFact]
    public async Task BatchWithAnUnknownModelPersistsNothing()
    {
        await using var dbContext = new AppDbContext(_options);
        var modelId = await dbContext.LaptopModels.Select(model => model.Id).FirstAsync();
        var before = await dbContext.LaptopUnits.LongCountAsync();
        var service = new LaptopUnitService(new LaptopUnitRepository(dbContext));

        var (result, _) = await service.CreateBatchAsync(
            new CreateUnitBatchRequest
            {
                Items =
                [
                    new CreateUnitBatchItem { ModelId = modelId, Quantity = 2 },
                    new CreateUnitBatchItem { ModelId = 999_999, Quantity = 1 }
                ]
            },
            CancellationToken.None);

        Assert.Equal(UnitBatchResult.ModelNotFound, result);
        await using var verification = new AppDbContext(_options);
        Assert.Equal(before, await verification.LaptopUnits.LongCountAsync());
    }

    [PostgreSqlIntegrationFact]
    public async Task ExactModelDuplicateDetectionIgnoresCaseAndSpacesAndHonorsTheExclusion()
    {
        await using var dbContext = new AppDbContext(_options);
        var existing = await dbContext.LaptopModels.SingleAsync(model => model.Name == "Temporary Integration Fixture");
        var repository = new LaptopModelRepository(dbContext);

        LaptopModel Candidate(int? ramGb = null) => new()
        {
            BrandId = existing.BrandId,
            Name = "  temporary integration FIXTURE ",
            ProcessorOrChip = " SYNTHETIC TEST cpu",
            StorageGb = 512,
            StorageType = "ssd ",
            RamGb = ramGb
        };

        Assert.True(await repository.ExactModelExistsAsync(Candidate(), null, CancellationToken.None));
        Assert.False(await repository.ExactModelExistsAsync(Candidate(), existing.Id, CancellationToken.None));
        Assert.False(await repository.ExactModelExistsAsync(Candidate(ramGb: 16), null, CancellationToken.None));
    }

    [PostgreSqlIntegrationFact]
    public async Task MaximumAvailablePriceIgnoresModelsWithoutAvailableUnits()
    {
        await using var dbContext = new AppDbContext(_options);
        var brandId = await dbContext.Brands.Select(brand => brand.Id).FirstAsync();
        var soldOut = new LaptopModel { BrandId = brandId, Name = "Sold Out Premium", ProcessorOrChip = "Synthetic", StorageGb = 1024, StorageType = "SSD", Price = 90_000m };
        soldOut.Units.Add(new LaptopUnit { SerialNumber = "SOLD-OUT-001", Status = "vendida" });
        var noUnits = new LaptopModel { BrandId = brandId, Name = "No Units Premium", ProcessorOrChip = "Synthetic", StorageGb = 1024, StorageType = "SSD", Price = 95_000m };
        dbContext.LaptopModels.AddRange(soldOut, noUnits);
        await dbContext.SaveChangesAsync();

        var repository = new AdvisorRepository(dbContext);
        Assert.Equal(12_000m, await repository.GetMaximumAvailablePriceAsync(CancellationToken.None));

        dbContext.LaptopModels.Add(new LaptopModel
        {
            BrandId = brandId, Name = "Available Premium", ProcessorOrChip = "Synthetic", StorageGb = 1024, StorageType = "SSD", Price = 30_000m,
            Units = [new LaptopUnit { SerialNumber = "AVAILABLE-001", Status = "disponible" }]
        });
        await dbContext.SaveChangesAsync();
        Assert.Equal(30_000m, await repository.GetMaximumAvailablePriceAsync(CancellationToken.None));
    }
}

[AttributeUsage(AttributeTargets.Method)]
public sealed class PostgreSqlIntegrationFactAttribute : FactAttribute
{
    public static bool IsEnabled =>
        string.Equals(
            Environment.GetEnvironmentVariable("CAELESTIA_RUN_POSTGRES_TESTS"),
            "1",
            StringComparison.Ordinal);

    public PostgreSqlIntegrationFactAttribute()
    {
        if (!IsEnabled)
        {
            Skip = "Set CAELESTIA_RUN_POSTGRES_TESTS=1 to run isolated PostgreSQL container tests.";
        }
    }
}
