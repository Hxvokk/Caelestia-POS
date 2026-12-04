using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Api.Modules.Inventory.Models;

namespace Api.Modules.Advisor.Services;

public sealed class DeepSeekRecommendationClient(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<DeepSeekRecommendationClient> logger) : IRecommendationAiClient
{
    private const string Endpoint = "https://api.deepseek.com/chat/completions";
    private static readonly JsonSerializerOptions ResponseJsonOptions = new() { PropertyNameCaseInsensitive = true };
    private readonly string? _apiKey = configuration["DeepSeek:ApiKey"]?.Trim();
    private readonly string _model = configuration["DeepSeek:Model"]?.Trim() is { Length: > 0 } model
        ? model
        : "deepseek-flash";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<IReadOnlyList<long>?> RankAsync(
        string needs,
        string? software,
        string? resolution,
        IReadOnlyList<LaptopModel> candidates,
        CancellationToken cancellationToken)
    {
        if (!IsConfigured)
        {
            return null;
        }

        var payload = new
        {
            model = _model,
            messages = new object[]
            {
                new
                {
                    role = "system",
                    content = """
                        Rank only the supplied existing laptop candidates for the customer's technical needs.
                        Return JSON only with the shape {"modelIds":[integer,...]} and at most three unique IDs.
                        Never propose a model outside the supplied candidates. Do not infer missing specifications.
                        Do not return explanations, prices, personal data, or serial numbers.
                        """
                },
                new
                {
                    role = "user",
                    content = JsonSerializer.Serialize(new
                    {
                        needs,
                        requestedSoftware = software,
                        desiredResolution = resolution,
                        candidates = candidates.Select(ToSpecifications)
                    })
                }
            },
            response_format = new { type = "json_object" },
            temperature = 0,
            max_tokens = 512,
            stream = false,
            thinking = new { type = "disabled" }
        };

        return await SendAsync(
            payload,
            "recommendation",
            content => JsonSerializer.Deserialize<RankResponse>(content, ResponseJsonOptions)?
                .ModelIds?
                .Distinct()
                .Take(3)
                .ToArray(),
            cancellationToken);
    }

    public async Task<string?> AnswerComparisonAsync(
        string question,
        string? needs,
        IReadOnlyList<LaptopModel> models,
        CancellationToken cancellationToken)
    {
        if (!IsConfigured)
        {
            return null;
        }

        var payload = new
        {
            model = _model,
            messages = new object[]
            {
                new
                {
                    role = "system",
                    content = """
                        You compare laptops for a store seller. Answer the user's question in Spanish.
                        Be brief: at most 3 short sentences and about 60 words, plain text without markdown or lists.
                        Use ONLY the supplied specifications. Never invent specifications or mention models outside the supplied list.
                        When the user asks which one is better, name the recommended model from the list.
                        If the supplied data is not enough to answer, say so clearly.
                        Return JSON only with the shape {"answer":"..."}.
                        """
                },
                new
                {
                    role = "user",
                    content = JsonSerializer.Serialize(new
                    {
                        question,
                        customerNeeds = needs,
                        models = models.Select(ToSpecifications)
                    })
                }
            },
            response_format = new { type = "json_object" },
            temperature = 0,
            max_tokens = 300,
            stream = false,
            thinking = new { type = "disabled" }
        };

        return await SendAsync(
            payload,
            "comparison",
            content => JsonSerializer.Deserialize<ComparisonResponse>(content, ResponseJsonOptions)?.Answer is
                { } answer && !string.IsNullOrWhiteSpace(answer)
                ? answer.Trim()
                : null,
            cancellationToken);
    }

    private static object ToSpecifications(LaptopModel model) => new
    {
        id = model.Id,
        brand = model.Brand.Name,
        name = model.Name,
        model.ProcessorOrChip,
        model.RamGb,
        model.UnifiedMemoryGb,
        model.StorageGb,
        model.StorageType,
        model.Gpu,
        model.GpuType,
        model.GpuVramGb,
        model.Price
    };

    private async Task<T?> SendAsync<T>(
        object payload,
        string operation,
        Func<string, T?> parseContent,
        CancellationToken cancellationToken)
        where T : class
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Endpoint)
        {
            Content = JsonContent.Create(payload)
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);

        try
        {
            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "DeepSeek {Operation} returned HTTP {StatusCode}.",
                    operation,
                    response.StatusCode);
                return null;
            }

            using var body = await JsonDocument.ParseAsync(
                await response.Content.ReadAsStreamAsync(cancellationToken),
                cancellationToken: cancellationToken);
            var content = body.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();
            return string.IsNullOrWhiteSpace(content) ? null : parseContent(content);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("DeepSeek {Operation} timed out.", operation);
            return null;
        }
        catch (HttpRequestException exception)
        {
            logger.LogWarning(exception, "DeepSeek {Operation} request failed.", operation);
            return null;
        }
        catch (JsonException exception)
        {
            logger.LogWarning(exception, "DeepSeek {Operation} response was invalid JSON.", operation);
            return null;
        }
        catch (KeyNotFoundException exception)
        {
            logger.LogWarning(exception, "DeepSeek {Operation} response did not contain a completion.", operation);
            return null;
        }
        catch (IndexOutOfRangeException exception)
        {
            logger.LogWarning(exception, "DeepSeek {Operation} response did not contain a completion choice.", operation);
            return null;
        }
        catch (InvalidOperationException exception)
        {
            logger.LogWarning(exception, "DeepSeek {Operation} response had an unexpected format.", operation);
            return null;
        }
    }

    private sealed record RankResponse(long[]? ModelIds);

    private sealed record ComparisonResponse(string? Answer);
}
