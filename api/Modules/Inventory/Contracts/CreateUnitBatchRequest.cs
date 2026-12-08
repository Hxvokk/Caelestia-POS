using System.ComponentModel.DataAnnotations;

namespace Api.Modules.Inventory.Contracts;

public sealed class CreateUnitBatchRequest : IValidatableObject
{
    public const int MaxItems = 500;
    public const int MaxQuantityPerItem = 200;
    public const int MaxTotalUnits = 1000;

    [Required(ErrorMessage = "Indica al menos un modelo.")]
    [MinLength(1, ErrorMessage = "Indica al menos un modelo.")]
    [MaxLength(MaxItems, ErrorMessage = "No se pueden incluir más de 500 modelos por lote.")]
    public List<CreateUnitBatchItem> Items { get; init; } = [];

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Items.Sum(item => (long)item.Quantity) > MaxTotalUnits)
        {
            yield return new ValidationResult(
                "No se pueden registrar más de 1000 unidades por lote.",
                [nameof(Items)]);
        }
    }
}

public sealed class CreateUnitBatchItem
{
    [Range(1, long.MaxValue, ErrorMessage = "El modelo indicado no es válido.")]
    public long ModelId { get; init; }

    [Range(1, CreateUnitBatchRequest.MaxQuantityPerItem, ErrorMessage = "La cantidad por modelo debe estar entre 1 y 200.")]
    public int Quantity { get; init; }
}
