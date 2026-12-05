namespace NhuNguyetSpa.Application.Common.Options;

/// <summary>Configurable limits and policies for care products (docs/specs/care-products.md, Q-95, Q-98).</summary>
public sealed class CareProductsOptions
{
    public const string SectionName = "CareProducts";

    /// <summary>Maximum number of care products that can be recorded on a single appointment (BR-CPR-06).</summary>
    public int MaxPerAppointment { get; set; } = 15;

    /// <summary>When true, staff must record at least one product before completing an appointment (Q-95).</summary>
    public bool RequireToComplete { get; set; }

    /// <summary>Maximum number of non-empty data rows accepted in one Excel import file (BR-CPR-08, Q-98).</summary>
    public int MaxImportRows { get; set; } = 500;

    /// <summary>Maximum Excel file size in megabytes (BR-CPR-08).</summary>
    public int MaxImportFileSizeMb { get; set; } = 5;

    public long MaxImportBytes => (long)MaxImportFileSizeMb * 1024 * 1024;

    public static bool IsValid(CareProductsOptions options) =>
        options.MaxPerAppointment is >= 1 and <= 100 &&
        options.MaxImportRows is >= 1 and <= 5000 &&
        options.MaxImportFileSizeMb is >= 1 and <= 20;
}
