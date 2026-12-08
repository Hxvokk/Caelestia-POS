using System.Net;
using Api.Data;
using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Controllers;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Repositories;
using Api.Modules.Inventory.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Api.Tests;

public sealed class BrandLogoTests
{
    private static readonly byte[] PngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];

    [Fact]
    public async Task UploadStoresValidLogoAndSavesItsUrlOnTheBrand()
    {
        var brand = new Brand { Id = 3, Name = "Acer" };
        var repository = new FakeBrandRepository([brand]);
        var storage = new FakeLogoStorage();
        var service = new BrandLogoService(repository, storage);

        var (result, logo) = await service.UploadAsync(3, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        Assert.Equal(BrandLogoWriteResult.Success, result);
        Assert.Equal(storage.LastPublicUrl, logo!.LogoUrl);
        Assert.Equal(storage.LastPublicUrl, brand.LogoUrl);
        Assert.Equal(3, storage.LastBrandId);
        Assert.Equal("image/png", storage.LastContentType);
        Assert.Equal(".png", storage.LastExtension);
        Assert.Equal(1, repository.SaveCount);
    }

    [Fact]
    public async Task UploadReturnsBrandNotFoundWithoutStoringAnything()
    {
        var repository = new FakeBrandRepository([]);
        var storage = new FakeLogoStorage();
        var service = new BrandLogoService(repository, storage);

        var (result, logo) = await service.UploadAsync(99, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        Assert.Equal(BrandLogoWriteResult.BrandNotFound, result);
        Assert.Null(logo);
        Assert.Equal(0, storage.UploadCount);
        Assert.Equal(0, repository.SaveCount);
    }

    public static TheoryData<byte[]?, string> InvalidFiles => new()
    {
        { null, "image/png" },
        { Array.Empty<byte>(), "image/png" },
        { PngBytes, "text/plain" },
        { PngBytes, "image/jpeg" },
        { new byte[] { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61 }, "image/gif" },
        { new byte[ModelImageFileValidator.MaximumFileSizeBytes + 1], "image/png" },
    };

    [Theory]
    [MemberData(nameof(InvalidFiles))]
    public async Task UploadRejectsMissingOversizedOrUnsupportedImageAndKeepsTheLogo(byte[]? bytes, string contentType)
    {
        var brand = new Brand { Id = 3, Name = "Acer", LogoUrl = "https://cdn.example/old.png" };
        var repository = new FakeBrandRepository([brand]);
        var storage = new FakeLogoStorage();
        var service = new BrandLogoService(repository, storage);
        var file = bytes is null ? null : CreateFile(bytes, contentType);

        var (result, logo) = await service.UploadAsync(3, file, CancellationToken.None);

        Assert.Equal(BrandLogoWriteResult.InvalidImage, result);
        Assert.Null(logo);
        Assert.Equal("https://cdn.example/old.png", brand.LogoUrl);
        Assert.Equal(0, storage.UploadCount);
        Assert.Equal(0, repository.SaveCount);
    }

    [Fact]
    public async Task UploadReturnsStorageUnavailableWhenStorageFails()
    {
        var brand = new Brand { Id = 3, Name = "Acer" };
        var repository = new FakeBrandRepository([brand]);
        var storage = new FakeLogoStorage { Fail = true };
        var service = new BrandLogoService(repository, storage);

        var (result, _) = await service.UploadAsync(3, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        Assert.Equal(BrandLogoWriteResult.StorageUnavailable, result);
        Assert.Null(brand.LogoUrl);
        Assert.Equal(0, repository.SaveCount);
    }

    [Fact]
    public async Task UploadDeletesThePreviousStoredBrandLogo()
    {
        var brand = new Brand
        {
            Id = 3,
            Name = "Acer",
            LogoUrl = "https://example.supabase.co/storage/v1/object/public/catalog-images/brands/3/old.png"
        };
        var repository = new FakeBrandRepository([brand]);
        var storage = new FakeLogoStorage();
        var service = new BrandLogoService(repository, storage);

        await service.UploadAsync(3, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        Assert.Equal(["brands/3/old.png"], storage.DeletedPaths);
    }

    [Fact]
    public async Task ControllerReturns404WhenTheBrandDoesNotExist()
    {
        var controller = CreateController(new FakeBrandRepository([]), new FakeLogoStorage());

        var response = await controller.UploadLogo(99, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(response.Result);
        var problem = Assert.IsType<ProblemDetails>(notFound.Value);
        Assert.Equal("No se encontró la marca indicada.", problem.Title);
        Assert.Equal(StatusCodes.Status404NotFound, problem.Status);
    }

    [Fact]
    public async Task ControllerReturns400OnAnInvalidImage()
    {
        var repository = new FakeBrandRepository([new Brand { Id = 3, Name = "Acer" }]);
        var controller = CreateController(repository, new FakeLogoStorage());

        var response = await controller.UploadLogo(3, CreateFile(PngBytes, "text/plain"), CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(response.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal("Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.", problem.Title);
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
    }

    [Fact]
    public async Task ControllerReturns200WithTheLogoUrl()
    {
        var repository = new FakeBrandRepository([new Brand { Id = 3, Name = "Acer" }]);
        var storage = new FakeLogoStorage();
        var controller = CreateController(repository, storage);

        var response = await controller.UploadLogo(3, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(response.Result);
        var body = Assert.IsType<BrandLogoResponse>(ok.Value);
        Assert.Equal(storage.LastPublicUrl, body.LogoUrl);
    }

    [Fact]
    public async Task ControllerReturns503WhenStorageIsUnavailable()
    {
        var repository = new FakeBrandRepository([new Brand { Id = 3, Name = "Acer" }]);
        var controller = CreateController(repository, new FakeLogoStorage { Fail = true });

        var response = await controller.UploadLogo(3, CreateFile(PngBytes, "image/png"), CancellationToken.None);

        var result = Assert.IsType<ObjectResult>(response.Result);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, result.StatusCode);
    }

    [Fact]
    public async Task BrandResponsesCarryTheLogoUrl()
    {
        var repository = new FakeBrandRepository(
        [
            new Brand { Id = 1, Name = "Acer", LogoUrl = "https://cdn.example/acer.png" },
            new Brand { Id = 2, Name = "Dell" },
        ]);
        var controller = CreateController(repository, new FakeLogoStorage());

        var single = await controller.GetById(1, CancellationToken.None);
        var all = await controller.GetAll(CancellationToken.None);

        var one = Assert.IsType<BrandResponse>(Assert.IsType<OkObjectResult>(single.Result).Value);
        Assert.Equal(new BrandResponse(1, "Acer", "https://cdn.example/acer.png"), one);
        var list = Assert.IsType<BrandResponse[]>(Assert.IsType<OkObjectResult>(all.Result).Value);
        Assert.Equal("https://cdn.example/acer.png", list[0].LogoUrl);
        Assert.Null(list[1].LogoUrl);
    }

    [Fact]
    public async Task SupabaseStorageUploadsBrandLogosUnderTheBrandsFolder()
    {
        var handler = new OkHandler();
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Supabase:Url"] = "https://example.supabase.co",
                ["Supabase:ServiceRoleKey"] = "server-only-test-key"
            })
            .Build();
        IBrandLogoStorage storage = new SupabaseModelImageStorage(
            httpClient,
            configuration,
            NullLogger<SupabaseModelImageStorage>.Instance);

        var stored = await storage.UploadBrandLogoAsync(7, PngBytes, "image/png", ".png", CancellationToken.None);

        Assert.NotNull(stored);
        Assert.StartsWith(
            "https://example.supabase.co/storage/v1/object/public/catalog-images/brands/7/",
            stored.PublicUrl);
        Assert.StartsWith("brands/7/", stored.ObjectPath);
        Assert.Contains("/storage/v1/object/catalog-images/brands/7/", handler.RequestUri);
    }

    [Fact]
    public void BrandLogoMapsToTheLogoUrlColumn()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=caelestia_test;Username=test;Password=test")
            .Options;
        using var dbContext = new AppDbContext(options);

        var property = dbContext.Model.FindEntityType(typeof(Brand))!.FindProperty(nameof(Brand.LogoUrl))!;

        Assert.Equal("logo_url", property.GetColumnName());
        Assert.Equal(500, property.GetMaxLength());
        Assert.True(property.IsNullable);
    }

    private static BrandsController CreateController(FakeBrandRepository repository, FakeLogoStorage storage) =>
        new(new BrandService(repository), new BrandLogoService(repository, storage));

    private static IFormFile CreateFile(byte[] bytes, string contentType) =>
        new FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", "logo")
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };

    private sealed class OkHandler : HttpMessageHandler
    {
        public string RequestUri { get; private set; } = string.Empty;

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            RequestUri = request.RequestUri!.ToString();
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
        }
    }

    private sealed class FakeLogoStorage : IBrandLogoStorage
    {
        public bool Fail { get; init; }
        public int UploadCount { get; private set; }
        public long? LastBrandId { get; private set; }
        public string? LastContentType { get; private set; }
        public string? LastExtension { get; private set; }
        public string? LastPublicUrl { get; private set; }
        public List<string> DeletedPaths { get; } = [];

        public Task<StoredModelImage?> UploadBrandLogoAsync(
            long brandId,
            byte[] content,
            string contentType,
            string extension,
            CancellationToken cancellationToken)
        {
            UploadCount++;
            if (Fail)
            {
                return Task.FromResult<StoredModelImage?>(null);
            }

            LastBrandId = brandId;
            LastContentType = contentType;
            LastExtension = extension;
            var objectPath = $"brands/{brandId}/new{extension}";
            LastPublicUrl = $"https://example.supabase.co/storage/v1/object/public/catalog-images/{objectPath}";
            return Task.FromResult<StoredModelImage?>(new StoredModelImage(LastPublicUrl, objectPath));
        }

        public Task DeleteAsync(string objectPath, CancellationToken cancellationToken)
        {
            DeletedPaths.Add(objectPath);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeBrandRepository(List<Brand> brands) : IBrandRepository
    {
        public int SaveCount { get; private set; }

        public Task<IReadOnlyList<Brand>> GetAllAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<Brand>>(brands);

        public Task<Brand?> GetByIdAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(brands.SingleOrDefault(brand => brand.Id == id));

        public Task<Brand?> GetByIdForUpdateAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(brands.SingleOrDefault(brand => brand.Id == id));

        public Task<bool> NameExistsAsync(
            string name,
            CancellationToken cancellationToken,
            long? excludedBrandId = null) =>
            Task.FromResult(false);

        public Task<bool> HasModelsAsync(long id, CancellationToken cancellationToken) =>
            Task.FromResult(false);

        public Task AddAsync(Brand brand, CancellationToken cancellationToken)
        {
            brands.Add(brand);
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken)
        {
            SaveCount++;
            return Task.CompletedTask;
        }

        public Task DeleteAsync(Brand brand, CancellationToken cancellationToken)
        {
            brands.Remove(brand);
            return Task.CompletedTask;
        }
    }
}
