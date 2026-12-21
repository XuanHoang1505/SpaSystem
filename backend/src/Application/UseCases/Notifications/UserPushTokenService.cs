using FluentValidation;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.Notifications;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Exceptions;

namespace NhuNguyetSpa.Application.UseCases.Notifications;

/// <summary>
/// Manages per-device mobile push tokens for the signed-in user (UC-SPA-34 / Q-99).
/// Upsert transfers device ownership when another user signs in on the same device and enforces <c>MaxTokensPerUser</c>.
/// </summary>
public sealed class UserPushTokenService : IUserPushTokenService
{
    private readonly IUserPushTokenRepository _tokens;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTimeProvider _clock;
    private readonly IOptions<PushNotificationOptions> _options;
    private readonly IValidator<RegisterPushTokenRequest> _registerValidator;
    private readonly IValidator<UnregisterPushTokenRequest> _unregisterValidator;

    public UserPushTokenService(
        IUserPushTokenRepository tokens,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IDateTimeProvider clock,
        IOptions<PushNotificationOptions> options,
        IValidator<RegisterPushTokenRequest> registerValidator,
        IValidator<UnregisterPushTokenRequest> unregisterValidator)
    {
        _tokens = tokens;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _clock = clock;
        _options = options;
        _registerValidator = registerValidator;
        _unregisterValidator = unregisterValidator;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException("Vui lòng đăng nhập.", "unauthorized");

    public async Task RegisterAsync(RegisterPushTokenRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        await _registerValidator.ValidateAndThrowAsync(request, cancellationToken);

        var userId = UserId;
        var nowUtc = _clock.UtcNow;
        var normalizedToken = request.Token.Trim();

        var existing = await _tokens.FindByTokenAsync(normalizedToken, cancellationToken);
        UserPushToken current;
        if (existing is not null)
        {
            existing.Refresh(userId, request.Platform, request.DeviceName, nowUtc);
            current = existing;
        }
        else
        {
            current = UserPushToken.Create(userId, normalizedToken, request.Platform, request.DeviceName, nowUtc);
            await _tokens.AddAsync(current, cancellationToken);
        }

        // Enforce MaxTokensPerUser by deactivating the oldest active tokens for this user.
        var maxTokens = Math.Max(1, _options.Value.MaxTokensPerUser);
        var activeForUser = await _tokens.ListActiveByUserIdAsync(userId, cancellationToken);
        var activeList = activeForUser.Any(item => item.Id == current.Id)
            ? activeForUser
            : [.. activeForUser, current];

        if (activeList.Count > maxTokens)
        {
            var overflowCount = activeList.Count - maxTokens;
            foreach (var stale in activeList
                         .Where(item => item.Id != current.Id)
                         .OrderBy(item => item.LastSeenAtUtc)
                         .ThenBy(item => item.CreatedAtUtc)
                         .Take(overflowCount))
            {
                stale.Deactivate(nowUtc);
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task UnregisterAsync(UnregisterPushTokenRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        await _unregisterValidator.ValidateAndThrowAsync(request, cancellationToken);

        var userId = UserId;
        var normalizedToken = request.Token.Trim();
        var existing = await _tokens.FindByTokenAsync(normalizedToken, cancellationToken);
        if (existing is null || existing.UserId != userId)
            return;

        if (existing.Deactivate(_clock.UtcNow))
            await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
