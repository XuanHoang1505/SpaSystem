using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Security;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Storage;
using NhuNguyetSpa.Application.UseCases.CareProducts;
using NhuNguyetSpa.Application.Validators;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Domain.Exceptions;
using NSubstitute;
using Xunit;

namespace NhuNguyetSpa.Application.Tests.CareProducts;

public sealed class CareProductServiceTests
{
    private readonly ICareProductRepository _products = Substitute.For<ICareProductRepository>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly IFileStorage _storage = Substitute.For<IFileStorage>();

    private CareProductService CreateService(params string[] roles)
    {
        var user = Substitute.For<ICurrentUserService>();
        user.IsAuthenticated.Returns(true);
        user.Roles.Returns(roles);
        user.UserId.Returns(Guid.NewGuid());
        return new CareProductService(
            _products,
            _unitOfWork,
            user,
            _storage,
            NullLogger<CareProductService>.Instance,
            new PagedQueryValidator(),
            new CareProductListQueryValidator(),
            new CreateCareProductRequestValidator(),
            new UpdateCareProductRequestValidator());
    }

    [Fact]
    public async Task ListAsync_StaffAskingInactive_ForcesActiveOnly()
    {
        CareProductSearchCriteria? captured = null;
        _products.SearchAsync(Arg.Do<CareProductSearchCriteria>(c => captured = c), Arg.Any<CancellationToken>())
            .Returns(new PagedResult<CareProductDto>([], 1, 20, 0));

        var service = CreateService(Roles.Staff);
        await service.ListAsync(new PagedQuery(), new CareProductListQuery { Status = "inactive" }, CancellationToken.None);

        captured.Should().NotBeNull();
        captured!.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task CreateAsync_DuplicateName_ThrowsCareProductExists()
    {
        _products.NameExistsAsync("Serum B5", null, Arg.Any<CancellationToken>()).Returns(true);

        var service = CreateService(Roles.Owner);
        var act = () => service.CreateAsync(new CreateCareProductRequest("  Serum B5 ", "LRP", "serum", null), CancellationToken.None);

        (await act.Should().ThrowAsync<ConflictException>()).Which.Code.Should().Be(CareProductErrors.ExistsCode);
    }

    [Fact]
    public async Task DeleteAsync_WhenUsed_ThrowsCareProductInUse()
    {
        var product = CareProduct.Create("Serum B5", null, CareProductCategory.Serum, null);
        _products.GetByIdAsync(product.Id, Arg.Any<CancellationToken>()).Returns(product);
        _products.CountUsagesAsync(product.Id, Arg.Any<CancellationToken>()).Returns(2);

        var service = CreateService(Roles.Owner);
        var act = () => service.DeleteAsync(product.Id, CancellationToken.None);

        (await act.Should().ThrowAsync<ConflictException>()).Which.Code.Should().Be(CareProductErrors.InUseCode);
    }

    [Fact]
    public async Task DeleteAsync_UnusedWithImage_DeletesStorageAndIgnoresStorageError()
    {
        var product = CareProduct.Create("Serum B5", null, CareProductCategory.Serum, null);
        product.SetImage("https://res.cloudinary.com/demo/care-products/1.jpg");
        _products.GetByIdAsync(product.Id, Arg.Any<CancellationToken>()).Returns(product);
        _products.CountUsagesAsync(product.Id, Arg.Any<CancellationToken>()).Returns(0);
        _storage.DeleteAsync($"care-products/{product.Id}", Arg.Any<CancellationToken>())
            .Returns(Task.FromException(new InvalidOperationException("storage down")));

        var service = CreateService(Roles.Owner);
        await service.DeleteAsync(product.Id, CancellationToken.None);

        _products.Received(1).Remove(product);
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _storage.Received(1).DeleteAsync($"care-products/{product.Id}", Arg.Any<CancellationToken>());
    }
}
