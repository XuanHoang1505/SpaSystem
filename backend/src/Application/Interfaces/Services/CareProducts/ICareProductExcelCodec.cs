using NhuNguyetSpa.Application.DTOs.CareProducts;

namespace NhuNguyetSpa.Application.Interfaces.Services.CareProducts;

/// <summary>Port for generating the care-product import template and reading uploaded <c>.xlsx</c> workbooks (BR-CPR-08).</summary>
public interface ICareProductExcelCodec
{
    byte[] BuildTemplate();
    IReadOnlyList<CareProductImportRow> ReadRows(Stream stream);
}
