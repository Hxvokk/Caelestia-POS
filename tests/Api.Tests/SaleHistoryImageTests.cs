using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Xunit;

namespace Api.Tests;

public sealed class SaleHistoryImageTests
{
    [Fact]
    public async Task SaleDetailItemsCarryTheModelImageUrlOrNullWhenTheModelHasNone()
    {
        var sale = new Sale
        {
            Id = 7,
            UserId = Guid.NewGuid(),
            Date = DateTimeOffset.UtcNow,
            Total = 300m,
            Status = "completada",
            Payment = new SalePayment { Method = "efectivo", AmountReceived = 300m, Change = 0m, IsSimulated = true },
        };
        sale.Details.Add(CreateDetail(1, "SN-1", "https://cdn.example/model-a.png", 100m));
        sale.Details.Add(CreateDetail(2, "SN-2", null, 200m));
        var service = new SaleHistoryService(new FakeSaleRepository(sale));

        var detail = await service.GetByIdAsync(7, null, CancellationToken.None);

        Assert.NotNull(detail);
        Assert.Equal(2, detail.Items.Count);
        Assert.Equal("https://cdn.example/model-a.png", detail.Items[0].ImageUrl);
        Assert.Null(detail.Items[1].ImageUrl);
        Assert.Equal("SN-1", detail.Items[0].SerialNumber);
        Assert.Equal("Marca", detail.Items[0].BrandName);
        Assert.Equal(200m, detail.Items[1].UnitPrice);
    }

    [Fact]
    public async Task HistoryListCarriesTheSellerNameOfEachSale()
    {
        var sale = new Sale
        {
            Id = 9,
            UserId = Guid.NewGuid(),
            Date = DateTimeOffset.UtcNow,
            Total = 100m,
            Status = "completada",
            Payment = new SalePayment { Method = "debito", IsSimulated = true },
        };
        sale.Details.Add(CreateDetail(1, "SN-1", null, 100m));
        var service = new SaleHistoryService(new FakeSaleRepository(sale));

        var history = await service.GetHistoryAsync(null, CancellationToken.None);

        var item = Assert.Single(history);
        Assert.Equal("Vendedor", item.SellerName);
        Assert.Equal(sale.UserId, item.UserId);
    }

    private static SaleDetail CreateDetail(long unitId, string serial, string? imageUrl, decimal price) => new()
    {
        LaptopUnitId = unitId,
        UnitPrice = price,
        LaptopUnit = new LaptopUnit
        {
            Id = unitId,
            SerialNumber = serial,
            LaptopModel = new LaptopModel
            {
                Name = $"Modelo {unitId}",
                ImageUrl = imageUrl,
                Brand = new Brand { Name = "Marca" },
            },
        },
    };

    private sealed class FakeSaleRepository(Sale sale) : ISaleRepository
    {
        public Task<IReadOnlyList<Sale>> GetHistoryAsync(Guid? userId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<Sale>>([sale]);

        public Task<Sale?> GetByIdAsync(long saleId, Guid? userId, CancellationToken cancellationToken) =>
            Task.FromResult<Sale?>(saleId == sale.Id ? sale : null);

        public Task<string?> GetSellerNameAsync(Guid userId, CancellationToken cancellationToken) =>
            Task.FromResult<string?>("Vendedor");
    }
}
