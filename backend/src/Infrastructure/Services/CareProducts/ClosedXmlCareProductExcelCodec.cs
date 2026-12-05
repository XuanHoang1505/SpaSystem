using ClosedXML.Excel;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using NhuNguyetSpa.Application.UseCases.CareProducts;

namespace NhuNguyetSpa.Infrastructure.Services.CareProducts;

/// <summary>
/// ClosedXML implementation of <see cref="ICareProductExcelCodec"/> (BR-CPR-08):
/// generates <c>care-products-template.xlsx</c> (sheets <c>SanPham</c> + <c>HuongDan</c>) and parses uploaded <c>.xlsx</c> files.
/// </summary>
public sealed class ClosedXmlCareProductExcelCodec : ICareProductExcelCodec
{
    private const string DataSheetName = "SanPham";
    private const string GuideSheetName = "HuongDan";

    private static readonly string[] NameHeaderAliases = ["ten san pham", "ten san pham *", "name", "ten"];
    private static readonly string[] BrandHeaderAliases = ["thuong hieu", "brand"];
    private static readonly string[] CategoryHeaderAliases = ["loai", "loai *", "loai san pham", "loai san pham *", "category"];
    private static readonly string[] DescriptionHeaderAliases = ["mo ta", "description"];
    private static readonly string[] StatusHeaderAliases = ["trang thai", "status"];

    public byte[] BuildTemplate()
    {
        using var workbook = new XLWorkbook();

        var dataSheet = workbook.AddWorksheet(DataSheetName);
        WriteHeader(dataSheet, "Tên sản phẩm *", "Thương hiệu", "Loại *", "Mô tả", "Trạng thái");

        // 2 example rows to guide the spa owner.
        dataSheet.Cell(2, 1).Value = "Sữa rửa mặt dịu nhẹ Effaclar";
        dataSheet.Cell(2, 2).Value = "La Roche-Posay";
        dataSheet.Cell(2, 3).Value = "Làm sạch";
        dataSheet.Cell(2, 4).Value = "Làm sạch dịu nhẹ, phù hợp da dầu mụn.";
        dataSheet.Cell(2, 5).Value = "Đang dùng";

        dataSheet.Cell(3, 1).Value = "Tinh chất phục hồi Hyalu B5";
        dataSheet.Cell(3, 2).Value = "La Roche-Posay";
        dataSheet.Cell(3, 3).Value = "serum";
        dataSheet.Cell(3, 4).Value = "Cấp ẩm và hỗ trợ phục hồi hàng rào da.";
        dataSheet.Cell(3, 5).Value = "Đang dùng";

        var guideSheet = workbook.AddWorksheet(GuideSheetName);
        WriteHeader(guideSheet, "Mã loại (category)", "Nhãn tiếng Việt", "Ghi chú");
        for (var i = 0; i < CareProductCategoryText.All.Count; i++)
        {
            var info = CareProductCategoryText.All[i];
            var r = i + 2;
            guideSheet.Cell(r, 1).Value = info.Code;
            guideSheet.Cell(r, 2).Value = info.VietnameseLabel;
            guideSheet.Cell(r, 3).Value = "Có thể nhập mã loại hoặc nhãn tiếng Việt ở cột Loại";
        }

        var statusStart = CareProductCategoryText.All.Count + 4;
        guideSheet.Cell(statusStart, 1).Value = "Trạng thái hợp lệ";
        guideSheet.Cell(statusStart, 1).Style.Font.Bold = true;
        guideSheet.Cell(statusStart + 1, 1).Value = "Đang dùng";
        guideSheet.Cell(statusStart + 1, 2).Value = "active (mặc định nếu để trống)";
        guideSheet.Cell(statusStart + 2, 1).Value = "Ngừng dùng";
        guideSheet.Cell(statusStart + 2, 2).Value = "inactive";

        // Add dropdown validations on data sheet rows 2..501 referencing the guide sheet.
        var categoryRange = guideSheet.Range(2, 2, CareProductCategoryText.All.Count + 1, 2);
        var categoryValidation = dataSheet.Range(2, 3, 501, 3).CreateDataValidation();
        categoryValidation.List(categoryRange, true);
        categoryValidation.ErrorStyle = XLErrorStyle.Warning;

        var statusRange = guideSheet.Range(statusStart + 1, 1, statusStart + 2, 1);
        var statusValidation = dataSheet.Range(2, 5, 501, 5).CreateDataValidation();
        statusValidation.List(statusRange, true);
        statusValidation.ErrorStyle = XLErrorStyle.Warning;

        dataSheet.Columns(1, 5).AdjustToContents();
        dataSheet.Column(1).Width = Math.Max(dataSheet.Column(1).Width, 32);
        dataSheet.Column(4).Width = Math.Max(dataSheet.Column(4).Width, 42);
        guideSheet.Columns(1, 3).AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public IReadOnlyList<CareProductImportRow> ReadRows(Stream stream)
    {
        ArgumentNullException.ThrowIfNull(stream);

        XLWorkbook workbook;
        try
        {
            workbook = new XLWorkbook(stream);
        }
        catch (Exception)
        {
            throw CareProductErrors.ImportFileInvalid("Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx hợp lệ.");
        }

        using (workbook)
        {
            if (workbook.Worksheets.Count == 0)
                throw CareProductErrors.ImportFileInvalid("File Excel không có trang tính nào.");

            var sheet = workbook.Worksheets.FirstOrDefault(
                            w => string.Equals(CareProductCategoryText.NormalizeKey(w.Name), "sanpham", StringComparison.Ordinal))
                        ?? workbook.Worksheet(1);

            var lastRow = sheet.LastRowUsed()?.RowNumber() ?? 0;
            var lastCol = sheet.LastColumnUsed()?.ColumnNumber() ?? 0;
            if (lastRow < 1 || lastCol < 2)
                throw CareProductErrors.ImportFileInvalid("Thiếu dòng tiêu đề hợp lệ (cần tối thiểu cột Tên sản phẩm và Loại).");

            var headers = new Dictionary<int, string>();
            for (var c = 1; c <= lastCol; c++)
            {
                var raw = sheet.Cell(1, c).GetFormattedString();
                if (!string.IsNullOrWhiteSpace(raw))
                    headers[c] = CareProductCategoryText.NormalizeKey(raw);
            }

            var nameCol = FindColumn(headers, NameHeaderAliases);
            var categoryCol = FindColumn(headers, CategoryHeaderAliases);
            if (nameCol is null || categoryCol is null)
            {
                throw CareProductErrors.ImportFileInvalid(
                    "File Excel thiếu cột bắt buộc \"Tên sản phẩm\" hoặc \"Loại\". Vui lòng tải và dùng file mẫu.");
            }

            var brandCol = FindColumn(headers, BrandHeaderAliases);
            var descCol = FindColumn(headers, DescriptionHeaderAliases);
            var statusCol = FindColumn(headers, StatusHeaderAliases);

            var rows = new List<CareProductImportRow>();
            for (var r = 2; r <= lastRow; r++)
            {
                var name = ReadCell(sheet, r, nameCol.Value);
                var brand = brandCol.HasValue ? ReadCell(sheet, r, brandCol.Value) : null;
                var category = ReadCell(sheet, r, categoryCol.Value);
                var description = descCol.HasValue ? ReadCell(sheet, r, descCol.Value) : null;
                var status = statusCol.HasValue ? ReadCell(sheet, r, statusCol.Value) : null;

                if (string.IsNullOrWhiteSpace(name) &&
                    string.IsNullOrWhiteSpace(brand) &&
                    string.IsNullOrWhiteSpace(category) &&
                    string.IsNullOrWhiteSpace(description) &&
                    string.IsNullOrWhiteSpace(status))
                {
                    continue;
                }

                rows.Add(new CareProductImportRow(r, name, brand, category, description, status));
            }

            return rows;
        }
    }

    private static void WriteHeader(IXLWorksheet sheet, params string[] titles)
    {
        for (var i = 0; i < titles.Length; i++)
            sheet.Cell(1, i + 1).Value = titles[i];
        var headerRow = sheet.Row(1);
        headerRow.Style.Font.Bold = true;
        headerRow.Style.Fill.BackgroundColor = XLColor.FromHtml("#E8F3EC");
    }

    private static int? FindColumn(Dictionary<int, string> headers, string[] aliases)
    {
        foreach (var (col, normalized) in headers)
        {
            if (aliases.Contains(normalized, StringComparer.Ordinal))
                return col;
        }
        return null;
    }

    private static string? ReadCell(IXLWorksheet sheet, int row, int col)
    {
        var value = sheet.Cell(row, col).GetFormattedString();
        return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
