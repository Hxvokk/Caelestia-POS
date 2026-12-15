using Api.Modules.Inventory.Models;

namespace Api.Modules.Advisor.Services;

public interface IRecommendationAiClient
{
    bool IsConfigured { get; }

    Task<AdvisorTurnAnswer?> AnswerTurnAsync(string message, string? needs, bool hasBudget,
        CancellationToken cancellationToken) => Task.FromResult<AdvisorTurnAnswer?>(null);

    Task<IReadOnlyList<long>?> RankAsync(
        string needs,
        string? software,
        string? resolution,
        IReadOnlyList<LaptopModel> candidates,
        CancellationToken cancellationToken);

    Task<ComparisonAiAnswer?> AnswerComparisonAsync(
        string question,
        string? needs,
        IReadOnlyList<LaptopModel> models,
        CancellationToken cancellationToken);
}

public sealed record AdvisorTurnAnswer(string Answer, string? Needs);
