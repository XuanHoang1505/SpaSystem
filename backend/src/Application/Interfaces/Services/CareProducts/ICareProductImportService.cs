using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.CareProducts;

namespace NhuNguyetSpa.Application.Interfaces.Services.CareProducts;

public interface ICareProductImportService
{
    byte[] BuildTemplate();
    Task<OperationResult<CareProductImportResultDto>> ImportAsync(CareProductImportFileRequest file, CancellationToken cancellationToken);
}
