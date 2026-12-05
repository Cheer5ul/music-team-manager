using System.Net;
using System.Net.Http.Json;

namespace music_time_manager.Tests.Infrastructure;

public static class ApiClientExtensions
{
    public const string DefaultPassword = "test-password-123";

    public record Me(Guid Id, string Username, string Status, bool IsSiteAdmin);

    public static string UniqueUsername(string prefix = "user") => $"{prefix}-{Guid.NewGuid():N}"[..30];

    /// <summary>Registers and logs in. The account stays Pending until an admin approves it.</summary>
    public static async Task<string> RegisterAndLogin(this HttpClient client, string? username = null)
    {
        username ??= UniqueUsername();

        var register = await client.PostAsJsonAsync("/auth/register", new { username, password = DefaultPassword });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);

        var login = await client.PostAsJsonAsync("/auth/login", new { username, password = DefaultPassword });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        return username;
    }

    public static async Task<Guid> CreateGroup(this HttpClient client, string name = "Band")
    {
        var response = await client.PostAsJsonAsync("/groups", new { name });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<IdOnly>())!.Id;
    }

    private record IdOnly(Guid Id);

    public static async Task<Me> GetMe(this HttpClient client) =>
        (await client.GetFromJsonAsync<Me>("/auth/me"))!;
}
