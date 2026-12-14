namespace NhuNguyetSpa.Application.DTOs.Catalog;

/// <summary><see cref="IsActive"/> defaults to true.</summary>
public sealed record CreateServiceCategoryRequest(string Name, string? Description, bool? IsActive) : IServiceCategoryFields;
