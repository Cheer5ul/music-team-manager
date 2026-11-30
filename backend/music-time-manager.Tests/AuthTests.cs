using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class AuthTests(ApiFactory factory)
{
    private record MeResponse(Guid Id, string Username);

    [Fact]
    public async Task Register_then_login_sets_cookie_and_me_returns_user()
    {
        var client = factory.CreateApiClient();

        var username = await client.RegisterAndLogin();

        var me = await client.GetFromJsonAsync<MeResponse>("/auth/me");
        Assert.NotNull(me);
        Assert.Equal(username, me.Username);
        Assert.NotEqual(Guid.Empty, me.Id);
    }

    [Fact]
    public async Task Register_with_taken_username_returns_conflict()
    {
        var username = ApiClientExtensions.UniqueUsername();
        await factory.CreateApiClient().RegisterAndLogin(username);

        var response = await factory.CreateApiClient().PostAsJsonAsync("/auth/register",
            new { username, password = ApiClientExtensions.DefaultPassword });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Login_with_wrong_password_fails_and_sets_no_session()
    {
        var username = ApiClientExtensions.UniqueUsername();
        await factory.CreateApiClient().RegisterAndLogin(username);
        var client = factory.CreateApiClient();

        var login = await client.PostAsJsonAsync("/auth/login", new { username, password = "wrong-password" });

        Assert.False(login.IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Logout_ends_session()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();

        var logout = await client.PostAsync("/auth/logout", null);

        Assert.Equal(HttpStatusCode.OK, logout.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Protected_endpoint_without_session_returns_unauthorized()
    {
        var response = await factory.CreateApiClient().GetAsync("/groups");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Health_is_anonymous()
    {
        var response = await factory.CreateApiClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
