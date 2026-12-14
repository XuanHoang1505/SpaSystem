using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.Interfaces.Repositories;

public interface IUserPushTokenRepository
{
    Task<UserPushToken?> FindByTokenAsync(string token, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default);

    Task<int> DeactivateByTokensAsync(IReadOnlyCollection<string> tokens, DateTime nowUtc, CancellationToken cancellationToken = default);

    Task AddAsync(UserPushToken token, CancellationToken cancellationToken = default);
}
