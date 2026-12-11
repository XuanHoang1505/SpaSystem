using FluentAssertions;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using NhuNguyetSpa.Application.UseCases.CareProducts;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Domain.Exceptions;
using NSubstitute;
using Xunit;

namespace NhuNguyetSpa.Application.Tests.CareProducts;

public sealed class CareProductImportServiceTests
{
    private readonly ICareProductRepository _products = Substitute.For<ICareProductRepository>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly ICareProductExcelCodec _codec = Substitute.For<ICareProductExcelCodec>();
    private readonly CareProductsOptions _options = new();

    private CareProductImportService CreateService() =>
        new(_products, _unitOfWork, _codec, Options.Create(_options));

    private static CareProductImportFileRequest FileReq(string name = "products.xlsx", long length = 1024) =>
        new(name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", length, () => new MemoryStream([1, 2, 3]));

    [Fact]
    public async Task ImportAsync_PartialImport_CreatesValidRowsAndReportsErrors()
    {
        _products.GetAllNamesAsync(Arg.Any<CancellationToken>()).Returns(["Sữa rửa mặt A"]);
        _codec.ReadRows(Arg.Any<Stream>()).Returns(
        [
            new(2, "Tinh chất B5", "LRP", "serum", "Phục hồi", "Đang dùng"),
            new(3, "Mặt nạ trà xanh", "Innisfree", "Mặt nạ", null, "Ngừng dùng"),
            new(4, "Sua rua mat a", "Brand", "cleanser", null, null), // duplicate of DB ignoring accents/case
            new(5, "TINH CHAT B5", "Other", "serum", null, null), // duplicate of row 2 in same file
            new(6, "", "Brand", "serum", null, null), // missing name
            new(7, "Sản phẩm lỗi loại", "Brand", "khong_ton_tai", null, null), // bad category
        ]);

        var added = new List<CareProduct>();
        _products.AddAsync(Arg.Do<CareProduct>(added.Add), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);

        var result = await CreateService().ImportAsync(FileReq(), CancellationToken.None);

        result.Data.Should().NotBeNull();
        result.Data!.TotalRows.Should().Be(6);
        result.Data.CreatedCount.Should().Be(2);
        result.Data.FailedCount.Should().Be(4);
        result.Data.Errors.Select(e => (e.RowNumber, e.Code)).Should().BeEquivalentTo(new[]
        {
            (4, CareProductErrors.ExistsCode),
            (5, CareProductErrors.ExistsCode),
            (6, "validation_error"),
            (7, "validation_error"),
        });

        added.Should().HaveCount(2);
        added[0].Category.Should().Be(CareProductCategory.Serum);
        added[0].IsActive.Should().BeTrue();
        added[1].Category.Should().Be(CareProductCategory.Mask);
        added[1].IsActive.Should().BeFalse();
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ImportAsync_WrongExtension_ThrowsImportFileInvalid()
    {
        var act = () => CreateService().ImportAsync(FileReq("products.csv"), CancellationToken.None);
        (await act.Should().ThrowAsync<BusinessRuleException>()).Which.Code.Should().Be(CareProductErrors.ImportFileInvalidCode);
    }

    [Fact]
    public async Task ImportAsync_TooLarge_ThrowsImportFileTooLarge()
    {
        var act = () => CreateService().ImportAsync(FileReq("products.xlsx", 6L * 1024 * 1024), CancellationToken.None);
        (await act.Should().ThrowAsync<BusinessRuleException>()).Which.Code.Should().Be(CareProductErrors.ImportFileTooLargeCode);
    }

    [Fact]
    public async Task ImportAsync_EmptyRows_ThrowsImportEmpty()
    {
        _codec.ReadRows(Arg.Any<Stream>()).Returns([]);
        var act = () => CreateService().ImportAsync(FileReq(), CancellationToken.None);
        (await act.Should().ThrowAsync<BusinessRuleException>()).Which.Code.Should().Be(CareProductErrors.ImportEmptyCode);
    }

    [Fact]
    public async Task ImportAsync_ExceedsMaxRows_ThrowsImportTooManyRows()
    {
        _options.MaxImportRows = 2;
        _codec.ReadRows(Arg.Any<Stream>()).Returns(
        [
            new(2, "SP 1", null, "serum", null, null),
            new(3, "SP 2", null, "serum", null, null),
            new(4, "SP 3", null, "serum", null, null),
        ]);

        var act = () => CreateService().ImportAsync(FileReq(), CancellationToken.None);
        (await act.Should().ThrowAsync<BusinessRuleException>()).Which.Code.Should().Be(CareProductErrors.ImportTooManyRowsCode);
    }
}
