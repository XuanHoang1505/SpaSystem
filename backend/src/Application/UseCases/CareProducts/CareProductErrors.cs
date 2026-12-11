using NhuNguyetSpa.Domain.Exceptions;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

/// <summary>Error codes and Vietnamese user-facing messages for UC-SPA-35 (docs/specs/care-products.md).</summary>
public static class CareProductErrors
{
    public const string NotFoundCode = "care_product_not_found";
    public const string ExistsCode = "care_product_exists";
    public const string InUseCode = "care_product_in_use";
    public const string InactiveCode = "care_product_inactive";

    public const string FileRequiredCode = "file_required";
    public const string ImportFileInvalidCode = "import_file_invalid";
    public const string ImportFileTooLargeCode = "import_file_too_large";
    public const string ImportTooManyRowsCode = "import_too_many_rows";
    public const string ImportEmptyCode = "import_empty";

    public static NotFoundException NotFound() =>
        new("Không tìm thấy sản phẩm chăm sóc.", NotFoundCode);

    public static ConflictException Exists() =>
        new("Tên sản phẩm chăm sóc đã tồn tại.", ExistsCode);

    public static ConflictException InUse() =>
        new("Sản phẩm đã được dùng trong lịch hẹn nên không thể xóa. Hãy chuyển sang ngừng dùng.", InUseCode);

    public static ConflictException Inactive(string productName) =>
        new($"Sản phẩm \"{productName}\" đã ngừng dùng, không thể thêm mới vào lịch hẹn.", InactiveCode);

    public static BusinessRuleException FileRequired() =>
        new("Vui lòng chọn file Excel (.xlsx) để nhập.", FileRequiredCode);

    public static BusinessRuleException ImportFileInvalid(string? detail = null) =>
        new(detail ?? "File nhập không hợp lệ. Vui lòng dùng file mẫu định dạng .xlsx.", ImportFileInvalidCode);

    public static BusinessRuleException ImportFileTooLarge(int maxMb) =>
        new($"Dung lượng file Excel vượt quá giới hạn {maxMb} MB.", ImportFileTooLargeCode);

    public static BusinessRuleException ImportTooManyRows(int maxRows) =>
        new($"Số dòng dữ liệu vượt quá giới hạn tối đa {maxRows} dòng mỗi lần nhập.", ImportTooManyRowsCode);

    public static BusinessRuleException ImportEmpty() =>
        new("File Excel không có dòng dữ liệu nào để nhập.", ImportEmptyCode);
}
