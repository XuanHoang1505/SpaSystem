using NhuNguyetSpa.Application.DTOs.Notifications;

namespace NhuNguyetSpa.Application.Interfaces.Services.Notifications;

public interface IUserPushTokenService
{
    Task RegisterAsync(RegisterPushTokenRequest request, CancellationToken cancellationToken = default);

    Task UnregisterAsync(UnregisterPushTokenRequest request, CancellationToken cancellationToken = default);
}
