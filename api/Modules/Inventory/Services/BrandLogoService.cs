using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Repositories;
using Microsoft.AspNetCore.Http;

namespace Api.Modules.Inventory.Services;

public sealed class BrandLogoService(
    IBrandRepository repository,
    IBrandLogoStorage storage) : IBrandLogoService
{
    public async Task<(BrandLogoWriteResult Result, BrandLogoResponse? Logo)> UploadAsync(
        long brandId,
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null ||
            file.Length is <= 0 or > ModelImageFileValidator.MaximumFileSizeBytes)
        {
            return (BrandLogoWriteResult.InvalidImage, null);
        }

        var brand = await repository.GetByIdForUpdateAsync(brandId, cancellationToken);
        if (brand is null)
        {
            return (BrandLogoWriteResult.BrandNotFound, null);
        }

        await using var buffer = new MemoryStream((int)file.Length);
        await file.CopyToAsync(buffer, cancellationToken);
        var bytes = buffer.ToArray();
        if (!ModelImageFileValidator.TryGetFormat(
                file.ContentType,
                bytes.AsSpan(0, Math.Min(bytes.Length, 12)),
                out var format))
        {
            return (BrandLogoWriteResult.InvalidImage, null);
        }

        var stored = await storage.UploadBrandLogoAsync(
            brandId,
            bytes,
            format!.ContentType,
            format.Extension,
            cancellationToken);
        if (stored is null)
        {
            return (BrandLogoWriteResult.StorageUnavailable, null);
        }

        var previousLogoUrl = brand.LogoUrl;
        brand.LogoUrl = stored.PublicUrl;
        try
        {
            await repository.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            await storage.DeleteAsync(stored.ObjectPath, CancellationToken.None);
            throw;
        }

        if (TryGetStoredObjectPath(previousLogoUrl, out var previousObjectPath) &&
            !string.Equals(previousObjectPath, stored.ObjectPath, StringComparison.Ordinal))
        {
            await storage.DeleteAsync(previousObjectPath, cancellationToken);
        }

        return (BrandLogoWriteResult.Success, new BrandLogoResponse(stored.PublicUrl));
    }

    private static bool TryGetStoredObjectPath(string? logoUrl, out string objectPath)
    {
        objectPath = string.Empty;
        if (!Uri.TryCreate(logoUrl, UriKind.Absolute, out var uri))
        {
            return false;
        }

        var marker = "/storage/v1/object/public/catalog-images/";
        var markerIndex = uri.AbsolutePath.IndexOf(marker, StringComparison.Ordinal);
        if (markerIndex < 0)
        {
            return false;
        }

        objectPath = Uri.UnescapeDataString(uri.AbsolutePath[(markerIndex + marker.Length)..]);
        return objectPath.StartsWith("brands/", StringComparison.Ordinal);
    }
}
