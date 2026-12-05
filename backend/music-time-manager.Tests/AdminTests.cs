using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class AdminTests(ApiFactory factory)
{
    private record AdminUser(Guid Id, string Username, string Status, bool IsSiteAdmin, DateTime CreatedAt);

    [Fact]
    public async Task New_user_is_pending_and_cannot_use_the_app()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();

        var me = await client.GetMe();
        Assert.Equal("Pending", me.Status);
        Assert.False(me.IsSiteAdmin);

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/groups")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/users/" + me.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/auth/logout", null)).StatusCode);
    }

    [Fact]
    public async Task Admin_sees_pending_user_and_approval_opens_access()
    {
        var client = factory.CreateApiClient();
        var username = await client.RegisterAndLogin();
        var admin = await factory.GetAdminClient();

        var pending = await admin.GetFromJsonAsync<List<AdminUser>>("/admin/users?status=Pending");
        var user = Assert.Single(pending!, u => u.Username == username);

        Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync($"/admin/users/{user.Id}/approve", null)).StatusCode);

        Assert.Equal("Approved", (await client.GetMe()).Status);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/groups")).StatusCode);
        var stillPending = await admin.GetFromJsonAsync<List<AdminUser>>("/admin/users?status=Pending");
        Assert.DoesNotContain(stillPending!, u => u.Id == user.Id);
    }

    [Fact]
    public async Task Non_admin_gets_forbidden_on_admin_endpoints()
    {
        var client = await factory.CreateApprovedClient();
        var me = await client.GetMe();

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/admin/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/admin/users/{me.Id}/approve", null)).StatusCode);
    }

    [Fact]
    public async Task Ban_applies_immediately_and_blocks_login()
    {
        var client = await factory.CreateApprovedClient();
        var me = await client.GetMe();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/groups")).StatusCode);

        var admin = await factory.GetAdminClient();
        Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync($"/admin/users/{me.Id}/ban", null)).StatusCode);

        // Same cookie, no re-login: access is gone.
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/groups")).StatusCode);

        var relogin = await factory.CreateApiClient().PostAsJsonAsync("/auth/login",
            new { username = me.Username, password = ApiClientExtensions.DefaultPassword });
        Assert.Equal(HttpStatusCode.Forbidden, relogin.StatusCode);
    }

    [Fact]
    public async Task Rejected_user_cannot_log_in()
    {
        var client = factory.CreateApiClient();
        var username = await client.RegisterAndLogin();
        var me = await client.GetMe();
        var admin = await factory.GetAdminClient();

        Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync($"/admin/users/{me.Id}/reject", null)).StatusCode);

        var login = await factory.CreateApiClient().PostAsJsonAsync("/auth/login",
            new { username, password = ApiClientExtensions.DefaultPassword });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
    }

    [Fact]
    public async Task Admin_cannot_change_own_status()
    {
        var admin = await factory.GetAdminClient();
        var me = await admin.GetMe();
        Assert.True(me.IsSiteAdmin);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsync($"/admin/users/{me.Id}/ban", null)).StatusCode);
    }
}
