using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NhuNguyetSpa.API.Authorization;
using NhuNguyetSpa.API.Responses;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Common.Storage;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.DTOs.Catalog;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using SecurityRoles = NhuNguyetSpa.Application.Common.Security.Roles;

namespace NhuNguyetSpa.API.Controllers;

/// <summary>
/// Care products catalog: UC-SPA-35 (owner CRUD, images, Excel batch import) and staff active-item lookup for UC-SPA-36,
/// docs/specs/care-products.md.
/// </summary>
[Route("api/v1/care-products")]
[Authorize]
public sealed class CareProductsController : ApiController
{
    private const string ExcelContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private const long MaxExcelMultipartBytes = 20L * 1024 * 1024;

    private readonly ICareProductService _products;
    private readonly ICareProductImageService _images;
    private readonly ICareProductImportService _import;

    public CareProductsController(
        ICareProductService products,
        ICareProductImageService images,
        ICareProductImportService import)
    {
        _products = products;
        _images = images;
        _import = import;
    }

    /// <summary>Owner sees all products (filterable by status); staff only receives active products.</summary>
    [HttpGet]
    [Authorize(Roles = $"{SecurityRoles.Owner},{SecurityRoles.Staff}")]
    [ProducesResponseType<ApiResponse<PagedResult<CareProductDto>>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> List(
        [FromQuery] PagedQuery paging,
        [FromQuery] CareProductListQuery query,
        CancellationToken cancellationToken) =>
        HandleResult(await _products.ListAsync(paging, query, cancellationToken));

    [HttpGet("{id:guid}")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType<ApiResponse<CareProductDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await _products.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType<ApiResponse<CareProductDto>>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CreateCareProductRequest request, CancellationToken cancellationToken)
    {
        var result = await _products.CreateAsync(request, cancellationToken);
        Response.Headers.Location = Url.Action(nameof(Get), new { id = result.Data!.Id });
        return HandleResult(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType<ApiResponse<CareProductDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, UpdateCareProductRequest request, CancellationToken cancellationToken) =>
        HandleResult(await _products.UpdateAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _products.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/image")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ImageUploadOptions.HardLimitBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = ImageUploadOptions.HardLimitBytes)]
    [ProducesResponseType<ApiResponse<ImageUrlDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> UploadImage(Guid id, IFormFile? file, CancellationToken cancellationToken)
    {
        await using var content = file?.OpenReadStream();
        return HandleResult(await _images.UploadImageAsync(id, new ImageUploadRequest(content, file?.Length ?? 0), cancellationToken));
    }

    [HttpDelete("{id:guid}/image")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> DeleteImage(Guid id, CancellationToken cancellationToken)
    {
        await _images.DeleteImageAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpGet("import-template")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    public IActionResult DownloadImportTemplate()
    {
        var bytes = _import.BuildTemplate();
        return File(bytes, ExcelContentType, "care-products-template.xlsx");
    }

    [HttpPost("import")]
    [Authorize(Policy = Permissions.CareProductManage)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxExcelMultipartBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxExcelMultipartBytes)]
    [ProducesResponseType<ApiResponse<CareProductImportResultDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Import(IFormFile? file, CancellationToken cancellationToken)
    {
        var request = file is null
            ? new CareProductImportFileRequest(string.Empty, string.Empty, 0, () => Stream.Null)
            : new CareProductImportFileRequest(file.FileName, file.ContentType, file.Length, file.OpenReadStream);
        return HandleResult(await _import.ImportAsync(request, cancellationToken));
    }
}
