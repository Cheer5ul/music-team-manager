using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class TaskTests(ApiFactory factory)
{
    private record MeResponse(Guid Id, string Username);
    private record Named(Guid Id, string? Username, string? Title);
    private record ListedTask(Guid Id, List<Named> Assignees, List<Named> Subtasks);
    private record TaskItem(Guid Id, string Title, string? Description, string Status, Guid CreatedBy, bool IsOverdue);

    [Fact]
    public async Task Created_task_is_returned_by_list_and_details()
    {
        var client = await factory.CreateApprovedClient();
        var g = $"/groups/{await client.CreateGroup()}";
        var me = await client.GetFromJsonAsync<MeResponse>("/auth/me");
        var title = $"Mix {Guid.NewGuid():N}"[..20];

        var create = await client.PostAsJsonAsync($"{g}/tasks",
            new { title, dueDate = DateTime.UtcNow.AddDays(3), description = "First pass" });
        Assert.Equal(HttpStatusCode.OK, create.StatusCode);

        var mine = await client.GetFromJsonAsync<List<TaskItem>>($"{g}/tasks?createdBy={me!.Id}");
        var task = Assert.Single(mine!);
        Assert.Equal(title, task.Title);
        Assert.Equal("ToDo", task.Status);
        Assert.False(task.IsOverdue);

        var details = await client.GetFromJsonAsync<TaskItem>($"{g}/tasks/{task.Id}");
        Assert.Equal("First pass", details!.Description);

        // The list shows assignees and subtasks, not only the details view.
        await client.PutAsJsonAsync($"{g}/tasks/{task.Id}/assignees", new { userIds = new[] { me.Id } });
        await client.PostAsJsonAsync($"{g}/tasks/{task.Id}/subtasks", new { title = "Vocals" });
        var listed = (await client.GetFromJsonAsync<List<ListedTask>>($"{g}/tasks"))!.Single();
        Assert.Equal(me.Id, Assert.Single(listed.Assignees).Id);
        Assert.Equal("Vocals", Assert.Single(listed.Subtasks).Title);
    }

    [Fact]
    public async Task Task_without_assignees_is_created()
    {
        var client = await factory.CreateApprovedClient();
        var g = $"/groups/{await client.CreateGroup()}";

        var create = await client.PostAsJsonAsync($"{g}/tasks",
            new { title = "Nobody yet", dueDate = DateTime.UtcNow.AddDays(1), description = (string?)null });
        Assert.Equal(HttpStatusCode.OK, create.StatusCode);

        var listed = (await client.GetFromJsonAsync<List<ListedTask>>($"{g}/tasks"))!.Single();
        Assert.Empty(listed.Assignees);
        var details = await client.GetAsync($"{g}/tasks/{listed.Id}");
        Assert.Equal(HttpStatusCode.OK, details.StatusCode);
    }

    [Fact]
    public async Task Task_with_past_due_date_is_rejected()
    {
        var client = await factory.CreateApprovedClient();
        var g = $"/groups/{await client.CreateGroup()}";

        var create = await client.PostAsJsonAsync($"{g}/tasks",
            new { title = "Too late", dueDate = DateTime.UtcNow.AddDays(-1), description = (string?)null });

        Assert.Equal(HttpStatusCode.BadRequest, create.StatusCode);
    }

    [Fact]
    public async Task Status_update_and_delete_work()
    {
        var client = await factory.CreateApprovedClient();
        var g = $"/groups/{await client.CreateGroup()}";
        var me = await client.GetFromJsonAsync<MeResponse>("/auth/me");
        await client.PostAsJsonAsync($"{g}/tasks",
            new { title = "Record vocals", dueDate = DateTime.UtcNow.AddDays(2), description = (string?)null });
        var task = (await client.GetFromJsonAsync<List<TaskItem>>($"{g}/tasks?createdBy={me!.Id}"))!.Single();

        var status = await client.PatchAsync($"{g}/tasks/{task.Id}/status?status=Done", null);
        Assert.Equal(HttpStatusCode.OK, status.StatusCode);
        Assert.Equal("Done", (await client.GetFromJsonAsync<TaskItem>($"{g}/tasks/{task.Id}"))!.Status);

        var delete = await client.DeleteAsync($"{g}/tasks/{task.Id}");
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{g}/tasks/{task.Id}")).StatusCode);
    }
}
