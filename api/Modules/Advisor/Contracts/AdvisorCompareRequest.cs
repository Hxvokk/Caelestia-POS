using System.ComponentModel.DataAnnotations;

namespace Api.Modules.Advisor.Contracts;

public sealed class AdvisorCompareRequest
{
    public const int MaximumModels = 3;

    [ComparisonModelIds]
    public IReadOnlyList<long> ModelIds { get; init; } = [];

    [Required(ErrorMessage = "Escribe la pregunta para comparar los modelos.")]
    [StringLength(300, ErrorMessage = "La pregunta no puede superar 300 caracteres.")]
    public string Question { get; init; } = string.Empty;

    [StringLength(1000, ErrorMessage = "La necesidad no puede superar 1000 caracteres.")]
    public string? Needs { get; init; }
}

[AttributeUsage(AttributeTargets.Property)]
public sealed class ComparisonModelIdsAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        var memberNames = validationContext.MemberName is { } memberName ? new[] { memberName } : null;
        var ids = (value as IEnumerable<long>)?.ToArray() ?? [];
        if (ids.Length is 0 or > AdvisorCompareRequest.MaximumModels)
        {
            return new ValidationResult("Selecciona entre uno y tres modelos para comparar.", memberNames);
        }

        if (ids.Any(id => id <= 0))
        {
            return new ValidationResult("Los modelos seleccionados no son válidos.", memberNames);
        }

        if (ids.Distinct().Count() != ids.Length)
        {
            return new ValidationResult("No repitas modelos en la comparación.", memberNames);
        }

        return ValidationResult.Success;
    }
}
