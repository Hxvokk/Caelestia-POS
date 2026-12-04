using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Repositories;
using Api.Modules.Inventory.Models;

namespace Api.Modules.Advisor.Services;

public sealed class RecommendationService(
    IAdvisorRepository repository,
    IRecommendationAiClient aiClient) : IRecommendationService
{
    public const decimal FallbackMaximumBudget = 100_000m;

    private static readonly Regex EmailPattern = new(
        @"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly Regex PhonePattern = new(
        @"(?<!\d)\+?\d[\d\s().-]{8,}\d(?!\d)",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly Regex PriceKeyword = new(
        @"precio|barat|econom|cuesta|costo",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly Regex MemoryKeyword = new(
        @"\bram\b|memoria",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly Regex StorageKeyword = new(
        @"almacen|disco|\bssd\b",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly Regex GpuKeyword = new(
        @"\bgpu\b|graf|juego|video",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private static readonly CultureInfo MexicanCulture = CultureInfo.GetCultureInfo("es-MX");

    public async Task<AdvisorCompareResponse> CompareAsync(
        AdvisorCompareRequest request,
        CancellationToken cancellationToken)
    {
        var requestedIds = request.ModelIds.Distinct().ToArray();
        var found = await repository.GetAvailableModelsByIdsAsync(requestedIds, cancellationToken);
        var byId = found.ToDictionary(model => model.Id);
        if (requestedIds.Length == 0 || requestedIds.Any(id => !byId.ContainsKey(id)))
        {
            throw new ComparisonModelsUnavailableException();
        }

        var models = requestedIds.Select(id => byId[id]).ToArray();
        var safeQuestion = RemoveContactDetails(request.Question.Trim());
        var safeNeeds = NormalizeOptional(request.Needs) is { } needs ? RemoveContactDetails(needs) : null;

        string? answer = null;
        if (aiClient.IsConfigured)
        {
            var aiAnswer = await aiClient.AnswerComparisonAsync(
                safeQuestion,
                safeNeeds,
                models,
                cancellationToken);
            answer = NormalizeOptional(aiAnswer);
        }

        var usedAi = answer is not null;
        return new AdvisorCompareResponse(
            answer ?? AnswerByRules(models, safeQuestion, safeNeeds),
            usedAi,
            models.Select(model => new ComparedModelResponse(model.Id, model.Brand.Name, model.Name)).ToArray());
    }

    private static string AnswerByRules(
        IReadOnlyList<LaptopModel> models,
        string question,
        string? needs)
    {
        if (models.Count == 1)
        {
            return DescribeSingle(models[0]);
        }

        var normalizedQuestion = RemoveDiacritics(question).ToLowerInvariant();
        if (PriceKeyword.IsMatch(normalizedQuestion))
        {
            var cheapest = models.OrderBy(model => model.Price).ThenBy(model => model.Id).First();
            var mostExpensive = models.OrderByDescending(model => model.Price).ThenBy(model => model.Id).First();
            return $"El más económico es {DisplayName(cheapest)} con {FormatPrice(cheapest.Price)}. " +
                $"El de mayor precio es {DisplayName(mostExpensive)} con {FormatPrice(mostExpensive.Price)}.";
        }

        if (MemoryKeyword.IsMatch(normalizedQuestion))
        {
            if (models.All(model => MemoryGb(model) is null))
            {
                return "El catálogo no tiene datos suficientes de memoria para compararlos.";
            }

            var leaders = Leaders(models, model => MemoryGb(model) ?? 0);
            return $"El que tiene más memoria es {JoinNames(leaders)} con {MemoryGb(leaders[0])} GB.";
        }

        if (StorageKeyword.IsMatch(normalizedQuestion))
        {
            var leaders = Leaders(models, model => model.StorageGb);
            return $"El que tiene más almacenamiento es {JoinNames(leaders)} con {leaders[0].StorageGb} GB.";
        }

        if (GpuKeyword.IsMatch(normalizedQuestion))
        {
            if (models.All(model => model.GpuVramGb is null && GpuLevelRank(model) == 0))
            {
                return "El catálogo no tiene datos suficientes de GPU para compararlos.";
            }

            var best = models
                .OrderByDescending(model => model.GpuVramGb ?? 0)
                .ThenByDescending(GpuLevelRank)
                .ThenBy(model => model.Price)
                .ThenBy(model => model.Id)
                .First();
            var detail = best.Gpu
                ?? (best.GpuLevel is null ? "GPU sin nombre registrado" : $"GPU de nivel {best.GpuLevel}");
            if (best.GpuVramGb is { } vram)
            {
                detail += $" de {vram.ToString("0.##", CultureInfo.InvariantCulture)} GB";
            }

            return $"El que tiene mejor GPU es {DisplayName(best)} con {detail}.";
        }

        var cheapestModel = models.OrderBy(model => model.Price).ThenBy(model => model.Id).First();
        var sentences = new List<string>
        {
            $"El más económico es {DisplayName(cheapestModel)} con {FormatPrice(cheapestModel.Price)}."
        };
        var memoryLeaders = models.Any(model => MemoryGb(model) is not null)
            ? Leaders(models, model => MemoryGb(model) ?? 0)
            : null;
        var storageLeaders = Leaders(models, model => model.StorageGb);
        sentences.Add(memoryLeaders is null
            ? $"Con más almacenamiento: {JoinNames(storageLeaders)} ({storageLeaders[0].StorageGb} GB)."
            : $"Con más memoria: {JoinNames(memoryLeaders)} ({MemoryGb(memoryLeaders[0])} GB); " +
              $"con más almacenamiento: {JoinNames(storageLeaders)} ({storageLeaders[0].StorageGb} GB).");
        if (needs is not null)
        {
            var bestForNeeds = RankByRules(models, needs, null)[0];
            sentences.Add($"Para lo que necesitas destaca {DisplayName(bestForNeeds)}.");
        }

        return string.Join(" ", sentences);
    }

    private static string DescribeSingle(LaptopModel model)
    {
        var parts = new List<string>();
        if (model.UnifiedMemoryGb is { } unified)
        {
            parts.Add($"{unified} GB de memoria unificada");
        }
        else if (model.RamGb is { } ram)
        {
            parts.Add($"{ram} GB de RAM");
        }

        parts.Add($"{model.StorageGb} GB de almacenamiento {model.StorageType}".TrimEnd());
        parts.Add(model.Gpu is null ? "GPU no especificada" : $"GPU {model.Gpu}");
        var specs = parts.Count > 1
            ? string.Join(", ", parts.Take(parts.Count - 1)) + " y " + parts[^1]
            : parts[0];
        return $"{DisplayName(model)} ofrece {specs}, con procesador {model.ProcessorOrChip}, " +
            $"por {FormatPrice(model.Price)}.";
    }

    private static LaptopModel[] Leaders(IReadOnlyList<LaptopModel> models, Func<LaptopModel, int> value)
    {
        var maximum = models.Max(value);
        return models.Where(model => value(model) == maximum).ToArray();
    }

    private static string JoinNames(IReadOnlyList<LaptopModel> models) =>
        models.Count == 1
            ? DisplayName(models[0])
            : string.Join(", ", models.Take(models.Count - 1).Select(DisplayName)) + " y " + DisplayName(models[^1]);

    private static string DisplayName(LaptopModel model) => $"{model.Brand.Name} {model.Name}";

    private static int? MemoryGb(LaptopModel model) =>
        model.RamGb is null && model.UnifiedMemoryGb is null
            ? null
            : Math.Max(model.RamGb ?? 0, model.UnifiedMemoryGb ?? 0);

    private static int GpuLevelRank(LaptopModel model) => model.GpuLevel switch
    {
        "alto" => 3,
        "medio" => 2,
        "básico" => 1,
        _ => 0
    };

    private static string FormatPrice(decimal price) => price.ToString("C0", MexicanCulture);

    private static string RemoveDiacritics(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var character in value.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
            {
                builder.Append(character);
            }
        }

        return builder.ToString().Normalize(NormalizationForm.FormC);
    }

    public async Task<LaptopRecommendationResponse> RecommendAsync(
        LaptopRecommendationRequest request,
        CancellationToken cancellationToken)
    {
        var maximumBudget = await repository.GetMaximumAvailablePriceAsync(cancellationToken)
            ?? FallbackMaximumBudget;
        if (request.Budget > maximumBudget)
        {
            throw new BudgetExceedsMaximumException(maximumBudget);
        }

        var candidates = await repository.GetAvailableModelsWithinBudgetAsync(
            request.Budget,
            cancellationToken);
        var eligible = candidates
            .Where(model => model.Price <= request.Budget)
            .Where(model => MeetsMinimumRam(model, request.MinimumRamGb))
            .Where(model =>
                !request.MinimumStorageGb.HasValue ||
                model.StorageGb >= request.MinimumStorageGb.Value)
            .Where(model =>
                string.IsNullOrWhiteSpace(request.RequiredGpu) ||
                model.Gpu?.Contains(request.RequiredGpu.Trim(), StringComparison.OrdinalIgnoreCase) == true)
            .ToArray();

        if (eligible.Length == 0)
        {
            return new LaptopRecommendationResponse(
                "sin_candidatos",
                "No hay modelos disponibles dentro del presupuesto y los requisitos indicados.",
                false,
                []);
        }

        var safeNeeds = RemoveContactDetails(request.Needs.Trim());
        var safeSoftware = RemoveContactDetails(NormalizeOptional(request.Software) ?? string.Empty);
        var safeResolution = RemoveContactDetails(NormalizeOptional(request.Resolution) ?? string.Empty);
        IReadOnlyList<LaptopModel>? aiRanking = null;
        var usedAi = false;
        if (aiClient.IsConfigured)
        {
            var rankedIds = await aiClient.RankAsync(
                safeNeeds,
                string.IsNullOrWhiteSpace(safeSoftware) ? null : safeSoftware,
                string.IsNullOrWhiteSpace(safeResolution) ? null : safeResolution,
                eligible,
                cancellationToken);
            var byId = eligible.ToDictionary(model => model.Id);
            var ranked = rankedIds?
                .Distinct()
                .Where(byId.ContainsKey)
                .Select(id => byId[id])
                .Take(3)
                .ToArray();
            if (ranked is { Length: > 0 })
            {
                aiRanking = ranked;
                usedAi = true;
            }
        }

        var selected = aiRanking ?? RankByRules(eligible, safeNeeds, request.Software);
        return new LaptopRecommendationResponse(
            "recomendado",
            usedAi
                ? "Opciones ordenadas por el asesor y verificadas con el catálogo actual."
                : "Opciones ordenadas con reglas locales a partir del catálogo disponible.",
            usedAi,
            selected.Select(model => ToResponse(model, request)).ToArray());
    }

    private static bool MeetsMinimumRam(LaptopModel model, int? minimumRamGb)
    {
        if (!minimumRamGb.HasValue)
        {
            return true;
        }

        var availableMemory = Math.Max(model.RamGb ?? 0, model.UnifiedMemoryGb ?? 0);
        return availableMemory >= minimumRamGb.Value;
    }

    private static IReadOnlyList<LaptopModel> RankByRules(
        IReadOnlyList<LaptopModel> models,
        string needs,
        string? software)
    {
        var keywords = $"{needs} {software}".Split(
            [' ', '\t', '\r', '\n', ',', '.', ';', ':', '/', '-', '_', '(', ')'],
            StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(word => word.Length >= 3)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        return models
            .Select(model => new
            {
                Model = model,
                Score = keywords.Count(keyword =>
                    $"{model.Brand.Name} {model.Name} {model.ProcessorOrChip} {model.Gpu}"
                        .Contains(keyword, StringComparison.OrdinalIgnoreCase))
            })
            .OrderByDescending(item => item.Score)
            .ThenBy(item => item.Model.Price)
            .ThenBy(item => item.Model.Id)
            .Take(3)
            .Select(item => item.Model)
            .ToArray();
    }

    private static RecommendedLaptopResponse ToResponse(
        LaptopModel model,
        LaptopRecommendationRequest request)
    {
        var matches = new List<string>
        {
            "Dentro del presupuesto máximo",
            "Con unidades disponibles"
        };
        if (request.MinimumRamGb.HasValue)
        {
            matches.Add($"Cumple la memoria mínima de {request.MinimumRamGb.Value} GB");
        }
        if (request.MinimumStorageGb.HasValue)
        {
            matches.Add($"Cumple el almacenamiento mínimo de {request.MinimumStorageGb.Value} GB");
        }
        if (!string.IsNullOrWhiteSpace(request.RequiredGpu))
        {
            matches.Add($"Incluye una GPU que coincide con “{request.RequiredGpu.Trim()}”");
        }

        var limitations = new List<string>();
        if (model.RamGb is null && model.UnifiedMemoryGb is null)
        {
            limitations.Add("La memoria no está especificada en el catálogo.");
        }
        if (model.Gpu is null)
        {
            limitations.Add("La GPU no está especificada en el catálogo.");
        }
        if (!string.IsNullOrWhiteSpace(request.Resolution))
        {
            limitations.Add("La resolución de pantalla no está registrada; confírmala con el fabricante.");
        }
        if (!string.IsNullOrWhiteSpace(request.Software))
        {
            limitations.Add("El catálogo no confirma software instalado, licencias ni compatibilidad profesional.");
        }

        return new RecommendedLaptopResponse(
            model.Id,
            model.Brand.Name,
            model.Name,
            model.Price,
            model.ProcessorOrChip,
            model.RamGb,
            model.UnifiedMemoryGb,
            model.StorageGb,
            model.Gpu,
            string.Join(". ", matches) + ".",
            limitations);
    }

    private static string RemoveContactDetails(string value)
    {
        var withoutEmail = EmailPattern.Replace(value, "[correo omitido]");
        return PhonePattern.Replace(withoutEmail, "[teléfono omitido]");
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
