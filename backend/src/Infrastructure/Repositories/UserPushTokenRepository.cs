using Microsoft.EntityFrameworkCore;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Infrastructure.Persistence;

namespace NhuNguyetSpa.Infrastructure.Repositories;

internal sealed class UserPushTokenRepository : IUserPushTokenRepository
{
    private readonly AppDbContext _db;

    public UserPushTokenRepository(AppDbContext db) => _db = db;

    public Task<UserPushToken?> FindByTokenAsync(string token, CancellationToken cancellationToken = default) =>
        _db.UserPushTokens.SingleOrDefaultAsync(item => item.Token == token, cancellationToken);

    public async Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await _db.UserPushTokens
            .Where(item => item.UserId == userId && item.IsActive)
            .OrderByDescending(item => item.LastSeenAtUtc)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdsAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken = default)
    {
        if (userIds.Count == 0) return [];
        return await _db.UserPushTokens
            .AsNoTracking()
            .Where(item => userIds.Contains(item.UserId) && item.IsActive)
            .OrderByDescending(item => item.LastSeenAtUtc)
            .ToListAsync(cancellationToken);
    }

    public Task<int> DeactivateByTokensAsync(
        IReadOnlyCollection<string> tokens,
        DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        if (tokens.Count == 0) return Task.FromResult(0);
        return _db.UserPushTokens
            .Where(item => tokens.Contains(item.Token) && item.IsActive)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(item => item.IsActive, false)
                    .SetProperty(item => item.UpdatedAtUtc, nowUtc),
                cancellationToken);
    }

    public async Task AddAsync(UserPushToken token, CancellationToken cancellationToken = default) =>
        await _db.UserPushTokens.AddAsync(token, cancellationToken);
}
