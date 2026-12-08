using Api.Modules.Inventory.Contracts;
using Api.Modules.Inventory.Models;
using Api.Modules.Inventory.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Modules.Inventory.Controllers;

[ApiController]
[Route("api/brands")]
[Authorize]
public sealed class BrandsController(
    IBrandService brandService,
    IBrandLogoService brandLogoService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<BrandResponse>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BrandResponse>>> GetAll(CancellationToken cancellationToken)
    {
        var brands = await brandService.GetAllAsync(cancellationToken);
        return Ok(brands.Select(ToResponse).ToArray());
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType<BrandResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BrandResponse>> GetById(long id, CancellationToken cancellationToken)
    {
        var brand = await brandService.GetByIdAsync(id, cancellationToken);
        return brand is null ? NotFound() : Ok(ToResponse(brand));
    }

    [HttpPost]
    [Authorize(Roles = "administrador")]
    [ProducesResponseType<BrandResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BrandResponse>> Create(
        CreateBrandRequest request,
        CancellationToken cancellationToken)
    {
        var brand = await brandService.CreateAsync(request.Name, cancellationToken);
        if (brand is null)
        {
            return Conflict(new ProblemDetails
            {
                Title = "La marca ya existe.",
                Status = StatusCodes.Status409Conflict
            });
        }

        var response = ToResponse(brand);
        return CreatedAtAction(nameof(GetById), new { id = brand.Id }, response);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "administrador")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(
        long id,
        UpdateBrandRequest request,
        CancellationToken cancellationToken)
    {
        var result = await brandService.UpdateAsync(id, request.Name, cancellationToken);
        return result switch
        {
            BrandUpdateResult.BrandNotFound => NotFound(),
            BrandUpdateResult.DuplicateName => Conflict(new ProblemDetails
            {
                Title = "La marca ya existe.",
                Status = StatusCodes.Status409Conflict
            }),
            _ => NoContent()
        };
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "administrador")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await brandService.DeleteAsync(id, cancellationToken);
        return result switch
        {
            BrandDeleteResult.BrandNotFound => NotFound(),
            BrandDeleteResult.HasModels => Conflict(new ProblemDetails
            {
                Title = "No se puede eliminar una marca con modelos asociados.",
                Status = StatusCodes.Status409Conflict
            }),
            _ => NoContent()
        };
    }

    [HttpPost("{id:long}/logo")]
    [Authorize(Roles = "administrador")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ModelImageFileValidator.MaximumFileSizeBytes + 64 * 1024)]
    [ProducesResponseType<BrandLogoResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<BrandLogoResponse>> UploadLogo(
        long id,
        [FromForm] IFormFile? file,
        CancellationToken cancellationToken)
    {
        var (result, logo) = await brandLogoService.UploadAsync(id, file, cancellationToken);
        return result switch
        {
            BrandLogoWriteResult.BrandNotFound => NotFound(new ProblemDetails
            {
                Title = "No se encontró la marca indicada.",
                Status = StatusCodes.Status404NotFound
            }),
            BrandLogoWriteResult.InvalidImage => BadRequest(new ProblemDetails
            {
                Title = "Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.",
                Status = StatusCodes.Status400BadRequest
            }),
            BrandLogoWriteResult.StorageUnavailable => StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new ProblemDetails
                {
                    Title = "No se pudo guardar el logo. Revisa la configuración de almacenamiento.",
                    Status = StatusCodes.Status503ServiceUnavailable
                }),
            _ => Ok(logo)
        };
    }

    private static BrandResponse ToResponse(Brand brand) =>
        new(brand.Id, brand.Name, brand.LogoUrl);
}
