namespace Api.Modules.Inventory.Services;

public interface IBrandLogoStorage
{
    Task<StoredModelImage?> UploadBrandLogoAsync(
        long brandId,
        byte[] content,
        string contentType,
        string extension,
        CancellationToken cancellationToken);

    Task DeleteAsync(string objectPath, CancellationToken cancellationToken);
}
