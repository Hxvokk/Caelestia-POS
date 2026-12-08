using System.ComponentModel.DataAnnotations;
using System.Reflection;
using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Controllers;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace Api.Tests;

public sealed class LaptopUnitBatchTests
{
    [Fact]
    public void PrefixUsesBrandAndSku()
    {
        Assert.Equal("DEL-DA15265", UnitSerialGenerator.Prefix("Dell", "DA15-265", 7));
    }

    [Fact]
    public void PrefixUsesModelIdWhenModelHasNoSku()
    {
        Assert.Equal("HP-M42", UnitSerialGenerator.Prefix("HP", null, 42));
        Assert.Equal("HP-M42", UnitSerialGenerator.Prefix("HP", "  - ", 42));
    }

    [Fact]
    public void PrefixStripsAccentsSpacesAndSymbolsFromBrandAndSku()
    {
        Assert.Equal("ACE-NITROV15A", UnitSerialGenerator.Prefix("  Ácer  ", "nitro v 15-á", 3));
        Assert.Equal("LGE-GRAM14", UnitSerialGenerator.Prefix("L G Electrónica", "gram 14", 3));
    }

    [Fact]
    public void NextContinuesFromTheHighestExistingSequenceWithThreeDigitPadding()
    {
        var used = new HashSet<string> { "DEL-X1-001", "DEL-X1-007", "DEL-X1-003", "DEL-X10-050", "OTHER-099" };

        var serials = UnitSerialGenerator.Next("DEL-X1", used, 3);

        Assert.Equal(["DEL-X1-008", "DEL-X1-009", "DEL-X1-010"], serials);
    }

    [Fact]
    public void NextStartsAtOneWhenThePrefixHasNoSerials()
    {
        Assert.Equal(["HP-M42-001", "HP-M42-002"], UnitSerialGenerator.Next("HP-M42", new HashSet<string>(), 2));
    }

    [Fact]
    public void NextSkipsSerialsAlreadyTaken()
    {
        // A manual serial above the sequence must not be reused: the highest number wins and taken ones are skipped.
        var used = new HashSet<string> { "DEL-X1-002", "DEL-X1-0004" };

        var serials = UnitSerialGenerator.Next("DEL-X1", used, 2);

        Assert.Equal(["DEL-X1-005", "DEL-X1-006"], serials);
        Assert.DoesNotContain(serials, used.Contains);
    }

    [Fact]
    public async Task BatchCreatesUnitsWithServerGeneratedUniqueSerials()
    {
        var repository = new FakeLaptopUnitRepository(
            [Model(1, "Dell", "DA15-265"), Model(2, "Asús", null)],
            ["DEL-DA15265-001", "DEL-DA15265-002"]);
        var service = new LaptopUnitService(repository);

        var (result, response) = await service.CreateBatchAsync(
            Request((1, 2), (2, 1), (1, 1)),
            CancellationToken.None);

        Assert.Equal(UnitBatchResult.Success, result);
        Assert.NotNull(response);
        Assert.Equal(4, response.Total);
        Assert.Equal(
            ["DEL-DA15265-003", "DEL-DA15265-004", "ASU-M2-001", "DEL-DA15265-005"],
            response.Created.Select(unit => unit.SerialNumber));
        Assert.All(response.Created, unit => Assert.Equal("disponible", unit.Status));
        Assert.Equal("Asús", response.Created[2].BrandName);
        Assert.Equal(1, repository.BatchCount);
        Assert.Equal(4, repository.Units.Count);
        Assert.Equal(response.Created.Select(unit => unit.Id).Distinct().Count(), response.Created.Count);
    }

    [Fact]
    public async Task BatchRejectsUnknownModelAndAddsNothing()
    {
        var repository = new FakeLaptopUnitRepository([Model(1, "Dell", "X1")], ["DEL-X1-001"]);
        var service = new LaptopUnitService(repository);

        var (result, response) = await service.CreateBatchAsync(
            Request((1, 3), (99, 1)),
            CancellationToken.None);

        Assert.Equal(UnitBatchResult.ModelNotFound, result);
        Assert.Null(response);
        Assert.Equal(0, repository.BatchCount);
        Assert.Empty(repository.Units);
        Assert.Equal(["DEL-X1-001"], repository.ExistingSerials);
    }

    [Fact]
    public async Task BatchRetriesWithFreshSerialsAfterUniqueViolation()
    {
        var repository = new FakeLaptopUnitRepository([Model(1, "Dell", "X1")], [])
        {
            // Another request takes DEL-X1-001 between our read and our insert.
            OnFirstBatch = existing => existing.Add("DEL-X1-001"),
            FailuresBeforeSuccess = 1
        };
        var service = new LaptopUnitService(repository);

        var (result, response) = await service.CreateBatchAsync(Request((1, 2)), CancellationToken.None);

        Assert.Equal(UnitBatchResult.Success, result);
        Assert.Equal(["DEL-X1-002", "DEL-X1-003"], response!.Created.Select(unit => unit.SerialNumber));
        Assert.Equal(2, repository.BatchCount);
    }

    [Fact]
    public async Task ControllerReturnsBadRequestWithSpanishTitleForUnknownModel()
    {
        var repository = new FakeLaptopUnitRepository([], []);
        var controller = new LaptopUnitsController(new LaptopUnitService(repository));

        var result = await controller.CreateBatch(Request((5, 1)), CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal("El modelo indicado no existe.", problem.Title);
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
        Assert.Empty(repository.Units);
    }

    [Fact]
    public async Task ControllerReturnsCreatedWithUnitsAndTotal()
    {
        var repository = new FakeLaptopUnitRepository([Model(1, "Dell", "X1")], []);
        var controller = new LaptopUnitsController(new LaptopUnitService(repository));

        var result = await controller.CreateBatch(Request((1, 2)), CancellationToken.None);

        var created = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status201Created, created.StatusCode);
        var body = Assert.IsType<UnitBatchResponse>(created.Value);
        Assert.Equal(2, body.Total);
        Assert.Equal(2, body.Created.Count);
    }

    [Fact]
    public void BatchEndpointIsAdminOnlyPost()
    {
        var method = typeof(LaptopUnitsController).GetMethod(nameof(LaptopUnitsController.CreateBatch))!;

        Assert.Equal("batch", method.GetCustomAttribute<HttpPostAttribute>()!.Template);
        Assert.Equal("administrador", method.GetCustomAttribute<AuthorizeAttribute>()!.Roles);
    }

    [Theory]
    [InlineData(0, 1, false)]
    [InlineData(1, 0, false)]
    [InlineData(1, 1, true)]
    [InlineData(1, 200, true)]
    [InlineData(1, 201, false)]
    [InlineData(50, 10, true)]
    [InlineData(117, 1, true)]
    [InlineData(500, 1, true)]
    [InlineData(501, 1, false)]
    [InlineData(5, 200, true)]
    [InlineData(6, 200, false)]
    [InlineData(5, 100, true)]
    public void RequestValidationEnforcesItemAndTotalLimits(int itemCount, int quantity, bool expectedValid)
    {
        var request = new CreateUnitBatchRequest
        {
            Items = Enumerable.Range(1, itemCount)
                .Select(index => new CreateUnitBatchItem { ModelId = index, Quantity = quantity })
                .ToList()
        };

        var valid = IsValid(request) && request.Items.All(IsValid);

        Assert.Equal(expectedValid, valid);
    }

    [Fact]
    public void RequestValidationRejectsUnknownModelIdZero()
    {
        Assert.False(IsValid(new CreateUnitBatchItem { ModelId = 0, Quantity = 1 }));
    }

    private static bool IsValid(object instance) =>
        Validator.TryValidateObject(instance, new ValidationContext(instance), [], validateAllProperties: true);

    private static CreateUnitBatchRequest Request(params (long ModelId, int Quantity)[] items) =>
        new()
        {
            Items = items.Select(item => new CreateUnitBatchItem { ModelId = item.ModelId, Quantity = item.Quantity }).ToList()
        };

    private static LaptopModel Model(long id, string brand, string? sku) =>
        new()
        {
            Id = id,
            BrandId = id * 10,
            Name = $"Modelo {id}",
            Sku = sku,
            Brand = new Brand { Id = id * 10, Name = brand }
        };

    private sealed class FakeLaptopUnitRepository(List<LaptopModel> models, List<string> existingSerials)
        : ILaptopUnitRepository
    {
        private long nextId = 100;

        public List<LaptopUnit> Units { get; } = [];
        public List<string> ExistingSerials { get; } = existingSerials;
        public int BatchCount { get; private set; }
        public int FailuresBeforeSuccess { get; init; }
        public Action<List<string>>? OnFirstBatch { get; init; }

        public Task<IReadOnlyList<LaptopModel>> GetModelsWithBrandAsync(
            IReadOnlyCollection<long> modelIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<LaptopModel>>(models.Where(model => modelIds.Contains(model.Id)).ToList());

        public Task<IReadOnlyList<string>> GetSerialNumbersWithPrefixesAsync(
            IReadOnlyCollection<string> prefixes,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<string>>(ExistingSerials
                .Where(serial => prefixes.Any(prefix => serial.StartsWith(prefix + "-", StringComparison.Ordinal)))
                .ToList());

        public Task AddBatchAsync(IReadOnlyList<LaptopUnit> units, CancellationToken cancellationToken)
        {
            BatchCount++;
            if (BatchCount == 1)
            {
                OnFirstBatch?.Invoke(ExistingSerials);
            }

            if (BatchCount <= FailuresBeforeSuccess || units.Any(unit => ExistingSerials.Contains(unit.SerialNumber)))
            {
                throw new DbUpdateException(
                    "duplicate",
                    new PostgresException("duplicate key", "ERROR", "ERROR", PostgresErrorCodes.UniqueViolation));
            }

            foreach (var unit in units)
            {
                unit.Id = nextId++;
                Units.Add(unit);
                ExistingSerials.Add(unit.SerialNumber);
            }

            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<LaptopUnit>> GetAllAsync(LaptopUnitQuery query, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<LaptopUnit?> GetByIdAsync(long id, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<LaptopUnit?> GetByIdForUpdateAsync(long id, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<bool> ModelExistsAsync(long modelId, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<bool> SerialNumberExistsAsync(string serialNumber, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<bool> SerialNumberExistsForOtherUnitAsync(
            long unitId,
            string serialNumber,
            CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<bool> HasSaleHistoryAsync(long unitId, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task AddAsync(LaptopUnit unit, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task SaveChangesAsync(CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task DeleteAsync(LaptopUnit unit, CancellationToken cancellationToken) =>
            throw new NotSupportedException();
    }
}
