using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using music_time_manager.Application.Interfaces.Services;
using music_time_manager.Infrastructure.Notifications;
using Testcontainers.PostgreSql;

namespace music_time_manager.Tests.Infrastructure;

/// <summary>
/// Runs the real API against a throwaway PostgreSQL container.
/// One container per test run; tests isolate themselves with unique usernames.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _db = new PostgreSqlBuilder("postgres:17-alpine").Build();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // "Testing" environment: user secrets (Development only) are not loaded.
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:MusicTimeManagerDbContext", _db.GetConnectionString());
        builder.UseSetting("JwtOptions:SecretKey", "test-only-secret-key-that-is-long-enough-for-hs256");
        builder.UseSetting("JwtOptions:ExpiresHours", "1");
        builder.UseSetting("TelegramOptions:BotToken", "123456:test-token");
        builder.UseSetting("TelegramOptions:BotUsername", "test_bot");
        builder.UseSetting("RateLimiting:Enabled", "false");

        builder.ConfigureTestServices(services =>
        {
            services.Remove(services.Single(sd => sd.ImplementationType == typeof(TelegramPollingService)));
            services.RemoveAll<ITelegramNotificationSender>();
            services.AddSingleton<ITelegramNotificationSender, FakeTelegramNotificationSender>();
        });
    }

    /// <summary>HTTPS base address: the auth cookie is Secure and is not sent over plain HTTP.</summary>
    public HttpClient CreateApiClient() => CreateClient(new WebApplicationFactoryClientOptions
    {
        BaseAddress = new Uri("https://localhost"),
        HandleCookies = true,
    });

    public Task InitializeAsync() => _db.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _db.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "api";
}
