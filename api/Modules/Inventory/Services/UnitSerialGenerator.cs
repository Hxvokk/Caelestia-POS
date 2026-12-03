using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Api.Modules.Inventory.Services;

/// <summary>
/// Builds unit serial numbers as BRAND3-SKU-NNN (for example DEL-DA15265-001).
/// BRAND3 is the first three letters or digits of the brand without accents; the SKU part is the
/// uppercased alphanumeric SKU, or M&lt;modelId&gt; when the model has no SKU.
/// </summary>
public static class UnitSerialGenerator
{
    private const string FallbackBrand = "MOD";

    public static string Prefix(string brandName, string? sku, long modelId)
    {
        var brand = Alphanumeric(brandName);
        var brandCode = brand.Length == 0 ? FallbackBrand : brand[..Math.Min(3, brand.Length)];
        var skuCode = Alphanumeric(sku ?? string.Empty);
        return $"{brandCode}-{(skuCode.Length == 0 ? $"M{modelId}" : skuCode)}";
    }

    /// <summary>Continues after the highest sequence used with the prefix and skips any serial already taken.</summary>
    public static IReadOnlyList<string> Next(string prefix, ISet<string> used, int count)
    {
        var pattern = new Regex($"^{Regex.Escape(prefix)}-(\\d+)$", RegexOptions.CultureInvariant);
        long highest = 0;
        foreach (var serial in used)
        {
            var match = pattern.Match(serial);
            if (match.Success && long.TryParse(match.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var sequence))
            {
                highest = Math.Max(highest, sequence);
            }
        }

        var result = new List<string>(count);
        var next = highest;
        while (result.Count < count)
        {
            next++;
            var serial = $"{prefix}-{next.ToString("D3", CultureInfo.InvariantCulture)}";
            if (!used.Contains(serial))
            {
                result.Add(serial);
            }
        }

        return result;
    }

    private static string Alphanumeric(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var character in value.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            var upper = char.ToUpperInvariant(character);
            if (upper is >= 'A' and <= 'Z' or >= '0' and <= '9')
            {
                builder.Append(upper);
            }
        }

        return builder.ToString();
    }
}
