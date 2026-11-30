using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

/// <summary>
/// The main guarantee of groups: a member of group A cannot read, change or delete
/// anything in group B, even with known ids. Always 404, data untouched.
/// </summary>
[Collection(ApiCollection.Name)]
public class IsolationTests(ApiFactory factory)
{
    private record TaskItem(Guid Id, string Title, string Status, string? Description, List<Person> Assignees, List<SubtaskItem> Subtasks);
    private record SubtaskItem(Guid Id, string Title, string Status);
    private record Person(Guid Id, string Username);
    private record Stats(int CompletedCount, int MissedCount);

    private sealed record Setup(HttpClient Victim, Guid VictimId, string G, Guid TaskId, Guid SubtaskId,
        HttpClient Attacker, string AttackerG);

    private async Task<Setup> Arrange()
    {
        var victim = await factory.CreateApprovedClient();
        var victimId = (await victim.GetMe()).Id;
        var g = $"/groups/{await victim.CreateGroup("Victim band")}";
        await victim.PostAsJsonAsync($"{g}/tasks", new { title = "Secret master", dueDate = DateTime.UtcNow.AddDays(5), description = "keep" });
        var task = (await victim.GetFromJsonAsync<List<TaskItem>>($"{g}/tasks"))!.Single();
        await victim.PostAsJsonAsync($"{g}/tasks/{task.Id}/subtasks", new { title = "Stem export" });
        var subtask = (await victim.GetFromJsonAsync<TaskItem>($"{g}/tasks/{task.Id}"))!.Subtasks.Single();

        // Attacker is a legit member of their own group.
        var attacker = await factory.CreateApprovedClient();
        var attackerG = $"/groups/{await attacker.CreateGroup("Attacker band")}";
        return new Setup(victim, victimId, g, task.Id, subtask.Id, attacker, attackerG);
    }

    [Fact]
    public async Task Outsider_gets_404_on_every_endpoint_of_foreign_group()
    {
        var s = await Arrange();
        var a = s.Attacker;
        var future = DateTime.UtcNow.AddDays(9).ToString("O");

        var requests = new (string Name, Func<Task<HttpResponseMessage>> Send)[]
        {
            ("list tasks", () => a.GetAsync($"{s.G}/tasks")),
            ("get task", () => a.GetAsync($"{s.G}/tasks/{s.TaskId}")),
            ("create task", () => a.PostAsJsonAsync($"{s.G}/tasks", new { title = "x", dueDate = DateTime.UtcNow.AddDays(1) })),
            ("update task", () => a.PatchAsJsonAsync($"{s.G}/tasks/{s.TaskId}/", new { title = "hacked" })),
            ("task status", () => a.PatchAsync($"{s.G}/tasks/{s.TaskId}/status?status=Done", null)),
            ("task assignees", () => a.PutAsJsonAsync($"{s.G}/tasks/{s.TaskId}/assignees", new { userIds = new[] { s.VictimId } })),
            ("recreate task", () => a.PostAsync($"{s.G}/tasks/{s.TaskId}/recreate?dueDate={Uri.EscapeDataString(future)}", null)),
            ("delete task", () => a.DeleteAsync($"{s.G}/tasks/{s.TaskId}")),
            ("list subtasks", () => a.GetAsync($"{s.G}/subtasks")),
            ("create subtask", () => a.PostAsJsonAsync($"{s.G}/tasks/{s.TaskId}/subtasks", new { title = "x" })),
            ("rename subtask", () => a.PatchAsJsonAsync($"{s.G}/subtasks/{s.SubtaskId}", new { newTitle = "hacked" })),
            ("subtask status", () => a.PatchAsync($"{s.G}/subtasks/{s.SubtaskId}/status?status=Done", null)),
            ("subtask assignees", () => a.PutAsJsonAsync($"{s.G}/subtasks/{s.SubtaskId}/assignees", new { userIds = new[] { s.VictimId } })),
            ("delete subtask", () => a.DeleteAsync($"{s.G}/subtasks/{s.SubtaskId}")),
            ("member stats", () => a.GetAsync($"{s.G}/members/{s.VictimId}/stats")),
        };

        foreach (var (name, send) in requests)
            Assert.True((await send()).StatusCode == HttpStatusCode.NotFound, $"{name} did not return 404");

        // Nothing changed for the victim.
        var task = (await s.Victim.GetFromJsonAsync<TaskItem>($"{s.G}/tasks/{s.TaskId}"))!;
        Assert.Equal("Secret master", task.Title);
        Assert.Equal("ToDo", task.Status);
        Assert.Empty(task.Assignees);
        var subtask = Assert.Single(task.Subtasks);
        Assert.Equal("Stem export", subtask.Title);
        Assert.Single((await s.Victim.GetFromJsonAsync<List<TaskItem>>($"{s.G}/tasks"))!);

        // Control: the same routes work for a member, so the 404s above are not route typos.
        var v = s.Victim;
        var controls = new (string Name, Func<Task<HttpResponseMessage>> Send)[]
        {
            ("update task", () => v.PatchAsJsonAsync($"{s.G}/tasks/{s.TaskId}/", new { title = "Renamed" })),
            ("task status", () => v.PatchAsync($"{s.G}/tasks/{s.TaskId}/status?status=InProgress", null)),
            ("task assignees", () => v.PutAsJsonAsync($"{s.G}/tasks/{s.TaskId}/assignees", new { userIds = new[] { s.VictimId } })),
            ("recreate task", () => v.PostAsync($"{s.G}/tasks/{s.TaskId}/recreate?dueDate={Uri.EscapeDataString(future)}", null)),
            ("list subtasks", () => v.GetAsync($"{s.G}/subtasks")),
            ("rename subtask", () => v.PatchAsJsonAsync($"{s.G}/subtasks/{s.SubtaskId}", new { newTitle = "Stems v2" })),
            ("subtask status", () => v.PatchAsync($"{s.G}/subtasks/{s.SubtaskId}/status?status=Done", null)),
            ("subtask assignees", () => v.PutAsJsonAsync($"{s.G}/subtasks/{s.SubtaskId}/assignees", new { userIds = new[] { s.VictimId } })),
            ("member stats", () => v.GetAsync($"{s.G}/members/{s.VictimId}/stats")),
            ("delete subtask", () => v.DeleteAsync($"{s.G}/subtasks/{s.SubtaskId}")),
        };
        foreach (var (name, send) in controls)
        {
            var response = await send();
            Assert.True(response.StatusCode == HttpStatusCode.OK, $"control {name}: {(int)response.StatusCode}");
        }
    }

    [Fact]
    public async Task Foreign_ids_through_own_group_route_are_not_found()
    {
        var s = await Arrange();
        var a = s.Attacker;
        var own = s.AttackerG;

        Assert.Equal(HttpStatusCode.NotFound, (await a.GetAsync($"{own}/tasks/{s.TaskId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.PatchAsJsonAsync($"{own}/tasks/{s.TaskId}/", new { title = "hacked" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.PatchAsync($"{own}/tasks/{s.TaskId}/status?status=Done", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.DeleteAsync($"{own}/tasks/{s.TaskId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.PostAsJsonAsync($"{own}/tasks/{s.TaskId}/subtasks", new { title = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.PatchAsJsonAsync($"{own}/subtasks/{s.SubtaskId}", new { newTitle = "hacked" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.PatchAsync($"{own}/subtasks/{s.SubtaskId}/status?status=Done", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.DeleteAsync($"{own}/subtasks/{s.SubtaskId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await a.GetAsync($"{own}/members/{s.VictimId}/stats")).StatusCode);

        Assert.Empty((await a.GetFromJsonAsync<List<TaskItem>>($"{own}/tasks"))!);
        Assert.Empty((await a.GetFromJsonAsync<List<SubtaskItem>>($"{own}/subtasks"))!);

        var task = (await s.Victim.GetFromJsonAsync<TaskItem>($"{s.G}/tasks/{s.TaskId}"))!;
        Assert.Equal("Secret master", task.Title);
        Assert.Single(task.Subtasks);
    }

    [Fact]
    public async Task Only_group_members_can_be_assigned()
    {
        var s = await Arrange();
        var attackerId = (await s.Attacker.GetMe()).Id;

        var assign = await s.Victim.PutAsJsonAsync($"{s.G}/tasks/{s.TaskId}/assignees", new { userIds = new[] { attackerId } });
        Assert.Equal(HttpStatusCode.BadRequest, assign.StatusCode);
        Assert.Contains("Task.AssigneeNotInGroup", await assign.Content.ReadAsStringAsync());

        var assignSub = await s.Victim.PutAsJsonAsync($"{s.G}/subtasks/{s.SubtaskId}/assignees", new { userIds = new[] { attackerId } });
        Assert.Equal(HttpStatusCode.BadRequest, assignSub.StatusCode);

        Assert.Equal(HttpStatusCode.OK,
            (await s.Victim.PutAsJsonAsync($"{s.G}/tasks/{s.TaskId}/assignees", new { userIds = new[] { s.VictimId } })).StatusCode);
    }

    [Fact]
    public async Task Removed_member_loses_access_and_assignments()
    {
        var s = await Arrange();
        var groupId = s.G.Split('/').Last();
        var invite = await (await s.Victim.PostAsJsonAsync($"{s.G}/invites", new { })).Content.ReadFromJsonAsync<InviteCode>();
        var guest = await factory.CreateApprovedClient();
        Assert.Equal(HttpStatusCode.OK, (await guest.PostAsJsonAsync("/groups/join", new { code = invite!.Code })).StatusCode);
        var guestId = (await guest.GetMe()).Id;

        await s.Victim.PutAsJsonAsync($"{s.G}/tasks/{s.TaskId}/assignees", new { userIds = new[] { s.VictimId, guestId } });
        Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync($"{s.G}/tasks/{s.TaskId}")).StatusCode);
        var stats = await guest.GetFromJsonAsync<Stats>($"{s.G}/members/{guestId}/stats");
        Assert.NotNull(stats);

        Assert.Equal(HttpStatusCode.OK, (await s.Victim.DeleteAsync($"/groups/{groupId}/members/{guestId}")).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync($"{s.G}/tasks/{s.TaskId}")).StatusCode);
        var task = (await s.Victim.GetFromJsonAsync<TaskItem>($"{s.G}/tasks/{s.TaskId}"))!;
        Assert.Equal([s.VictimId], task.Assignees.Select(p => p.Id));
    }

    private record InviteCode(string Code);
}
