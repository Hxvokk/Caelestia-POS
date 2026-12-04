namespace Api.Modules.Advisor.Services;

/// <summary>
/// Result of asking the AI about the selected laptops. <see cref="Relevant"/> is false when the AI judged
/// the question unrelated to the laptops; in that case <see cref="Answer"/> is always null.
/// </summary>
public sealed record ComparisonAiAnswer(bool Relevant, string? Answer);
