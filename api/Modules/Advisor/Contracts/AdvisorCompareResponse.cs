namespace Api.Modules.Advisor.Contracts;

public sealed record AdvisorCompareResponse(
    string Answer,
    bool UsedAi,
    IReadOnlyList<ComparedModelResponse> Models);

public sealed record ComparedModelResponse(
    long ModelId,
    string BrandName,
    string ModelName);
