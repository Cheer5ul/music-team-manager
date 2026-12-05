using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class GroupTests(ApiFactory factory)
{
    private record Group(Guid Id, string Name, string Role, int MemberCount);
    private record Member(Guid UserId, string Username, string Role);
    private record Invite(Guid Id, string Code, DateTime ExpiresAt, int? MaxUses, int UsedCount);

    private static async Task<Group> CreateGroup(HttpClient client, string name = "Band")
    {
        var response = await client.PostAsJsonAsync("/groups", new { name });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<Group>())!;
    }

    private static async Task<Invite> CreateInvite(HttpClient client, Guid groupId, object? body = null)
    {
        var response = await client.PostAsJsonAsync($"/groups/{groupId}/invites", body ?? new { });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<Invite>())!;
    }

    [Fact]
    public async Task Full_cycle_create_invite_join_remove()
    {
        var owner = await factory.CreateApprovedClient();
        var group = await CreateGroup(owner, "  Night Drive  ");
        Assert.Equal("Night Drive", group.Name);
        Assert.Equal("Owner", group.Role);
        Assert.Equal(1, group.MemberCount);

        var invite = await CreateInvite(owner, group.Id);
        Assert.Matches("^[A-Z2-9]{4}-[A-Z2-9]{4}$", invite.Code);

        // Typed sloppily: lower case, no dash.
        var guest = await factory.CreateApprovedClient();
        var join = await guest.PostAsJsonAsync("/groups/join", new { code = invite.Code.Replace("-", "").ToLowerInvariant() });
        Assert.Equal(HttpStatusCode.OK, join.StatusCode);
        var joined = (await join.Content.ReadFromJsonAsync<Group>())!;
        Assert.Equal("Member", joined.Role);
        Assert.Equal(2, joined.MemberCount);

        var guestMe = await guest.GetMe();
        var members = await owner.GetFromJsonAsync<List<Member>>($"/groups/{group.Id}/members");
        Assert.Equal(["Owner", "Member"], members!.Select(m => m.Role));

        Assert.Equal(HttpStatusCode.OK, (await owner.DeleteAsync($"/groups/{group.Id}/members/{guestMe.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync($"/groups/{group.Id}")).StatusCode);
        Assert.Empty((await guest.GetFromJsonAsync<List<Group>>("/groups"))!);
    }

    [Fact]
    public async Task Outsider_sees_not_found_and_member_cannot_manage()
    {
        var owner = await factory.CreateApprovedClient();
        var group = await CreateGroup(owner);
        var outsider = await factory.CreateApprovedClient();

        Assert.Equal(HttpStatusCode.NotFound, (await outsider.GetAsync($"/groups/{group.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await outsider.GetAsync($"/groups/{group.Id}/members")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await outsider.PostAsJsonAsync($"/groups/{group.Id}/invites", new { })).StatusCode);

        var invite = await CreateInvite(owner, group.Id);
        await outsider.PostAsJsonAsync("/groups/join", new { code = invite.Code });

        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.PostAsJsonAsync($"/groups/{group.Id}/invites", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.PatchAsJsonAsync($"/groups/{group.Id}", new { name = "Mine" })).StatusCode);
        var ownerMe = await owner.GetMe();
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.DeleteAsync($"/groups/{group.Id}/members/{ownerMe.Id}")).StatusCode);
    }

    [Fact]
    public async Task Member_can_leave_but_last_owner_cannot()
    {
        var owner = await factory.CreateApprovedClient();
        var group = await CreateGroup(owner);
        var member = await factory.CreateApprovedClient();
        await member.PostAsJsonAsync("/groups/join", new { code = (await CreateInvite(owner, group.Id)).Code });

        var memberMe = await member.GetMe();
        Assert.Equal(HttpStatusCode.OK, (await member.DeleteAsync($"/groups/{group.Id}/members/{memberMe.Id}")).StatusCode);

        var ownerMe = await owner.GetMe();
        Assert.Equal(HttpStatusCode.UnprocessableEntity,
            (await owner.DeleteAsync($"/groups/{group.Id}/members/{ownerMe.Id}")).StatusCode);
    }

    [Fact]
    public async Task Invalid_codes_are_rejected_with_one_error()
    {
        var owner = await factory.CreateApprovedClient();
        var group = await CreateGroup(owner);
        var guest = await factory.CreateApprovedClient();

        // Unknown code.
        var unknown = await guest.PostAsJsonAsync("/groups/join", new { code = "ZZZZ-ZZZZ" });
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);
        Assert.Contains("Group.InvalidInviteCode", await unknown.Content.ReadAsStringAsync());

        // Revoked code.
        var revoked = await CreateInvite(owner, group.Id);
        Assert.Equal(HttpStatusCode.OK, (await owner.DeleteAsync($"/groups/{group.Id}/invites/{revoked.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostAsJsonAsync("/groups/join", new { code = revoked.Code })).StatusCode);
        Assert.DoesNotContain((await owner.GetFromJsonAsync<List<Invite>>($"/groups/{group.Id}/invites"))!, i => i.Id == revoked.Id);

        // Single-use code: second person is turned away.
        var single = await CreateInvite(owner, group.Id, new { maxUses = 1 });
        Assert.Equal(HttpStatusCode.OK, (await guest.PostAsJsonAsync("/groups/join", new { code = single.Code })).StatusCode);
        var late = await factory.CreateApprovedClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await late.PostAsJsonAsync("/groups/join", new { code = single.Code })).StatusCode);

        // Joining twice is a conflict, not a silent success.
        var reusable = await CreateInvite(owner, group.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await guest.PostAsJsonAsync("/groups/join", new { code = reusable.Code })).StatusCode);
    }

    [Fact]
    public async Task Pending_user_cannot_join_or_create_groups()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();

        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/groups", new { name = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/groups/join", new { code = "ABCD-EFGH" })).StatusCode);
    }

    [Fact]
    public async Task Rename_validates_name()
    {
        var owner = await factory.CreateApprovedClient();
        var group = await CreateGroup(owner);

        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PatchAsJsonAsync($"/groups/{group.Id}", new { name = " " })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PatchAsJsonAsync($"/groups/{group.Id}", new { name = "Renamed" })).StatusCode);
        Assert.Equal("Renamed", (await owner.GetFromJsonAsync<Group>($"/groups/{group.Id}"))!.Name);
    }
}
