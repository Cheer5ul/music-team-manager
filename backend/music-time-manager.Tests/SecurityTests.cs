using System.Net;
using System.Net.Http.Json;
using music_time_manager.Core.Models;
using music_time_manager.Tests.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Task = System.Threading.Tasks.Task;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class SecurityTests(ApiFactory factory)
{
    private record Group(Guid Id);

    [Fact]
    public async Task Forged_cross_site_post_without_header_is_rejected()
    {
        var pending = factory.CreateApiClient();
        await pending.RegisterAndLogin();
        var pendingId = (await pending.GetMe()).Id;

        // Admin's valid session cookie, but the request comes from a foreign page: no custom header.
        var adminCookie = await AdminCookie(await factory.GetAdminClient());
        using var bare = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false,
        });
        var request = new HttpRequestMessage(HttpMethod.Post, $"/admin/users/{pendingId}/approve");
        request.Headers.Add("Cookie", adminCookie);
        var response = await bare.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Pending", (await pending.GetMe()).Status);
    }

    private async Task<string> AdminCookie(HttpClient admin)
    {
        // Re-login a fresh admin-capable client and read Set-Cookie to reuse the session manually.
        var me = await admin.GetMe();
        using var raw = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false,
        });
        raw.DefaultRequestHeaders.Add("X-Requested-With", "XMLHttpRequest");
        var login = await raw.PostAsJsonAsync("/auth/login", new { username = me.Username, password = ApiClientExtensions.DefaultPassword });
        return login.Headers.GetValues("Set-Cookie").First().Split(';')[0];
    }

    [Fact]
    public async Task Get_requests_do_not_need_the_header()
    {
        using var client = factory.CreateApiClient();
        client.DefaultRequestHeaders.Remove("X-Requested-With");
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health")).StatusCode);
    }

    [Theory]
    [InlineData("short1")]
    [InlineData("")]
    public async Task Weak_password_is_rejected(string password)
    {
        var response = await factory.CreateApiClient().PostAsJsonAsync("/auth/register",
            new { username = ApiClientExtensions.UniqueUsername(), password });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("ab")]
    [InlineData("аdmin")] // Cyrillic "а": would impersonate admin
    [InlineData("with space")]
    public async Task Bad_username_is_rejected(string username)
    {
        var response = await factory.CreateApiClient().PostAsJsonAsync("/auth/register",
            new { username, password = ApiClientExtensions.DefaultPassword });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_user_and_wrong_password_look_the_same()
    {
        var username = await factory.CreateApiClient().RegisterAndLogin();

        var unknown = await factory.CreateApiClient().PostAsJsonAsync("/auth/login",
            new { username = ApiClientExtensions.UniqueUsername("ghost"), password = "whatever-123" });
        var wrong = await factory.CreateApiClient().PostAsJsonAsync("/auth/login",
            new { username, password = "whatever-123" });

        Assert.Equal(unknown.StatusCode, wrong.StatusCode);
        Assert.Contains("User.FailedToLogin", await unknown.Content.ReadAsStringAsync());
        Assert.Contains("User.FailedToLogin", await wrong.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Site_admin_cannot_be_banned()
    {
        var admin = await factory.GetAdminClient();
        var adminId = (await admin.GetMe()).Id;
        // Even through the API; the admin can only be removed from config.
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsync($"/admin/users/{adminId}/ban", null)).StatusCode);
    }

    [Fact]
    public void Telegram_link_tokens_are_random_and_carry_no_user_id()
    {
        var userId = Guid.NewGuid();
        var a = TelegramLinkToken.Create(userId).Value!.Token;
        var b = TelegramLinkToken.Create(userId).Value!.Token;

        Assert.NotEqual(a, b);
        Assert.True(a.Length >= 32);
        Assert.Matches("^[A-Za-z0-9_-]+$", a);
        Assert.DoesNotContain(userId.ToString()[..4], a);
    }

    [Fact]
    public void Expired_telegram_token_can_be_refreshed_right_away()
    {
        var expired = TelegramLinkToken.Reconstitute(Guid.NewGuid(), "old", DateTime.UtcNow.AddSeconds(-1));
        Assert.False(expired.UpdateToken(expired).IsFailure);

        var fresh = TelegramLinkToken.Reconstitute(Guid.NewGuid(), "new", DateTime.UtcNow.AddMinutes(5));
        Assert.True(fresh.UpdateToken(fresh).IsFailure);
    }

    [Fact]
    public async Task Owner_deletes_group_with_its_tasks_member_cannot()
    {
        var owner = await factory.CreateApprovedClient();
        var groupId = await owner.CreateGroup("To delete");
        var g = $"/groups/{groupId}";
        await owner.PostAsJsonAsync($"{g}/tasks", new { title = "Gone soon", dueDate = DateTime.UtcNow.AddDays(1) });

        var invite = await (await owner.PostAsJsonAsync($"{g}/invites", new { })).Content.ReadFromJsonAsync<InviteCode>();
        var member = await factory.CreateApprovedClient();
        await member.PostAsJsonAsync("/groups/join", new { code = invite!.Code });

        Assert.Equal(HttpStatusCode.Forbidden, (await member.DeleteAsync(g)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.DeleteAsync(g)).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync(g)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await member.GetAsync($"{g}/tasks")).StatusCode);
        Assert.DoesNotContain((await member.GetFromJsonAsync<List<Group>>("/groups"))!, x => x.Id == groupId);
    }

    private record InviteCode(string Code);

    [Fact]
    public async Task Reads_have_their_own_larger_limit_and_writes_stay_limited()
    {
        await using var limited = factory.WithWebHostBuilder(b => b.UseSetting("RateLimiting:Enabled", "true"));
        var client = limited.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = true,
        });
        client.DefaultRequestHeaders.Add("X-Requested-With", "XMLHttpRequest");
        await client.RegisterAndLogin();
        var me = await client.GetMe();
        using (var scope = limited.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<music_time_manager.Persistence.Repositories.IUserRepository>()
                .UpdateStatus(me.Id, UserStatus.Approved, CancellationToken.None);

        // More reads than the old shared bucket (120) allowed: a busy screen must not hit 429.
        for (var i = 0; i < 200; i++)
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/auth/me")).StatusCode);

        // Writes use a separate, smaller bucket that reads did not drain.
        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 130; i++)
            statuses.Add((await client.PutAsync("/users/me/onboarding", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, statuses[0]);
        Assert.Contains(HttpStatusCode.TooManyRequests, statuses);
    }
}
