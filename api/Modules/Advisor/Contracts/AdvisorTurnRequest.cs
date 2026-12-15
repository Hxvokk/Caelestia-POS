using System.ComponentModel.DataAnnotations;

namespace Api.Modules.Advisor.Contracts;

public sealed class AdvisorTurnRequest
{
    [Required, StringLength(1000)]
    public string Message { get; init; } = string.Empty;

    [StringLength(1000)]
    public string? Needs { get; init; }

    public bool HasBudget { get; init; }
}
