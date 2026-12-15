using System.Globalization;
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
    public const string OffTopicAnswer = "Solo puedo ayudarte con preguntas sobre las laptops que seleccionaste.";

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
    private static readonly Regex LaptopKeyword = new(
        @"laptop|equipo|modelo|precio|barat|econom|costo|cuesta|\bram\b|memoria|almacen|disco|\bssd\b|\bgpu\b|graf|" +
        @"procesador|\bcpu\b|bateria|pantalla|peso|rinde|rendimiento|mejor|diferencia|compar|conviene|recomiend|" +
        @"juego|video|edici|program|estudi|trabajo|\buso\b|calidad|ventaja|sirve|vale|caracteristic|especific|resumen",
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

        var intent = ComparisonIntentClassifier.Classify(safeQuestion);
        var comparedModels = models
            .Select(model => new ComparedModelResponse(model.Id, model.Brand.Name, model.Name))
            .ToArray();
        if (aiClient.IsConfigured)
        {
            var aiAnswer = await aiClient.AnswerComparisonAsync(
                safeQuestion,
                safeNeeds,
                models,
                cancellationToken);
            if (aiAnswer is { Relevant: false })
            {
                return new AdvisorCompareResponse(OffTopicAnswer, true, comparedModels);
            }

            if (NormalizeOptional(aiAnswer?.Answer) is { } answer)
            {
                return new AdvisorCompareResponse(FormatKnownPrices(answer, models), true, comparedModels);
            }
        }

        return new AdvisorCompareResponse(
            AnswerByRules(models, safeQuestion, safeNeeds, intent),
            false,
            comparedModels);
    }

    private static string AnswerByRules(
        IReadOnlyList<LaptopModel> models,
        string question,
        string? needs,
        ComparisonIntent intent)
    {
        var normalizedQuestion = ComparisonIntentClassifier.Normalize(question);
        if (!IsAboutLaptops(normalizedQuestion, models))
        {
            return OffTopicAnswer;
        }

        if (models.Count == 1)
        {
            return intent switch
            {
                ComparisonIntent.UseFit => DescribeUseFit(models, needs),
                ComparisonIntent.Value => DescribeValue(models),
                _ => DescribeSingle(models[0])
            };
        }

        return intent switch
        {
            ComparisonIntent.Differences => DescribeDifferences(models),
            ComparisonIntent.Value => DescribeValue(models),
            ComparisonIntent.UseFit => DescribeUseFit(models, needs),
            ComparisonIntent.Best => AnswerSpecificAttribute(models, normalizedQuestion) ?? DescribeBest(models, needs),
            _ => AnswerSpecificAttribute(models, normalizedQuestion) ?? DescribeSummary(models, needs)
        };
    }

    private static bool IsAboutLaptops(string normalizedQuestion, IReadOnlyList<LaptopModel> models) =>
        LaptopKeyword.IsMatch(normalizedQuestion) ||
        models.Any(model =>
            ContainsName(normalizedQuestion, model.Name) || ContainsName(normalizedQuestion, model.Brand.Name));

    private static bool ContainsName(string normalizedQuestion, string? name)
    {
        var normalizedName = ComparisonIntentClassifier.Normalize(name ?? string.Empty).Trim();
        return normalizedName.Length >= 2 && normalizedQuestion.Contains(normalizedName, StringComparison.Ordinal);
    }

    private static string? AnswerSpecificAttribute(IReadOnlyList<LaptopModel> models, string normalizedQuestion)
    {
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

            var best = BestGpu(models);
            return $"El que tiene mejor GPU es {DisplayName(best)} con {GpuDetail(best)}.";
        }

        return null;
    }

    private static string DescribeSummary(IReadOnlyList<LaptopModel> models, string? needs)
    {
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

    private static string DescribeBest(IReadOnlyList<LaptopModel> models, string? needs)
    {
        var winner = needs is not null ? RankByRules(models, needs, null)[0] : BestValue(models);
        var reason = needs is not null
            ? $"es el que mejor se ajusta a lo que necesitas, con {MemoryText(winner)} y {GpuText(winner)}"
            : $"da más memoria y almacenamiento por su precio ({MemoryText(winner)} y {winner.StorageGb} GB " +
              $"por {FormatPrice(winner.Price)})";
        return $"Te recomiendo {DisplayName(winner)}: {reason}. {TradeOff(winner, models)}";
    }

    private static string TradeOff(LaptopModel winner, IReadOnlyList<LaptopModel> models)
    {
        var others = models.Where(model => model.Id != winner.Id).ToArray();
        var cheaper = others.Where(model => model.Price < winner.Price).OrderBy(model => model.Price).FirstOrDefault();
        if (cheaper is not null)
        {
            return $"Como contra, cuesta {FormatPrice(winner.Price - cheaper.Price)} más que {DisplayName(cheaper)}.";
        }

        var moreMemory = others.Where(model => (MemoryGb(model) ?? 0) > (MemoryGb(winner) ?? 0))
            .OrderByDescending(model => MemoryGb(model)).FirstOrDefault();
        if (moreMemory is not null)
        {
            return $"Como contra, {DisplayName(moreMemory)} tiene más memoria ({MemoryGb(moreMemory)} GB).";
        }

        var moreStorage = others.Where(model => model.StorageGb > winner.StorageGb)
            .OrderByDescending(model => model.StorageGb).FirstOrDefault();
        if (moreStorage is not null)
        {
            return $"Como contra, {DisplayName(moreStorage)} tiene más almacenamiento ({moreStorage.StorageGb} GB).";
        }

        var betterGpu = others.FirstOrDefault(model => BestGpu([winner, model]).Id == model.Id &&
            ((model.GpuVramGb ?? 0) > (winner.GpuVramGb ?? 0) || GpuLevelRank(model) > GpuLevelRank(winner)));
        if (betterGpu is not null)
        {
            return $"Como contra, {DisplayName(betterGpu)} tiene mejor GPU ({GpuDetail(betterGpu)}).";
        }

        return "Como contra, el catálogo no muestra otra ventaja clara frente a los demás.";
    }

    private static string DescribeDifferences(IReadOnlyList<LaptopModel> models)
    {
        var byPrice = models.OrderBy(model => model.Price).ThenBy(model => model.Id).ToArray();
        var sentences = new List<string>
        {
            $"Precio: {DisplayName(byPrice[0])} cuesta {FormatPrice(byPrice[0].Price)} y " +
            $"{DisplayName(byPrice[^1])} {FormatPrice(byPrice[^1].Price)}."
        };

        if (models.All(model => MemoryGb(model) is null))
        {
            sentences.Add("Memoria: el catálogo no la tiene registrada.");
        }
        else
        {
            sentences.Add("Memoria: " + string.Join(", ", models.Select(model =>
                $"{DisplayName(model)} {(MemoryGb(model) is { } memory ? $"{memory} GB" : "sin dato")}")) + ".");
        }

        sentences.Add("Almacenamiento y GPU: " + string.Join("; ", models.Select(model =>
            $"{DisplayName(model)} {model.StorageGb} GB con {GpuText(model)}")) + ".");
        return string.Join(" ", sentences);
    }

    private static string DescribeUseFit(IReadOnlyList<LaptopModel> models, string? needs)
    {
        if (needs is null)
        {
            var mostCapable = models
                .OrderByDescending(model => MemoryGb(model) ?? 0)
                .ThenByDescending(model => model.GpuVramGb ?? 0)
                .ThenByDescending(model => model.StorageGb)
                .ThenBy(model => model.Price)
                .ThenBy(model => model.Id)
                .First();
            return $"No me dijiste para qué la usarás; por especificaciones, {DisplayName(mostCapable)} es el más " +
                $"capaz con {SpecsText(mostCapable)}.";
        }

        var winner = RankByRules(models, needs, null)[0];
        return models.Count == 1
            ? $"Para el uso que describiste, {DisplayName(winner)} cuenta con {SpecsText(winner)}."
            : $"Para el uso que describiste encaja mejor {DisplayName(winner)}: tiene {SpecsText(winner)}.";
    }

    private static string DescribeValue(IReadOnlyList<LaptopModel> models)
    {
        var best = BestValue(models);
        var figures = $"{MemoryText(best)} y {best.StorageGb} GB de almacenamiento por {FormatPrice(best.Price)}, " +
            $"unos {FormatScore(ValueScore(best))} puntos por cada {FormatPrice(10_000m)}";
        if (models.Count == 1)
        {
            return $"{DisplayName(best)} ofrece {figures} (memoria en GB más almacenamiento en GB entre 100).";
        }

        var runnerUp = models.Where(model => model.Id != best.Id)
            .OrderByDescending(ValueScore).ThenBy(model => model.Id).First();
        return $"La mejor relación calidad-precio es {DisplayName(best)}: {figures}. " +
            $"Le sigue {DisplayName(runnerUp)} con {FormatScore(ValueScore(runnerUp))} puntos.";
    }

    private static LaptopModel BestValue(IReadOnlyList<LaptopModel> models) =>
        models.OrderByDescending(ValueScore).ThenBy(model => model.Price).ThenBy(model => model.Id).First();

    private static decimal ValueScore(LaptopModel model) =>
        ((MemoryGb(model) ?? 0) + (model.StorageGb / 100m)) / (Math.Max(model.Price, 1m) / 10_000m);

    private static string FormatScore(decimal score) => score.ToString("0.#", MexicanCulture);

    private static string MemoryText(LaptopModel model) =>
        MemoryGb(model) is { } memory ? $"{memory} GB de memoria" : "memoria sin dato";

    private static string GpuText(LaptopModel model) =>
        model.Gpu is null ? "GPU no especificada" : $"GPU {model.Gpu}";

    private static string SpecsText(LaptopModel model) =>
        $"procesador {model.ProcessorOrChip}, {MemoryText(model)}, {model.StorageGb} GB de almacenamiento y {GpuText(model)}";

    private static LaptopModel BestGpu(IReadOnlyList<LaptopModel> models) =>
        models
            .OrderByDescending(model => model.GpuVramGb ?? 0)
            .ThenByDescending(GpuLevelRank)
            .ThenBy(model => model.Price)
            .ThenBy(model => model.Id)
            .First();

    private static string GpuDetail(LaptopModel model)
    {
        var detail = model.Gpu
            ?? (model.GpuLevel is null ? "GPU sin nombre registrado" : $"GPU de nivel {model.GpuLevel}");
        if (model.GpuVramGb is { } vram)
        {
            detail += $" de {vram.ToString("0.##", CultureInfo.InvariantCulture)} GB";
        }

        return detail;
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

    internal static int? MemoryGb(LaptopModel model) =>
        model.RamGb is null && model.UnifiedMemoryGb is null
            ? null
            : Math.Max(model.RamGb ?? 0, model.UnifiedMemoryGb ?? 0);

    internal static int GpuLevelRank(LaptopModel model) => model.GpuLevel switch
    {
        "alto" => 3,
        "medio" => 2,
        "básico" => 1,
        _ => 0
    };

    /// <summary>
    /// Rewrites bare occurrences of the compared models' exact prices ("46899") as "$46,899". Only those values are
    /// touched, so specifications such as "1000 GB" or model codes are never altered.
    /// </summary>
    private static string FormatKnownPrices(string text, IReadOnlyList<LaptopModel> models)
    {
        foreach (var price in models.Select(model => model.Price).Distinct())
        {
            var raw = Math.Round(price, MidpointRounding.AwayFromZero)
                .ToString("0", System.Globalization.CultureInfo.InvariantCulture);
            text = System.Text.RegularExpressions.Regex.Replace(
                text,
                $@"(?<![\w$.,]){raw}(?:\.00)?(?!\w|[.,]\d)",
                FormatPrice(price));
        }

        return text;
    }

    private static string FormatPrice(decimal price) => price.ToString("C0", MexicanCulture);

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
        var normalizedNeeds = ComparisonIntentClassifier.Normalize(safeNeeds);
        var requestedBrands = (await repository.GetCatalogBrandNamesAsync(cancellationToken))
            .Where(brand => MentionsCatalogBrand(normalizedNeeds, brand))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        string? brandFallbackMessage = null;
        if (requestedBrands.Count > 0)
        {
            var brandMatches = eligible.Where(model => requestedBrands.Contains(model.Brand.Name)).ToArray();
            if (brandMatches.Length > 0)
            {
                eligible = brandMatches;
            }
            else
            {
                var brands = string.Join(", ", requestedBrands.OrderBy(brand => brand, StringComparer.OrdinalIgnoreCase));
                brandFallbackMessage = $"No hay modelos {brands} con stock que cumplan el presupuesto y los requisitos. Te muestro alternativas de otras marcas.";
            }
        }

        var safeSoftware = RemoveContactDetails(NormalizeOptional(request.Software) ?? string.Empty);
        var safeResolution = RemoveContactDetails(NormalizeOptional(request.Resolution) ?? string.Empty);
        IReadOnlyList<LaptopModel>? aiRanking = null;
        IReadOnlyList<long> aiOrder = [];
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
            aiOrder = rankedIds?.Distinct().Where(byId.ContainsKey).Take(6).ToArray() ?? [];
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
        var profile = UseFitSelector.Detect(safeNeeds, request.Software);
        if (eligible.Length > 3)
        {
            selected = UseFitSelector.Select(eligible, request.Budget, profile, aiOrder);
        }

        return new LaptopRecommendationResponse(
            "recomendado",
            brandFallbackMessage ?? (eligible.Length > 3
                ? profile == UseProfile.General
                    ? "Opciones cercanas a tu presupuesto, de mejor a menor ajuste."
                    : $"Opciones elegidas para {UseFitSelector.Describe(profile)}, cerca de tu presupuesto y de mejor a menor ajuste."
                : usedAi
                    ? "Opciones ordenadas por el asesor y verificadas con el catálogo actual."
                    : "Opciones ordenadas con reglas locales a partir del catálogo disponible."),
            usedAi,
            selected.Select(model => ToResponse(model, request)).ToArray());
    }

    private static bool MentionsCatalogBrand(string normalizedNeeds, string brand)
    {
        var name = ComparisonIntentClassifier.Normalize(brand).Trim();
        if (name.Length < 2) return false;

        var aliases = name == "apple" ? "apple|macbooks?|mac" : System.Text.RegularExpressions.Regex.Escape(name);
        return System.Text.RegularExpressions.Regex.IsMatch(normalizedNeeds, $@"(?<![\p{{L}}\p{{N}}])(?:{aliases})(?![\p{{L}}\p{{N}}])");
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

    internal static string RemoveContactDetails(string value)
    {
        var withoutEmail = EmailPattern.Replace(value, "[correo omitido]");
        return PhonePattern.Replace(withoutEmail, "[teléfono omitido]");
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
