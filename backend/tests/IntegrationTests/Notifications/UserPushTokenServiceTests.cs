using FluentAssertions;
using FluentValidation;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.Notifications;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.UseCases.Notifications;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using Xunit;

namespace NhuNguyetSpa.IntegrationTests.Notifications;

public sealed class UserPushTokenServiceTests
{
    private readonly InMemoryPushTokenRepo _repo = new();
    private readonly FakeUnitOfWork _uow = new();
    private readonly FakeCurrentUser _currentUser = new();
    private readonly FakeClock _clock = new(new DateTime(2026, 12, 8, 8, 0, 0, DateTimeKind.Utc));

    private UserPushTokenService CreateService(int maxTokensPerUser = 10) =>
        new(
            _repo,
            _uow,
            _currentUser,
            _clock,
            Options.Create(new PushNotificationOptions { MaxTokensPerUser = maxTokensPerUser }),
            new RegisterPushTokenRequestValidator(),
            new UnregisterPushTokenRequestValidator());

    [Fact]
    public async Task RegisterAsync_CreatesActiveTokenForCurrentUser()
    {
        var userId = Guid.NewGuid();
        _currentUser.UserId = userId;
        var service = CreateService();

        await service.RegisterAsync(new RegisterPushTokenRequest("ExponentPushToken[abc123]", PushPlatform.Android, "Pixel 8"));

        _repo.Items.Should().ContainSingle();
        var saved = _repo.Items[0];
        saved.UserId.Should().Be(userId);
        saved.Token.Should().Be("ExponentPushToken[abc123]");
        saved.Platform.Should().Be(PushPlatform.Android);
        saved.DeviceName.Should().Be("Pixel 8");
        saved.IsActive.Should().BeTrue();
        _uow.SaveCount.Should().Be(1);
    }

    [Fact]
    public async Task RegisterAsync_TransfersOwnershipWhenAnotherUserSignsInOnSameDevice()
    {
        var userA = Guid.NewGuid();
        var userB = Guid.NewGuid();
        const string token = "ExponentPushToken[shared-device]";
        var service = CreateService();

        _currentUser.UserId = userA;
        await service.RegisterAsync(new RegisterPushTokenRequest(token, PushPlatform.Android, "Samsung S24"));

        _clock.UtcNow = _clock.UtcNow.AddHours(1);
        _currentUser.UserId = userB;
        await service.RegisterAsync(new RegisterPushTokenRequest(token, PushPlatform.Android, "Samsung S24"));

        _repo.Items.Should().ContainSingle();
        _repo.Items[0].UserId.Should().Be(userB);
        _repo.Items[0].IsActive.Should().BeTrue();
        _repo.Items[0].LastSeenAtUtc.Should().Be(_clock.UtcNow);
    }

    [Fact]
    public async Task RegisterAsync_DeactivatesOldestTokenWhenExceedingMaxTokensPerUser()
    {
        var userId = Guid.NewGuid();
        _currentUser.UserId = userId;
        var service = CreateService(maxTokensPerUser: 2);

        await service.RegisterAsync(new RegisterPushTokenRequest("ExponentPushToken[dev-1]", PushPlatform.Android));
        _clock.UtcNow = _clock.UtcNow.AddMinutes(5);
        await service.RegisterAsync(new RegisterPushTokenRequest("ExponentPushToken[dev-2]", PushPlatform.Ios));
        _clock.UtcNow = _clock.UtcNow.AddMinutes(5);
        await service.RegisterAsync(new RegisterPushTokenRequest("ExponentPushToken[dev-3]", PushPlatform.Android));

        _repo.Items.Single(x => x.Token == "ExponentPushToken[dev-1]").IsActive.Should().BeFalse();
        _repo.Items.Single(x => x.Token == "ExponentPushToken[dev-2]").IsActive.Should().BeTrue();
        _repo.Items.Single(x => x.Token == "ExponentPushToken[dev-3]").IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task RegisterAsync_RejectsMalformedExpoPushToken()
    {
        _currentUser.UserId = Guid.NewGuid();
        var service = CreateService();

        var act = () => service.RegisterAsync(new RegisterPushTokenRequest("not-an-expo-token", PushPlatform.Android));

        await act.Should().ThrowAsync<ValidationException>();
        _repo.Items.Should().BeEmpty();
    }

    [Fact]
    public async Task UnregisterAsync_DeactivatesOnlyCurrentUsersToken()
    {
        var userA = Guid.NewGuid();
        var userB = Guid.NewGuid();
        const string token = "ExponentPushToken[user-a-phone]";
        var service = CreateService();

        _currentUser.UserId = userA;
        await service.RegisterAsync(new RegisterPushTokenRequest(token, PushPlatform.Android));

        // Another user cannot deactivate userA's token
        _currentUser.UserId = userB;
        await service.UnregisterAsync(new UnregisterPushTokenRequest(token));
        _repo.Items[0].IsActive.Should().BeTrue();

        // Owner of the token deactivates it cleanly
        _currentUser.UserId = userA;
        await service.UnregisterAsync(new UnregisterPushTokenRequest(token));
        _repo.Items[0].IsActive.Should().BeFalse();
    }

    private sealed class InMemoryPushTokenRepo : IUserPushTokenRepository
    {
        public List<UserPushToken> Items { get; } = [];

        public Task<UserPushToken?> FindByTokenAsync(string token, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.SingleOrDefault(x => x.Token == token));

        public Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<UserPushToken>>(Items.Where(x => x.UserId == userId && x.IsActive).ToList());

        public Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<UserPushToken>>(Items.Where(x => userIds.Contains(x.UserId) && x.IsActive).ToList());

        public Task<int> DeactivateByTokensAsync(IReadOnlyCollection<string> tokens, DateTime nowUtc, CancellationToken cancellationToken = default)
        {
            var count = 0;
            foreach (var item in Items.Where(x => tokens.Contains(x.Token) && x.IsActive))
                if (item.Deactivate(nowUtc)) count++;
            return Task.FromResult(count);
        }

        public Task AddAsync(UserPushToken token, CancellationToken cancellationToken = default)
        {
            Items.Add(token);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeUnitOfWork : IUnitOfWork
    {
        public int SaveCount { get; private set; }
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) { SaveCount++; return Task.FromResult(1); }
        public Task ExecuteInTransactionAsync(Func<CancellationToken, Task> operation, CancellationToken cancellationToken = default) => operation(cancellationToken);
    }

    private sealed class FakeCurrentUser : ICurrentUserService
    {
        public Guid? UserId { get; set; }
        public bool IsAuthenticated => UserId.HasValue;
        public IReadOnlyCollection<string> Roles { get; } = ["customer"];
    }

    private sealed class FakeClock(DateTime utcNow) : IDateTimeProvider
    {
        public DateTime UtcNow { get; set; } = utcNow;
    }
}
