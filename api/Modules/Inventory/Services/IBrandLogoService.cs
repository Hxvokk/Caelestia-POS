using Api.Modules.Inventory.Contracts;
using Microsoft.AspNetCore.Http;

namespace Api.Modules.Inventory.Services;

public enum BrandLogoWriteResult
{
    Success,
    BrandNotFound,
    InvalidImage,
    StorageUnavailable
}

public interface IBrandLogoService
{
    Task<(BrandLogoWriteResult Result, BrandLogoResponse? Logo)> UploadAsync(
        long brandId,
        IFormFile? file,
        CancellationToken cancellationToken);
}
