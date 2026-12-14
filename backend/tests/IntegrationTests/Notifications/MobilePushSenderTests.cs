using System.Net;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Infrastructure.BackgroundJobs;
using NhuNguyetSpa.Infrastructure.Notifications;
using Xunit;

namespace NhuNguyetSpa.IntegrationTests.Notifications;

public sealed class MobilePushSenderTests
{
    [Theory]
    [InlineData("log", 15, 10, 100, true)]
    [InlineData("expo", 15, 10, 100, true)]
    [InlineData("unknown", 15, 10, 100, false)]
    [InlineData("expo", 1, 10, 100, false)]
    [InlineData("expo", 15, 0, 100, false)]
    [InlineData("expo", 15, 10, 101, false)]
    public void ValidatesPushNotificationOptions(
        string provider, int timeoutSeconds, int maxTokens, int batchSize, bool expectedValid) =>
        PushNotificationOptions.IsValid(new PushNotificationOptions
        {
            Provider = provider,
            TimeoutSeconds = timeoutSeconds,
            MaxTokensPerUser = maxTokens,
            BatchSize = batchSize,
        }).Should().Be(expectedValid);

    [Theory]
    [InlineData("ExponentPushToken[abcdef123456]", "Expone...456]")]
    [InlineData("short", "***")]
    [InlineData("", "***")]
    public void MasksPushTokensForLogs(string token, string expected) =>
        LoggingMobilePushSender.MaskToken(token).Should().Be(expected);

    [Fact]
    public async Task RoutingSenderUsesLogAdapterByDefault()
    {
        var handler = new StubHandler(_ => throw new InvalidOperationException("HTTP must not be called in log mode."));
        var options = Options.Create(new PushNotificationOptions { Enabled = true, Provider = PushNotificationOptions.LogProvider });
        var router = new RoutingMobilePushSender(
            options,
            new LoggingMobilePushSender(NullLogger<LoggingMobilePushSender>.Instance),
            new ExpoMobilePushSender(new HttpClient(handler), options, NullLogger<ExpoMobilePushSender>.Instance));

        var result = await router.SendBatchAsync([SampleMessage("ExponentPushToken[abc]")]);

        result.InvalidTokens.Should().BeEmpty();
    }

    [Fact]
    public async Task ExpoSenderPostsPayloadChunksAndExtractsDeviceNotRegisteredTokens()
    {
        var capturedRequests = new List<(HttpRequestMessage Request, string Body)>();
        var handler = new StubHandler(async request =>
        {
            var body = await request.Content!.ReadAsStringAsync();
            capturedRequests.Add((request, body));

            // First batch has 2 messages: first ok, second DeviceNotRegistered.
            // Second batch has 1 message: ok.
            var json = capturedRequests.Count == 1
                ? """{"data":[{"status":"ok","id":"t1"},{"status":"error","message":"not registered","details":{"error":"DeviceNotRegistered"}}]}"""
                : """{"data":[{"status":"ok","id":"t3"}]}""";

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            };
        });

        var options = Options.Create(new PushNotificationOptions
        {
            Enabled = true,
            Provider = PushNotificationOptions.ExpoProvider,
            BatchSize = 2,
            Expo = new ExpoPushOptions { AccessToken = "expo_secret_token" },
        });
        var sender = new ExpoMobilePushSender(new HttpClient(handler), options, NullLogger<ExpoMobilePushSender>.Instance);

        var result = await sender.SendBatchAsync(
        [
            SampleMessage("ExponentPushToken[good-1]"),
            SampleMessage("ExponentPushToken[dead-2]"),
            SampleMessage("ExponentPushToken[good-3]"),
        ]);

        capturedRequests.Should().HaveCount(2);
        capturedRequests[0].Request.Headers.Authorization?.Scheme.Should().Be("Bearer");
        capturedRequests[0].Request.Headers.Authorization?.Parameter.Should().Be("expo_secret_token");

        using var doc = JsonDocument.Parse(capturedRequests[0].Body);
        var first = doc.RootElement[0];
        first.GetProperty("to").GetString().Should().Be("ExponentPushToken[good-1]");
        first.GetProperty("sound").GetString().Should().Be("default");
        first.GetProperty("channelId").GetString().Should().Be("default");
        first.GetProperty("data").GetProperty("type").GetString().Should().Be("treatment");
        first.GetProperty("data").GetProperty("referenceType").GetString().Should().Be("treatment_plan");

        result.InvalidTokens.Should().Equal("ExponentPushToken[dead-2]");
    }

    [Fact]
    public async Task BackgroundServiceDispatchesMessagesAndDeactivatesUnregisteredTokens()
    {
        var userId = Guid.NewGuid();
        var nowUtc = new DateTime(2026, 12, 8, 9, 0, 0, DateTimeKind.Utc);
        var tokenRepo = new FakePushTokenRepository(
        [
            UserPushToken.Create(userId, "ExponentPushToken[live]", PushPlatform.Android, "Pixel", nowUtc),
            UserPushToken.Create(userId, "ExponentPushToken[stale]", PushPlatform.Ios, "iPhone", nowUtc),
        ]);
        var notificationRepo = new FakeNotificationRepository(unreadCount: 3);
        var pushSender = new FakePushSender(["ExponentPushToken[stale]"]);

        var services = new ServiceCollection();
        services.AddScoped<IUserPushTokenRepository>(_ => tokenRepo);
        services.AddScoped<INotificationRepository>(_ => notificationRepo);
        services.AddScoped<IMobilePushSender>(_ => pushSender);
        await using var provider = services.BuildServiceProvider();

        var options = Options.Create(new PushNotificationOptions { Enabled = true });
        var queue = new MobilePushQueue(options, NullLogger<MobilePushQueue>.Instance);
        var worker = new MobilePushBackgroundService(
            queue,
            provider.GetRequiredService<IServiceScopeFactory>(),
            options,
            new FixedClock(nowUtc),
            NullLogger<MobilePushBackgroundService>.Instance);

        await worker.ProcessBatchAsync(
        [
            new MobilePushItem(
                Guid.NewGuid(),
                userId,
                NotificationType.Appointment,
                "Lịch hẹn đã được xác nhận",
                "Hẹn gặp bạn lúc 14:00",
                NotificationReferenceType.Appointment,
                Guid.NewGuid()),
        ], CancellationToken.None);

        pushSender.SentMessages.Should().HaveCount(2);
        pushSender.SentMessages.Should().OnlyContain(m => m.Badge == 3);
        tokenRepo.DeactivatedTokens.Should().Equal("ExponentPushToken[stale]");
    }

    private static MobilePushMessage SampleMessage(string token) => new(
        To: token,
        Title: "Liệu trình đã cập nhật",
        Body: "Chủ spa đã cập nhật liệu trình.",
        Badge: 2,
        NotificationId: Guid.NewGuid(),
        Type: NotificationType.Treatment,
        ReferenceType: NotificationReferenceType.TreatmentPlan,
        ReferenceId: Guid.NewGuid());

    private sealed class StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            responder(request);
    }

    private sealed class FakePushSender(IReadOnlyList<string> invalidTokens) : IMobilePushSender
    {
        public List<MobilePushMessage> SentMessages { get; } = [];

        public Task<MobilePushSendResult> SendBatchAsync(IReadOnlyList<MobilePushMessage> messages, CancellationToken cancellationToken = default)
        {
            SentMessages.AddRange(messages);
            return Task.FromResult(new MobilePushSendResult(invalidTokens));
        }
    }

    private sealed class FakePushTokenRepository(List<UserPushToken> tokens) : IUserPushTokenRepository
    {
        public List<string> DeactivatedTokens { get; } = [];
        public Task<UserPushToken?> FindByTokenAsync(string token, CancellationToken cancellationToken = default) => Task.FromResult(tokens.SingleOrDefault(t => t.Token == token));
        public Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<UserPushToken>>(tokens.Where(t => t.UserId == userId && t.IsActive).ToList());
        public Task<IReadOnlyList<UserPushToken>> ListActiveByUserIdsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<UserPushToken>>(tokens.Where(t => userIds.Contains(t.UserId) && t.IsActive).ToList());
        public Task<int> DeactivateByTokensAsync(IReadOnlyCollection<string> invalid, DateTime nowUtc, CancellationToken cancellationToken = default)
        {
            DeactivatedTokens.AddRange(invalid);
            return Task.FromResult(invalid.Count);
        }
        public Task AddAsync(UserPushToken token, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeNotificationRepository(int unreadCount) : INotificationRepository
    {
        public Task<Notification?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => throw new NotImplementedException();
        public Task AddAsync(Notification entity, CancellationToken cancellationToken = default) => throw new NotImplementedException();
        public void Remove(Notification entity) => throw new NotImplementedException();
        public Task<PagedResult<Notification>> ListForUserAsync(Guid userId, bool unreadOnly, NotificationType? type, PagedQuery paging, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<Notification?> GetForUserAsync(Guid id, Guid userId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<int> CountUnreadAsync(Guid userId, CancellationToken cancellationToken) => Task.FromResult(unreadCount);
        public Task<int> MarkAllReadAsync(Guid userId, DateTime nowUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<IReadOnlyList<Guid>> GetActiveOwnerIdsAsync(CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<NoticeNames> GetNamesAsync(IReadOnlyCollection<Guid> spaServiceIds, IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<IReadOnlyList<ReminderCandidate>> GetReminderCandidatesAsync(DateOnly fromDate, DateOnly toDate, int skip, int take, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<IReadOnlySet<string>> GetExistingDedupKeysAsync(IReadOnlyCollection<string> dedupKeys, CancellationToken cancellationToken) => throw new NotImplementedException();
    }

    private sealed class FixedClock(DateTime utcNow) : IDateTimeProvider
    {
        public DateTime UtcNow => utcNow;
    }
}
