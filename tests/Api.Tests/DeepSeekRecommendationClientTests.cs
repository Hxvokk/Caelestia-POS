using System.Net;
using System.Text;
using System.Text.Json;
using Api.Modules.Advisor.Services;
using Api.Modules.Inventory.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Api.Tests;

public sealed class DeepSeekRecommendationClientTests
{
    [Fact]
    public async Task ComparisonAsksForStructuredAnswersAndSuppliesFormattedPrices()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"relevant\":true,\"answer\":\"Ok.\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        await client.AnswerComparisonAsync("Diferencias clave", null, [CreateModel()], CancellationToken.None);

        using var body = JsonDocument.Parse(handler.RequestBody);
        var messages = body.RootElement.GetProperty("messages");
        var system = messages[0].GetProperty("content").GetString()!;
        using var user = JsonDocument.Parse(messages[1].GetProperty("content").GetString()!);
        var style = user.RootElement.GetProperty("answerStyle").GetString()!;
        Assert.Contains("starting with '• '", style);
        Assert.DoesNotContain("without markdown or lists", system);
        Assert.Contains("line breaks", system);
        Assert.Contains("copy priceMxn exactly", system);
        Assert.Equal("$20,000", user.RootElement.GetProperty("models")[0].GetProperty("priceMxn").GetString());
    }

    [Fact]
    public async Task ComparisonRejectsUnsolicitedFollowUpQuestions()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"relevant\":true,\"answer\":\"El modelo 7 encaja mejor. ¿La vas a llevar contigo?\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" }).Build();
        var client = new DeepSeekRecommendationClient(httpClient, configuration, NullLogger<DeepSeekRecommendationClient>.Instance);

        var answer = await client.AnswerComparisonAsync("¿Cuál es mejor?", "diseño gráfico", [], CancellationToken.None);

        Assert.Null(answer);
        Assert.Equal(1, handler.RequestCount);
    }

    [Fact]
    public async Task FirstTurnWithoutKnownUseLeavesThePromptToTheApp()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"answer\":\"Hola\",\"needs\":null}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" }).Build();
        var client = new DeepSeekRecommendationClient(httpClient, configuration, NullLogger<DeepSeekRecommendationClient>.Instance);

        var turn = await client.AnswerTurnAsync("hola", null, false, CancellationToken.None);

        Assert.Null(turn);
        using var body = JsonDocument.Parse(handler.RequestBody);
        var system = body.RootElement.GetProperty("messages")[0].GetProperty("content").GetString();
        Assert.Contains("Do not generate an answer", system);
        Assert.Equal(0, body.RootElement.GetProperty("temperature").GetDouble());
    }

    [Theory]
    [InlineData(true, "Voy a buscar laptops que se ajusten a tu uso y presupuesto.")]
    [InlineData(false, "¿Cuál es tu presupuesto máximo en pesos mexicanos?")]
    public async Task InitialTurnNeverDisplaysProviderFollowUpQuestions(bool hasBudget, string expectedAnswer)
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"answer\":\"¿La vas a llevar contigo o la usarás en tu escritorio?\",\"needs\":\"Apple para diseño gráfico\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" }).Build();
        var client = new DeepSeekRecommendationClient(httpClient, configuration, NullLogger<DeepSeekRecommendationClient>.Instance);
        var message = hasBudget ? "Necesito una Apple para diseño gráfico con $70,000" : "Necesito una Apple para diseño gráfico";

        var turn = await client.AnswerTurnAsync(message, null, hasBudget, CancellationToken.None);

        Assert.Equal(new AdvisorTurnAnswer(expectedAnswer, "Apple para diseño gráfico"), turn);
        Assert.Equal(1, handler.RequestCount);
    }

    [Fact]
    public async Task KnownUseAndBudgetSkipTheChatTurnWithoutCallingTheProvider()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"answer\":\"¿La usarás en escritorio?\",\"needs\":null}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" }).Build();
        var client = new DeepSeekRecommendationClient(httpClient, configuration, NullLogger<DeepSeekRecommendationClient>.Instance);

        var result = await client.AnswerTurnAsync("$50,000", "videojuegos", true, CancellationToken.None);

        Assert.Null(result);
        Assert.Equal(0, handler.RequestCount);
    }

    [Fact]
    public async Task FirstTurnUsesAiWithoutCatalogCandidatesAndRedactsContacts()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"needs\":null}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" }).Build();
        var client = new DeepSeekRecommendationClient(httpClient, configuration, NullLogger<DeepSeekRecommendationClient>.Instance);
        var result = await client.AnswerTurnAsync("Hola, ana@example.com", "Excel, +52 55 1234 5678", false, CancellationToken.None);
        Assert.NotNull(result);
        Assert.Equal("¿Cuál es tu presupuesto máximo en pesos mexicanos?", result.Answer);
        Assert.Null(result.Needs);
        Assert.DoesNotContain("ana@example.com", handler.RequestBody);
        Assert.DoesNotContain("1234 5678", handler.RequestBody);
        Assert.DoesNotContain("models", JsonDocument.Parse(handler.RequestBody!).RootElement.GetProperty("messages")[1].GetProperty("content").GetString());
    }

    [Fact]
    public async Task RequestSendsOnlyModelSpecificationsAndNeverSerialNumbers()
    {
        var handler = new CapturingHandler();
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DeepSeek:ApiKey"] = "test-server-key",
                ["DeepSeek:Model"] = "deepseek-flash"
            })
            .Build();
        var client = new DeepSeekRecommendationClient(
            httpClient,
            configuration,
            NullLogger<DeepSeekRecommendationClient>.Instance);
        var model = new LaptopModel
        {
            Id = 7,
            Name = "Model 7",
            ProcessorOrChip = "CPU model",
            Price = 20_000m,
            StorageGb = 512,
            Brand = new Brand { Name = "Brand" },
            Units = [new LaptopUnit { SerialNumber = "PRIVATE-SERIAL-123" }]
        };

        var ranking = await client.RankAsync(
            "video editing",
            null,
            null,
            [model],
            CancellationToken.None);

        Assert.Equal([7L], ranking);
        Assert.Contains("video editing", handler.RequestBody);
        Assert.Contains("deepseek-flash", handler.RequestBody);
        Assert.DoesNotContain("PRIVATE-SERIAL-123", handler.RequestBody);
        Assert.Equal("Bearer test-server-key", handler.Authorization);
    }

    [Fact]
    public async Task RankingPromptAsksToPreferTheBrandTheCustomerNames()
    {
        var handler = new CapturingHandler();
        using var httpClient = new HttpClient(handler);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DeepSeek:ApiKey"] = "test-server-key" })
            .Build();
        var client = new DeepSeekRecommendationClient(
            httpClient,
            configuration,
            NullLogger<DeepSeekRecommendationClient>.Instance);
        var model = new LaptopModel
        {
            Id = 7,
            Name = "Model 7",
            ProcessorOrChip = "CPU model",
            Price = 20_000m,
            StorageGb = 512,
            Brand = new Brand { Name = "Apple" }
        };

        await client.RankAsync("video editing, Apple brand", null, null, [model], CancellationToken.None);

        Assert.Contains("specific brand", handler.RequestBody);
        Assert.Contains("still return the best candidates", handler.RequestBody);
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task ReturnsNullWhenDeepSeekReturnsAnErrorStatus(HttpStatusCode statusCode)
    {
        var handler = new CapturingHandler(statusCode, """{"error":"unavailable"}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        var ranking = await client.RankAsync("study", null, null, [], CancellationToken.None);

        Assert.Null(ranking);
        Assert.Equal(1, handler.RequestCount);
    }

    [Fact]
    public async Task ReturnsNullWhenDeepSeekResponseIsMalformed()
    {
        var handler = new CapturingHandler(HttpStatusCode.OK, """{"unexpected":true}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        var ranking = await client.RankAsync("study", null, null, [], CancellationToken.None);

        Assert.Null(ranking);
    }

    [Fact]
    public async Task DoesNotCallDeepSeekWhenApiKeyIsNotConfigured()
    {
        var handler = new CapturingHandler();
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: null);

        var ranking = await client.RankAsync("study", null, null, [], CancellationToken.None);

        Assert.Null(ranking);
        Assert.Equal(0, handler.RequestCount);
    }

    [Fact]
    public async Task ComparisonRequestSendsQuestionAndSpecsButNeverSerialNumbers()
    {
        var handler = new CapturingHandler(
            HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"answer\":\"Model 7 es mejor.\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");
        var model = new LaptopModel
        {
            Id = 7,
            Name = "Model 7",
            ProcessorOrChip = "CPU model",
            Price = 20_000m,
            StorageGb = 512,
            Brand = new Brand { Name = "Brand" },
            Units = [new LaptopUnit { SerialNumber = "PRIVATE-SERIAL-123" }]
        };

        var answer = await client.AnswerComparisonAsync(
            "which is better",
            "video editing",
            [model],
            CancellationToken.None);

        Assert.Equal(new ComparisonAiAnswer(true, "Model 7 es mejor."), answer);
        Assert.Contains("which is better", handler.RequestBody);
        Assert.Contains("video editing", handler.RequestBody);
        Assert.Contains("Model 7", handler.RequestBody);
        Assert.Contains("\"json_object\"", handler.RequestBody);
        Assert.Contains("\"thinking\":{\"type\":\"disabled\"}", handler.RequestBody);
        Assert.Contains("\"max_tokens\":300", handler.RequestBody);
        Assert.Contains("\"temperature\":0", handler.RequestBody);
        Assert.DoesNotContain("PRIVATE-SERIAL-123", handler.RequestBody);
        Assert.Equal("Bearer test-server-key", handler.Authorization);
    }

    [Theory]
    [InlineData(HttpStatusCode.OK, """{"unexpected":true}""")]
    [InlineData(HttpStatusCode.OK, """{"choices":[{"message":{"content":"{\"answer\":\"  \"}"}}]}""")]
    [InlineData(HttpStatusCode.OK, """{"choices":[{"message":{"content":"not json"}}]}""")]
    [InlineData(HttpStatusCode.InternalServerError, """{"error":"unavailable"}""")]
    public async Task ComparisonReturnsNullOnFailureOrBlankAnswer(HttpStatusCode statusCode, string body)
    {
        var handler = new CapturingHandler(statusCode, body);
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        var answer = await client.AnswerComparisonAsync("which", null, [], CancellationToken.None);

        Assert.Null(answer);
        Assert.Equal(1, handler.RequestCount);
    }

    [Fact]
    public async Task ComparisonDoesNotCallDeepSeekWhenApiKeyIsNotConfigured()
    {
        var handler = new CapturingHandler();
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: null);

        var answer = await client.AnswerComparisonAsync("which", null, [], CancellationToken.None);

        Assert.Null(answer);
        Assert.Equal(0, handler.RequestCount);
    }

    [Theory]
    [InlineData("¿Cuál es mejor?", "Pick ONE model")]
    [InlineData("Diferencias clave", "do NOT recommend a winner")]
    [InlineData("¿Cuál rinde más para mi uso?", "best fits customerNeeds")]
    [InlineData("¿Mejor relación calidad-precio?", "Judge the price against the specifications")]
    [InlineData("Cuéntame sus ventajas", "Answer exactly the question asked and nothing more")]
    public async Task ComparisonPayloadCarriesAnswerStyleForEachIntentAndScopeRules(string question, string expectedStyle)
    {
        var handler = new CapturingHandler(
            HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"relevant\":true,\"answer\":\"Ok.\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        await client.AnswerComparisonAsync(question, "edición", [CreateModel()], CancellationToken.None);

        using var body = JsonDocument.Parse(handler.RequestBody);
        var messages = body.RootElement.GetProperty("messages");
        var system = messages[0].GetProperty("content").GetString()!;
        using var user = JsonDocument.Parse(messages[1].GetProperty("content").GetString()!);
        var style = user.RootElement.GetProperty("answerStyle").GetString()!;
        Assert.Contains(expectedStyle, style);
        Assert.Equal(question, user.RootElement.GetProperty("question").GetString());
        Assert.Equal("edición", user.RootElement.GetProperty("customerNeeds").GetString());
        Assert.Contains("Answer ONLY what the question asks", system);
        Assert.Contains("Do NOT repeat a general summary or comparison unless", system);
        Assert.Contains("never reuse boilerplate", system);
        Assert.Contains("""{"relevant":false,"answer":""}""", system);
        Assert.Contains("arithmetic", system);
        Assert.Contains("Use ONLY the supplied specifications", system);
        Assert.Contains("answerStyle", system);
        Assert.Contains("Spanish", system);
        Assert.Contains("\"temperature\":0", handler.RequestBody);
        Assert.Contains("\"thinking\":{\"type\":\"disabled\"}", handler.RequestBody);
    }

    [Fact]
    public async Task ComparisonMarkedIrrelevantNeverReturnsTheAiText()
    {
        var handler = new CapturingHandler(
            HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"relevant\":false,\"answer\":\"2 + 2 = 4\"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        var answer = await client.AnswerComparisonAsync("¿cuánto es 2+2?", null, [CreateModel()], CancellationToken.None);

        Assert.Equal(new ComparisonAiAnswer(false, null), answer);
    }

    [Fact]
    public async Task ComparisonMarkedRelevantReturnsTrimmedAnswer()
    {
        var handler = new CapturingHandler(
            HttpStatusCode.OK,
            """{"choices":[{"message":{"content":"{\"relevant\":true,\"answer\":\"  Model 7 rinde más.  \"}"}}]}""");
        using var httpClient = new HttpClient(handler);
        var client = CreateClient(httpClient, apiKey: "test-server-key");

        var answer = await client.AnswerComparisonAsync("¿Cuál rinde más?", null, [CreateModel()], CancellationToken.None);

        Assert.Equal(new ComparisonAiAnswer(true, "Model 7 rinde más."), answer);
    }

    private static LaptopModel CreateModel() => new()
    {
        Id = 7,
        Name = "Model 7",
        ProcessorOrChip = "CPU model",
        Price = 20_000m,
        StorageGb = 512,
        Brand = new Brand { Name = "Brand" }
    };

    private static DeepSeekRecommendationClient CreateClient(HttpClient httpClient, string? apiKey)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DeepSeek:ApiKey"] = apiKey
            })
            .Build();

        return new DeepSeekRecommendationClient(
            httpClient,
            configuration,
            NullLogger<DeepSeekRecommendationClient>.Instance);
    }

    private sealed class CapturingHandler(
        HttpStatusCode statusCode = HttpStatusCode.OK,
        string responseBody = """{"choices":[{"message":{"content":"{\"modelIds\":[7]}"}}]}""")
        : HttpMessageHandler
    {
        public string RequestBody { get; private set; } = string.Empty;
        public string? Authorization { get; private set; }
        public int RequestCount { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            RequestCount++;
            RequestBody = await request.Content!.ReadAsStringAsync(cancellationToken);
            Authorization = request.Headers.Authorization?.ToString();
            return new HttpResponseMessage(statusCode)
            {
                Content = new StringContent(responseBody, Encoding.UTF8, "application/json")
            };
        }
    }
}
