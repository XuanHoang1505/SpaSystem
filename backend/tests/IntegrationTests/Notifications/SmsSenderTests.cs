using System.Net;
using System.Text;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;
using NhuNguyetSpa.Application.UseCases.Notifications;
using NhuNguyetSpa.Domain.Exceptions;
using NhuNguyetSpa.Infrastructure.Notifications;
using Xunit;

namespace NhuNguyetSpa.IntegrationTests.Notifications;

public sealed class SmsSenderTests
{
    [Theory]
    [InlineData("0901234567", true, "+84901234567")]
    [InlineData(" 090 123-4567 ", true, "+84901234567")]
    [InlineData("+84901234567", true, "+84901234567")]
    [InlineData("84901234567", true, "+84901234567")]
    [InlineData("", false, null)]
    [InlineData("0012345678", false, null)]
    [InlineData("090123456", false, null)]
    [InlineData("09012345678", false, null)]
    [InlineData("09012abc67", false, null)]
    public void NormalizesVietnamesePhoneNumbersToE164(string raw, bool expectedOk, string? expectedE164)
    {
        var ok = VietnamPhoneNormalizer.TryNormalize(raw, out var normalized);

        ok.Should().Be(expectedOk);
        normalized.Should().Be(expectedE164);
    }

    [Fact]
    public void ReminderSmsRemovesVietnameseDiacriticsAndStaysWithin120AsciiChars()
    {
        var shortBody = NotificationTemplates.ReminderSms("Chăm sóc da đặc trị mụn", new DateOnly(2026, 12, 3), new TimeOnly(9, 0));
        shortBody.Should().Be("Nhu Nguyet Spa: Nhac lich Cham soc da dac tri mun luc 09:00 ngay 03/12/2026. Hen gap ban tai spa!");
        shortBody.Length.Should().BeLessThanOrEqualTo(NotificationTemplates.SmsMaxLength);
        shortBody.All(ch => ch is >= ' ' and <= '~').Should().BeTrue();

        var longService = "Đánh bóng và phục hồi chuyên sâu làn da nhạy cảm kết hợp điện di tinh chất Collagen đặc biệt 120 phút";
        var longBody = NotificationTemplates.ReminderSms(longService, new DateOnly(2026, 12, 3), new TimeOnly(14, 30));
        longBody.Length.Should().BeLessThanOrEqualTo(NotificationTemplates.SmsMaxLength);
        longBody.All(ch => ch is >= ' ' and <= '~').Should().BeTrue();
        longBody.Should().Contain("14:30").And.Contain("03/12/2026").And.Contain("Danh bong");
    }

    [Theory]
    [InlineData("+84901234567", "+8490***4567")]
    [InlineData("0901234567", "090***4567")]
    [InlineData("12345", "***")]
    [InlineData("", "***")]
    public void MasksPhoneNumbersForLogs(string phone, string expected) =>
        PhoneNumberMask.Mask(phone).Should().Be(expected);

    [Theory]
    [InlineData("log", 15, true)]
    [InlineData("infinireach", 15, true)]
    [InlineData("unknown", 15, false)]
    [InlineData("infinireach", 1, false)]
    public void ValidatesSmsOptions(string provider, int timeoutSeconds, bool expectedValid) =>
        SmsOptions.IsValid(new SmsOptions { Provider = provider, TimeoutSeconds = timeoutSeconds }).Should().Be(expectedValid);

    [Fact]
    public async Task RoutingSmsSenderUsesLoggingAdapterByDefault()
    {
        var handler = new StubHttpMessageHandler(_ => throw new InvalidOperationException("No HTTP provider should be called in log mode."));
        var options = Options.Create(new SmsOptions { Enabled = true, Provider = SmsOptions.LogProvider });
        var logging = new LoggingSmsSender(NullLogger<LoggingSmsSender>.Instance);
        var infiniReach = CreateInfiniReachSender(handler, options.Value);
        var router = new RoutingSmsSender(options, logging, infiniReach);

        await router.SendAsync(new SmsMessage("+84901234567", "Nhu Nguyet Spa: Test"), CancellationToken.None);
    }

    [Fact]
    public async Task InfiniReachPostsJsonPayloadWithApiKeyAndExternalId()
    {
        const string apiKey = "ir_live_secret_test_key";
        HttpRequestMessage? capturedRequest = null;
        string? capturedBody = null;
        var handler = new StubHttpMessageHandler(async request =>
        {
            capturedRequest = request;
            capturedBody = await request.Content!.ReadAsStringAsync();
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{"success":true,"queued":true,"messageId":"msg-1"}""", Encoding.UTF8, "application/json"),
            };
        });
        var options = new SmsOptions
        {
            Enabled = true,
            Provider = SmsOptions.InfiniReachProvider,
            InfiniReach = new InfiniReachSmsOptions
            {
                BaseUrl = "https://api.infinireach.io/",
                ApiKey = apiKey,
                FromNumber = "+84352861913",
                Channel = "sms",
            },
        };
        var router = new RoutingSmsSender(
            Options.Create(options),
            new LoggingSmsSender(NullLogger<LoggingSmsSender>.Instance),
            CreateInfiniReachSender(handler, options));

        await router.SendAsync(new SmsMessage("+84901234567", "Nhu Nguyet Spa: Nhac lich", "appointment_reminder:abc:202612030900"), CancellationToken.None);

        capturedRequest.Should().NotBeNull();
        capturedRequest!.Method.Should().Be(HttpMethod.Post);
        capturedRequest.RequestUri!.ToString().Should().Be("https://api.infinireach.io/api/v1/messages");
        capturedRequest.Headers.GetValues("X-API-Key").Should().ContainSingle().Which.Should().Be(apiKey);
        capturedBody.Should().Contain("\"to\":\"+84901234567\"")
            .And.Contain("\"from\":\"+84352861913\"")
            .And.Contain("\"channel\":\"sms\"")
            .And.Contain("\"message\":\"Nhu Nguyet Spa: Nhac lich\"")
            .And.Contain("\"externalId\":\"appointment_reminder:abc:202612030900\"");
    }

    [Theory]
    [InlineData("", "+84352861913")]
    [InlineData("ir_key", "")]
    public async Task InfiniReachMissingCredentialsThrowsServiceUnavailable(string apiKey, string fromNumber)
    {
        var sender = CreateInfiniReachSender(
            new StubHttpMessageHandler(_ => throw new InvalidOperationException("Should not call HTTP.")),
            new SmsOptions
            {
                Enabled = true,
                Provider = SmsOptions.InfiniReachProvider,
                InfiniReach = new InfiniReachSmsOptions { ApiKey = apiKey, FromNumber = fromNumber },
            });

        var act = () => sender.SendAsync(new SmsMessage("+84901234567", "Test"), CancellationToken.None);

        (await act.Should().ThrowAsync<ServiceUnavailableException>()).Which.Code.Should().Be("sms_send_failed");
    }

    [Fact]
    public async Task InfiniReachHttpFailureThrowsServiceUnavailableWithoutLeakingApiKey()
    {
        const string secretKey = "ir_live_super_secret_key";
        var sender = CreateInfiniReachSender(
            new StubHttpMessageHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.TooManyRequests)
            {
                Content = new StringContent("""{"error":"Monthly quota exceeded"}""", Encoding.UTF8, "application/json"),
            })),
            new SmsOptions
            {
                Enabled = true,
                Provider = SmsOptions.InfiniReachProvider,
                InfiniReach = new InfiniReachSmsOptions { ApiKey = secretKey, FromNumber = "+84352861913" },
            });

        var act = () => sender.SendAsync(new SmsMessage("+84901234567", "Test"), CancellationToken.None);

        var error = (await act.Should().ThrowAsync<ServiceUnavailableException>()).Which;
        error.Code.Should().Be("sms_send_failed");
        error.Message.Should().NotContain(secretKey);
    }

    private static InfiniReachSmsSender CreateInfiniReachSender(HttpMessageHandler handler, SmsOptions options)
    {
        var client = new HttpClient(handler) { BaseAddress = new Uri(options.InfiniReach.BaseUrl) };
        return new InfiniReachSmsSender(client, Options.Create(options), NullLogger<InfiniReachSmsSender>.Instance);
    }

    private sealed class StubHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, Task<HttpResponseMessage>> _responder;

        public StubHttpMessageHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder)
        {
            _responder = responder;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            _responder(request);
    }
}
