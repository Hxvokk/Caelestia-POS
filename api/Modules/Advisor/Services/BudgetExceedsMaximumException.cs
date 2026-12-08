using System.Globalization;

namespace Api.Modules.Advisor.Services;

public sealed class BudgetExceedsMaximumException(decimal maximumBudget)
    : Exception(
        $"El presupuesto máximo permitido es {maximumBudget.ToString("C2", CultureInfo.GetCultureInfo("es-MX"))}.")
{
    public decimal MaximumBudget { get; } = maximumBudget;
}
