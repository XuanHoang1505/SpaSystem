using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using NhuNguyetSpa.API.Configuration;
using NhuNguyetSpa.API.Extensions;
using NhuNguyetSpa.Application;
using NhuNguyetSpa.Infrastructure;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
EnvLoader.Load(builder);
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;

    var proxyAddress = builder.Configuration["ReverseProxy:KnownProxy"];
    if (!string.IsNullOrWhiteSpace(proxyAddress))
    {
        var proxy = IPAddress.Parse(proxyAddress);
        options.KnownProxies.Add(proxy);
        options.KnownProxies.Add(proxy.MapToIPv6());
    }
});
builder.Host.UseSerilog((context, configuration) => configuration.ReadFrom.Configuration(context.Configuration));
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddApiFoundation(builder.Configuration);
builder.Services.AddApiAuthentication();

var app = builder.Build();
if (args.Contains(SeedCommand.FullArgument))
{
    await SeedCommand.RunFullAsync(app);
    return;
}
if (args.Contains(SeedCommand.CatalogArgument))
{
    await SeedCommand.RunCatalogAsync(app);
    return;
}
if (args.Contains(SeedCommand.Argument) || args.Contains(SeedCommand.DemoArgument))
{
    await SeedCommand.RunAsync(app, withDemo: args.Contains(SeedCommand.DemoArgument));
    return;
}
if (args.Contains(SeedCommand.SeedNotificationsArgument))
{
    await SeedCommand.SeedCustomerNotificationsAsync(app, "customer@gmail.com");
    return;
}

app.UseForwardedHeaders();
app.UseSerilogRequestLogging();
app.UseApiExceptionHandling();
app.UseApiStatusCodes();
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
// HTTP-only local/emulator and container profiles do not advertise an HTTPS port.
// Profiles with an HTTPS endpoint redirect HTTP requests to HTTPS.
if (!string.IsNullOrEmpty(app.Configuration["HTTPS_PORT"]) ||
    app.Configuration["ASPNETCORE_URLS"]?.Contains("https://", StringComparison.OrdinalIgnoreCase) == true)
    app.UseHttpsRedirection();
app.UseRouting();
app.UseCors(NhuNguyetSpa.API.Extensions.ServiceCollectionExtensions.CorsPolicy);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
// BR-NTF-11: a connection closes when its access token expires; the client reconnects with a fresh one.
app.MapHub<NhuNguyetSpa.API.Realtime.NotificationHub>(NhuNguyetSpa.API.Realtime.NotificationHub.Path,
    options => options.CloseOnAuthenticationExpiration = true);
app.MapApiHealthChecks();
app.Run();

public partial class Program;
