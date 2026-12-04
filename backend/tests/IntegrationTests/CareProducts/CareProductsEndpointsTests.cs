using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using ClosedXML.Excel;
using FluentAssertions;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.IntegrationTests.Catalog;
using NhuNguyetSpa.IntegrationTests.Infrastructure;
using Xunit;
using static NhuNguyetSpa.IntegrationTests.Care.CareApi;

namespace NhuNguyetSpa.IntegrationTests.CareProducts;

/// <summary>UC-SPA-35 care products catalog, image upload/delete and Excel import (CPR-T01..T08).</summary>
[Collection(PostgresCollection.Name)]
public sealed class CareProductsEndpointsTests : IAsyncLifetime
{
    private static readonly byte[] ValidJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01];

    private readonly PostgresFixture _postgres;
    private AuthApiFactory _factory = null!;
    private CatalogApi _api = null!;
    private string _owner = null!;
    private string _staff = null!;
    private string _customer = null!;

    public CareProductsEndpointsTests(PostgresFixture postgres) => _postgres = postgres;

    public async Task InitializeAsync()
    {
        _factory = new AuthApiFactory(_postgres.ConnectionString);
        _api = new CatalogApi(_factory, _postgres);
        _owner = await _api.LoginAsync(UserRole.Owner);
        _staff = await _api.LoginAsync(UserRole.Staff);
        _customer = await _api.LoginAsync(UserRole.Customer);
    }

    public async Task DisposeAsync()
    {
        _api.Client.Dispose();
        await _factory.DisposeAsync();
    }

    private static MultipartFormDataContent ExcelForm(byte[] bytes, string fileName = "products.xlsx")
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        form.Add(content, "file", fileName);
        return form;
    }

    [Fact]
    public async Task CprT01_OwnerCreatesProduct_DuplicateIgnoringCaseAndAccentsConflicts()
    {
        var tag = CatalogApi.NewTag();
        var (res, body) = await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"Sữa rửa mặt {tag}",
            brand = "La Roche-Posay",
            category = "cleanser",
            description = "Dịu nhẹ",
        }, _owner);

        res.StatusCode.Should().Be(HttpStatusCode.Created);
        var data = CatalogApi.Data(body);
        var id = data.GetProperty("id").GetGuid();
        res.Headers.Location!.ToString().Should().EndWith($"/api/v1/care-products/{id}");
        data.GetProperty("isActive").GetBoolean().Should().BeTrue();
        data.GetProperty("usageCount").GetInt32().Should().Be(0);

        ShouldFail(
            await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
            {
                name = $"  SUA RUA MAT {tag.ToUpperInvariant()}  ",
                category = "cleanser",
            }, _owner),
            HttpStatusCode.Conflict,
            "care_product_exists");
    }

    [Fact]
    public async Task CprT02_InvalidPayloadReturnsValidationError()
    {
        ShouldFail(
            await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
            {
                name = "   ",
                category = "cleanser",
            }, _owner),
            HttpStatusCode.BadRequest,
            "validation_error");

        ShouldFail(
            await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
            {
                name = "SP hợp lệ",
                category = "unknown_cat",
            }, _owner),
            HttpStatusCode.BadRequest,
            "validation_error");
    }

    [Fact]
    public async Task CprT03_And_CprT05_ImageUploadDeleteAndUnusedProductDelete()
    {
        var tag = CatalogApi.NewTag();
        var (_, created) = await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"Serum ảnh {tag}",
            brand = "Brand",
            category = "serum",
        }, _owner);
        var id = CatalogApi.Data(created).GetProperty("id").GetGuid();

        // Invalid type -> 400 file_type_not_allowed
        ShouldFail(
            await _api.SendAsync(HttpMethod.Post, $"/api/v1/care-products/{id}/image",
                CatalogApi.ImageForm([1, 2, 3, 4], "bad.txt", "text/plain"), _owner),
            HttpStatusCode.BadRequest,
            "file_type_not_allowed");

        // Valid JPEG -> 200 imageUrl
        var (upRes, upBody) = await _api.SendAsync(
            HttpMethod.Post, $"/api/v1/care-products/{id}/image", CatalogApi.ImageForm(ValidJpeg), _owner);
        upRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var imageUrl = CatalogApi.Data(upBody).GetProperty("imageUrl").GetString();
        imageUrl.Should().NotBeNullOrWhiteSpace();
        imageUrl.Should().Contain($"care-products/{id}");

        // Delete image twice (idempotent)
        var (delImg1, _) = await _api.SendAsync(HttpMethod.Delete, $"/api/v1/care-products/{id}/image", null, _owner);
        delImg1.StatusCode.Should().Be(HttpStatusCode.NoContent);
        var (delImg2, _) = await _api.SendAsync(HttpMethod.Delete, $"/api/v1/care-products/{id}/image", null, _owner);
        delImg2.StatusCode.Should().Be(HttpStatusCode.NoContent);

        // Re-upload then delete unused product -> 204
        var (upRes2, _) = await _api.SendAsync(
            HttpMethod.Post, $"/api/v1/care-products/{id}/image", CatalogApi.ImageForm(ValidJpeg), _owner);
        upRes2.StatusCode.Should().Be(HttpStatusCode.OK);

        var (delProd, _) = await _api.SendAsync(HttpMethod.Delete, $"/api/v1/care-products/{id}", null, _owner);
        delProd.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task CprT04_StaffReceivesActiveOnly_CustomerGets403()
    {
        var tag = CatalogApi.NewTag();
        var (_, activeBody) = await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"Active {tag}",
            category = "toner",
        }, _owner);
        var (_, inactiveBody) = await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"Inactive {tag}",
            category = "toner",
        }, _owner);
        var inactiveId = CatalogApi.Data(inactiveBody).GetProperty("id").GetGuid();
        await _api.SendJsonAsync(HttpMethod.Put, $"/api/v1/care-products/{inactiveId}", new
        {
            name = $"Inactive {tag}",
            category = "toner",
            isActive = false,
        }, _owner);

        // Staff asking status=inactive still only gets active items
        var (staffRes, staffBody) = await _api.GetAsync($"/api/v1/care-products?search={tag}&status=inactive", _staff);
        staffRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var staffItems = CatalogApi.Data(staffBody).GetProperty("items").EnumerateArray().ToList();
        staffItems.Should().ContainSingle();
        staffItems[0].GetProperty("id").GetGuid().Should().Be(CatalogApi.Data(activeBody).GetProperty("id").GetGuid());

        // Customer gets 403
        var (custRes, _) = await _api.GetAsync("/api/v1/care-products", _customer);
        custRes.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task CprT06_CprT07_CprT08_TemplateAndExcelBatchImport()
    {
        // CPR-T06: Owner downloads template, staff gets 403
        using var tplReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/care-products/import-template");
        tplReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _owner);
        var tplRes = await _api.Client.SendAsync(tplReq);
        tplRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var tplBytes = await tplRes.Content.ReadAsByteArrayAsync();
        using (var wb = new XLWorkbook(new MemoryStream(tplBytes)))
        {
            wb.Worksheets.Select(w => w.Name).Should().Contain(["SanPham", "HuongDan"]);
        }

        var (staffTplRes, _) = await _api.GetAsync("/api/v1/care-products/import-template", _staff);
        staffTplRes.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // CPR-T07: Mixed workbook (valid enum, valid Vietnamese label, duplicate in DB, duplicate in file, invalid category)
        var tag = CatalogApi.NewTag();
        await _api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"Đã có {tag}",
            category = "serum",
        }, _owner);

        byte[] mixedBytes;
        using (var wb = new XLWorkbook())
        {
            var ws = wb.AddWorksheet("SanPham");
            ws.Cell(1, 1).Value = "Tên sản phẩm *";
            ws.Cell(1, 2).Value = "Thương hiệu";
            ws.Cell(1, 3).Value = "Loại *";
            ws.Cell(1, 4).Value = "Mô tả";
            ws.Cell(1, 5).Value = "Trạng thái";

            ws.Cell(2, 1).Value = $"Nhập mới 1 {tag}";
            ws.Cell(2, 2).Value = "LRP";
            ws.Cell(2, 3).Value = "serum";
            ws.Cell(2, 5).Value = "Đang dùng";

            ws.Cell(3, 1).Value = $"Nhập mới 2 {tag}";
            ws.Cell(3, 2).Value = "Innisfree";
            ws.Cell(3, 3).Value = "Mặt nạ";
            ws.Cell(3, 5).Value = "Ngừng dùng";

            ws.Cell(4, 1).Value = $"DA CO {tag}";
            ws.Cell(4, 3).Value = "serum";

            ws.Cell(5, 1).Value = $"nhap moi 1 {tag}";
            ws.Cell(5, 3).Value = "serum";

            ws.Cell(6, 1).Value = $"Lỗi loại {tag}";
            ws.Cell(6, 3).Value = "invalid_type";

            using var ms = new MemoryStream();
            wb.SaveAs(ms);
            mixedBytes = ms.ToArray();
        }

        var (impRes, impBody) = await _api.SendAsync(HttpMethod.Post, "/api/v1/care-products/import", ExcelForm(mixedBytes), _owner);
        impRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var impData = CatalogApi.Data(impBody);
        impData.GetProperty("totalRows").GetInt32().Should().Be(5);
        impData.GetProperty("createdCount").GetInt32().Should().Be(2);
        impData.GetProperty("failedCount").GetInt32().Should().Be(3);
        impData.GetProperty("errors").GetArrayLength().Should().Be(3);

        // CPR-T08: Invalid file format & empty workbook
        ShouldFail(
            await _api.SendAsync(HttpMethod.Post, "/api/v1/care-products/import", ExcelForm([1, 2, 3], "bad.csv"), _owner),
            HttpStatusCode.BadRequest,
            "import_file_invalid");

        byte[] emptyBytes;
        using (var wb = new XLWorkbook())
        {
            var ws = wb.AddWorksheet("SanPham");
            ws.Cell(1, 1).Value = "Tên sản phẩm";
            ws.Cell(1, 2).Value = "Loại";
            using var ms = new MemoryStream();
            wb.SaveAs(ms);
            emptyBytes = ms.ToArray();
        }

        ShouldFail(
            await _api.SendAsync(HttpMethod.Post, "/api/v1/care-products/import", ExcelForm(emptyBytes), _owner),
            HttpStatusCode.BadRequest,
            "import_empty");
    }
}
