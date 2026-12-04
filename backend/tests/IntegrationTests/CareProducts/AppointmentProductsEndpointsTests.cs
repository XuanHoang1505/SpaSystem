using System.Net;
using System.Text.Json;
using FluentAssertions;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.IntegrationTests.Care;
using NhuNguyetSpa.IntegrationTests.Catalog;
using NhuNguyetSpa.IntegrationTests.Infrastructure;
using Xunit;
using static NhuNguyetSpa.IntegrationTests.Care.CareApi;

namespace NhuNguyetSpa.IntegrationTests.CareProducts;

/// <summary>UC-SPA-36 appointment care products, snapshots, concurrency and internal-only visibility (CPR-T03, CPR-T09..T15).</summary>
[Collection(PostgresCollection.Name)]
public sealed class AppointmentProductsEndpointsTests : IAsyncLifetime
{
    private readonly PostgresFixture _postgres;
    private AuthApiFactory _factory = null!;
    private CareApi _care = null!;
    private string _owner = null!;
    private string _staff = null!;
    private Guid _staffId;
    private string _otherStaff = null!;
    private string _customer = null!;

    public AppointmentProductsEndpointsTests(PostgresFixture postgres) => _postgres = postgres;

    public async Task InitializeAsync()
    {
        _factory = new AuthApiFactory(_postgres.ConnectionString);
        _care = new CareApi(_factory, _postgres);
        _owner = await _care.Api.LoginAsync(UserRole.Owner);
        (_staff, _staffId) = await _care.Booking.LoginStaffAsync();
        (_otherStaff, _) = await _care.Booking.LoginStaffAsync();
        _customer = await _care.Api.LoginAsync(UserRole.Customer);
    }

    public async Task DisposeAsync()
    {
        _care.Api.Client.Dispose();
        await _factory.DisposeAsync();
    }

    private async Task<Guid> CreateProductAsync(string name, string? brand = "Brand", string category = "serum")
    {
        var (res, body) = await _care.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name, brand, category,
        }, _owner);
        res.StatusCode.Should().Be(HttpStatusCode.Created);
        return CatalogApi.Data(body).GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task CprT09_CprT14_CprT03_StaffSavesProducts_OwnerReads_SnapshotPreserved_DeleteBlocked()
    {
        var tag = CatalogApi.NewTag();
        var p1 = await CreateProductAsync($"Sữa rửa mặt {tag}", "OldBrand1", "cleanser");
        var p2 = await CreateProductAsync($"Serum {tag}", "OldBrand2", "serum");
        var visit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Confirmed, _care.Today);

        var (saveRes, saveBody) = await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[]
            {
                new { careProductId = p1, note = "Bước 1" },
                new { careProductId = p2, note = "Vùng chữ T" },
            },
        }, _staff);

        saveRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var items = CatalogApi.Data(saveBody).GetProperty("items").EnumerateArray().ToList();
        items.Should().HaveCount(2);
        items[0].GetProperty("sortOrder").GetInt32().Should().Be(1);
        items[0].GetProperty("name").GetString().Should().Be($"Sữa rửa mặt {tag}");
        items[1].GetProperty("sortOrder").GetInt32().Should().Be(2);
        items[1].GetProperty("note").GetString().Should().Be("Vùng chữ T");

        // Owner reads 200 with canEdit = false
        var (ownerRes, ownerBody) = await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}/products", _owner);
        ownerRes.StatusCode.Should().Be(HttpStatusCode.OK);
        CatalogApi.Data(ownerBody).GetProperty("canEdit").GetBoolean().Should().BeFalse();
        CatalogApi.Data(ownerBody).GetProperty("items").GetArrayLength().Should().Be(2);

        // Appointment detail includes productsUsed (internal only)
        var (_, detailBody) = await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}", _staff);
        CatalogApi.Data(detailBody).GetProperty("productsUsed").GetArrayLength().Should().Be(2);

        // CPR-T03: Delete used product -> 409 care_product_in_use
        ShouldFail(
            await _care.Api.SendAsync(HttpMethod.Delete, $"/api/v1/care-products/{p1}", null, _owner),
            HttpStatusCode.Conflict,
            "care_product_in_use");

        // CPR-T14: Rename product -> recorded snapshot stays unchanged
        await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/care-products/{p1}", new
        {
            name = $"Tên mới {tag}",
            brand = "NewBrand",
            category = "cleanser",
            isActive = true,
        }, _owner);

        var (_, afterRename) = await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}/products", _owner);
        CatalogApi.Data(afterRename).GetProperty("items")[0].GetProperty("name").GetString().Should().Be($"Sữa rửa mặt {tag}");
        CatalogApi.Data(afterRename).GetProperty("items")[0].GetProperty("brand").GetString().Should().Be("OldBrand1");
    }

    [Fact]
    public async Task CprT10_CprT11_CprT12_WindowRoleAndValidationErrors()
    {
        var tag = CatalogApi.NewTag();
        var p1 = await CreateProductAsync($"SP {tag}");

        var futureVisit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Confirmed, _care.Today.AddDays(2));
        ShouldFail(
            await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{futureVisit.Id}/products", new { products = Array.Empty<object>() }, _staff),
            HttpStatusCode.BadRequest,
            "care_products_too_early");

        var oldVisit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Completed, _care.Today.AddDays(-10));
        ShouldFail(
            await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{oldVisit.Id}/products", new { products = Array.Empty<object>() }, _staff),
            HttpStatusCode.Conflict,
            "care_products_locked");

        var cancelledVisit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Cancelled, _care.Today);
        ShouldFail(
            await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{cancelledVisit.Id}/products", new { products = Array.Empty<object>() }, _staff),
            HttpStatusCode.Conflict,
            "appointment_status_invalid");

        // CPR-T11: Unassigned staff, owner write, customer read/write -> 403
        var visit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Confirmed, _care.Today);
        ShouldFail(await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}/products", _otherStaff), HttpStatusCode.Forbidden, "appointment_not_assigned");
        ShouldFail(await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new { products = Array.Empty<object>() }, _otherStaff), HttpStatusCode.Forbidden, "appointment_not_assigned");
        (await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new { products = Array.Empty<object>() }, _owner)).Response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}/products", _customer)).Response.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // CPR-T12: Duplicate careProductId in payload -> 400 validation_error
        ShouldFail(
            await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
            {
                products = new object[]
                {
                    new { careProductId = p1 },
                    new { careProductId = p1 },
                },
            }, _staff),
            HttpStatusCode.BadRequest,
            "validation_error");
    }

    [Fact]
    public async Task CprT13_And_CprT15_InactiveKeepingAndConcurrentSavesDoNotMix()
    {
        var tag = CatalogApi.NewTag();
        var p1 = await CreateProductAsync($"SP A {tag}");
        var p2 = await CreateProductAsync($"SP B {tag}");
        var p3 = await CreateProductAsync($"SP C {tag}");
        var visit = await _care.SeedVisitAsync(_staffId, AppointmentStatus.Confirmed, _care.Today);

        // Record p1, then deactivate p1 and p2
        await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[] { new { careProductId = p1, note = "Lần 1" } },
        }, _staff);

        await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/care-products/{p1}", new { name = $"SP A {tag}", category = "serum", isActive = false }, _owner);
        await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/care-products/{p2}", new { name = $"SP B {tag}", category = "serum", isActive = false }, _owner);

        // Keeping p1 (inactive already recorded) -> 200
        var (keepRes, _) = await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[] { new { careProductId = p1, note = "Giữ lại" } },
        }, _staff);
        keepRes.StatusCode.Should().Be(HttpStatusCode.OK);

        // Adding p2 (inactive not yet recorded) -> 409 care_product_inactive
        ShouldFail(
            await _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
            {
                products = new object[] { new { careProductId = p2 } },
            }, _staff),
            HttpStatusCode.Conflict,
            "care_product_inactive");

        // CPR-T15: Concurrent PUTs do not interleave
        var t1 = _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[] { new { careProductId = p1, note = "List 1" } },
        }, _staff);
        var t2 = _care.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[] { new { careProductId = p3, note = "List 2" } },
        }, _staff);

        var results = await Task.WhenAll(t1, t2);
        results.Should().OnlyContain(r => r.Response.StatusCode == HttpStatusCode.OK);

        var (_, finalBody) = await _care.Api.GetAsync($"/api/v1/appointments/{visit.Id}/products", _staff);
        var finalIds = CatalogApi.Data(finalBody).GetProperty("items").EnumerateArray()
            .Select(x => x.GetProperty("careProductId").GetGuid())
            .ToList();
        finalIds.Should().HaveCount(1);
        new[] { p1, p3 }.Should().Contain(finalIds[0]);
    }

    [Fact]
    public async Task CprT16_RequireToComplete_BlocksUntilProductRecorded()
    {
        await using var strictFactory = new AuthApiFactory(_postgres.ConnectionString, settings: new Dictionary<string, string?>
        {
            ["CareProducts:RequireToComplete"] = "true",
        });
        var strictCare = new CareApi(strictFactory, _postgres);
        var ownerToken = await strictCare.Api.LoginAsync(UserRole.Owner);
        var (staffToken, staffId) = await strictCare.Booking.LoginStaffAsync();

        var tag = CatalogApi.NewTag();
        var (_, prodBody) = await strictCare.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/care-products", new
        {
            name = $"SP bắt buộc {tag}",
            category = "serum",
        }, ownerToken);
        var productId = CatalogApi.Data(prodBody).GetProperty("id").GetGuid();

        // Appointment started earlier today so it is completable.
        var visit = await strictCare.SeedVisitAsync(staffId, AppointmentStatus.Confirmed, strictCare.Today, start: new TimeOnly(8, 0));

        ShouldFail(
            await strictCare.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/appointments/{visit.Id}/complete", new { result = "Xong" }, staffToken),
            HttpStatusCode.Conflict,
            "care_products_required");

        var (saveRes, _) = await strictCare.Api.SendJsonAsync(HttpMethod.Put, $"/api/v1/appointments/{visit.Id}/products", new
        {
            products = new object[] { new { careProductId = productId } },
        }, staffToken);
        saveRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var (completeRes, _) = await strictCare.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/appointments/{visit.Id}/complete", new { result = "Xong" }, staffToken);
        completeRes.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
