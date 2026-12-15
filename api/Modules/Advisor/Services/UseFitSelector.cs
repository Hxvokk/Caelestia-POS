using System.Text.RegularExpressions;
using Api.Modules.Inventory.Models;

namespace Api.Modules.Advisor.Services;

internal enum UseProfile
{
    General,
    Office,
    Programming,
    Gaming,
    Design
}

/// <summary>
/// Chooses the models that best fit what the customer will use the laptop for, staying close to the budget:
/// only models from 60% of the budget up are offered (the three closest to it when fewer qualify).
/// </summary>
internal static class UseFitSelector
{
    private const decimal BudgetFloorRatio = 0.6m;
    private const int Picks = 3;
    private const double MaxAiBoost = 0.2;

    internal static UseProfile Detect(string needs, string? software)
    {
        var text = ComparisonIntentClassifier.Normalize($"{needs} {software}");
        if (ContainsAny(text, "videojuego", "juego", "gaming", "gamer", "jugar", "fortnite", "valorant", "esport"))
        {
            return UseProfile.Gaming;
        }

        if (ContainsAny(text, "diseno", "grafic", "photoshop", "illustrator", "edicion", "editar", "render", "blender", "video", "autocad", "3d", "arquitect", "animacion"))
        {
            return UseProfile.Design;
        }

        if (ContainsAny(text, "program", "desarroll", "codigo", "developer", "docker", "ingenier", "software", "backend", "frontend"))
        {
            return UseProfile.Programming;
        }

        if (ContainsAny(text, "oficina", "ofimatic", "escuela", "estudi", "clase", "tarea", "word", "excel", "navegar", "trabajo", "negocio"))
        {
            return UseProfile.Office;
        }

        return UseProfile.General;
    }

    internal static string Describe(UseProfile profile) => profile switch
    {
        UseProfile.Gaming => "videojuegos",
        UseProfile.Design => "diseño",
        UseProfile.Programming => "programación",
        UseProfile.Office => "oficina",
        _ => "tu consulta"
    };

    internal static IReadOnlyList<LaptopModel> Select(
        IReadOnlyList<LaptopModel> eligible,
        decimal budget,
        UseProfile profile,
        IReadOnlyList<long> aiOrder)
    {
        var byPriceDescending = eligible.OrderByDescending(model => model.Price).ThenBy(model => model.Id).ToArray();
        var band = byPriceDescending.Where(model => model.Price >= budget * BudgetFloorRatio).ToArray();
        var pool = band.Length >= Picks ? band : byPriceDescending.Take(Picks).ToArray();
        var lowest = pool.Min(model => model.Price);
        var highest = pool.Max(model => model.Price);
        var weights = WeightsFor(profile);
        var boosts = new Dictionary<long, double>();
        for (var index = 0; index < aiOrder.Count; index++)
        {
            boosts.TryAdd(aiOrder[index], MaxAiBoost * (aiOrder.Count - index) / aiOrder.Count);
        }

        var scored = pool.Select(model =>
        {
            var priceFit = highest == lowest ? 1.0 : (double)((highest - model.Price) / (highest - lowest));
            var score =
                weights.Memory * Math.Min((RecommendationService.MemoryGb(model) ?? 0) / weights.MemoryTarget, 1.0) +
                weights.Storage * Math.Min(model.StorageGb / weights.StorageTarget, 1.0) +
                weights.Gpu * GpuScore(model) +
                weights.Cpu * CpuTier(model.ProcessorOrChip) / 4.0 +
                weights.Price * priceFit +
                (boosts.TryGetValue(model.Id, out var boost) ? boost : 0);
            return (Model: model, Score: score);
        });

        var ordered = scored.OrderByDescending(item => item.Score);
        var tieBreak = profile == UseProfile.Office
            ? ordered.ThenBy(item => item.Model.Price)
            : ordered.ThenByDescending(item => item.Model.Price);
        return tieBreak.ThenBy(item => item.Model.Id).Take(Picks).Select(item => item.Model).ToArray();
    }

    private static bool ContainsAny(string text, params string[] terms) =>
        terms.Any(term => text.Contains(term, StringComparison.Ordinal));

    private static double GpuScore(LaptopModel model) =>
        RecommendationService.GpuLevelRank(model) / 3.0 * 0.6 +
        Math.Min((double)(model.GpuVramGb ?? 0) / 12.0, 1.0) * 0.4;

    /// <summary>Rough 1-4 class of a processor from its name (Core i3..i9, Ultra, Ryzen, Apple M).</summary>
    private static int CpuTier(string processor)
    {
        var text = processor.ToLowerInvariant();
        if (Regex.IsMatch(text, @"\bi9\b|ultra 9|ryzen 9|core 9\b|threadripper|\bm[1-4] (pro|max|ultra)"))
        {
            return 4;
        }

        if (Regex.IsMatch(text, @"\bi7\b|ultra 7|ryzen 7|core 7\b|\bm[3-4]\b"))
        {
            return 3;
        }

        return Regex.IsMatch(text, @"\bi5\b|ultra 5|ryzen 5|core 5\b|\bm[1-2]\b") ? 2 : 1;
    }

    private static (double Memory, double Storage, double Gpu, double Cpu, double Price, double MemoryTarget, double StorageTarget)
        WeightsFor(UseProfile profile) => profile switch
        {
            UseProfile.Office => (0.25, 0.10, 0.00, 0.20, 0.45, 16, 512),
            UseProfile.Programming => (0.30, 0.15, 0.05, 0.35, 0.15, 32, 1024),
            UseProfile.Gaming => (0.15, 0.05, 0.55, 0.20, 0.05, 16, 1024),
            UseProfile.Design => (0.25, 0.15, 0.30, 0.20, 0.10, 32, 1024),
            _ => (0.25, 0.15, 0.20, 0.20, 0.20, 16, 512)
        };
}
