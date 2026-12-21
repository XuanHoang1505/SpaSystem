using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NhuNguyetSpa.API.Authorization;
using NhuNguyetSpa.API.Responses;
using NhuNguyetSpa.Application.DTOs.Notifications;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;

namespace NhuNguyetSpa.API.Controllers;

/// <summary>
/// UC-SPA-34 / Q-99: mobile push token registration for the signed-in user (customer, staff, owner).
/// </summary>
[Route("api/v1/me/push-tokens")]
[Authorize(Policy = Permissions.NotificationSelf)]
public sealed class MyPushTokensController : ApiController
{
    private readonly IUserPushTokenService _pushTokens;

    public MyPushTokensController(IUserPushTokenService pushTokens) => _pushTokens = pushTokens;

    /// <summary>Registers or refreshes a device push token for the signed-in user (idempotent upsert).</summary>
    [HttpPut]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Register([FromBody] RegisterPushTokenRequest request, CancellationToken cancellationToken)
    {
        await _pushTokens.RegisterAsync(request, cancellationToken);
        return NoContent();
    }

    /// <summary>Deactivates a device push token owned by the signed-in user (called on sign-out; idempotent).</summary>
    [HttpPost("unregister")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiResponse<object>>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Unregister([FromBody] UnregisterPushTokenRequest request, CancellationToken cancellationToken)
    {
        await _pushTokens.UnregisterAsync(request, cancellationToken);
        return NoContent();
    }
}
