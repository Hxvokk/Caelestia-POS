namespace Api.Modules.Advisor.Services;

public sealed class ComparisonModelsUnavailableException()
    : Exception("Alguno de los modelos seleccionados ya no está disponible.");
