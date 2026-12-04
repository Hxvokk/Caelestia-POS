using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Api.Modules.Advisor.Services;

/// <summary>
/// Classifies an advisor question into the kind of answer it expects. Rules are evaluated in order
/// over the lowercase, accent-free question; the first match wins.
/// </summary>
public static class ComparisonIntentClassifier
{
    private const RegexOptions Options = RegexOptions.Compiled | RegexOptions.CultureInvariant;

    private static readonly (ComparisonIntent Intent, Regex Pattern)[] Rules =
    [
        (ComparisonIntent.Differences, new Regex(@"diferencia|compar|distingue|\bvs\b", Options)),
        (ComparisonIntent.Value, new Regex(@"calidad.?precio|relacion.*precio|vale la pena|vale lo que|conviene.*precio", Options)),
        (ComparisonIntent.Best, new Regex(@"\bmejor\b|conviene|recomiend|elegir|cual (me )?(llevo|compro)", Options)),
        (ComparisonIntent.UseFit, new Regex(@"rinde|sirve|para mi uso|mi uso|trabajo|estudi|program|edici|render|juego", Options))
    ];

    public static ComparisonIntent Classify(string question)
    {
        var normalized = Normalize(question);
        foreach (var (intent, pattern) in Rules)
        {
            if (pattern.IsMatch(normalized))
            {
                return intent;
            }
        }

        return ComparisonIntent.Other;
    }

    /// <summary>Lowercases the text and removes accents so keyword rules match any spelling.</summary>
    public static string Normalize(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var character in value.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
            {
                builder.Append(character);
            }
        }

        return builder.ToString().Normalize(NormalizationForm.FormC).ToLowerInvariant();
    }
}
