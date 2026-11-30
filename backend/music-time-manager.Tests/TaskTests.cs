using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class TaskTests(ApiFactory factory)
{
    private record MeResponse(Guid Id, string Username);
    private record TaskItem(Guid Id, string Title, string? Description, string Status, Guid CreatedBy, bool IsOverdue);

    [Fact]
    public async Task Created_task_is_returned_by_list_and_details()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();
        var me = await client.GetFromJsonAsync<MeResponse>("/auth/me");
        var title = $"Mix {Guid.NewGuid():N}"[..20];

        var create = await client.PostAsJsonAsync("/tasks",
            new { title, dueDate = DateTime.UtcNow.AddDays(3), description = "First pass" });
        Assert.Equal(HttpStatusCode.OK, create.StatusCode);

        var mine = await client.GetFromJsonAsync<List<TaskItem>>($"/tasks?createdBy={me!.Id}");
        var task = Assert.Single(mine!);
        Assert.Equal(title, task.Title);
        Assert.Equal("ToDo", task.Status);
        Assert.False(task.IsOverdue);

        var details = await client.GetFromJsonAsync<TaskItem>($"/tasks/{task.Id}");
        Assert.Equal("First pass", details!.Description);
    }

    [Fact]
    public async Task Task_with_past_due_date_is_rejected()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();

        var create = await client.PostAsJsonAsync("/tasks",
            new { title = "Too late", dueDate = DateTime.UtcNow.AddDays(-1), description = (string?)null });

        Assert.Equal(HttpStatusCode.BadRequest, create.StatusCode);
    }

    [Fact]
    public async Task Status_update_and_delete_work()
    {
        var client = factory.CreateApiClient();
        await client.RegisterAndLogin();
        var me = await client.GetFromJsonAsync<MeResponse>("/auth/me");
        await client.PostAsJsonAsync("/tasks",
            new { title = "Record vocals", dueDate = DateTime.UtcNow.AddDays(2), description = (string?)null });
        var task = (await client.GetFromJsonAsync<List<TaskItem>>($"/tasks?createdBy={me!.Id}"))!.Single();

        var status = await client.PatchAsync($"/tasks/{task.Id}/status?status=Done", null);
        Assert.Equal(HttpStatusCode.OK, status.StatusCode);
        Assert.Equal("Done", (await client.GetFromJsonAsync<TaskItem>($"/tasks/{task.Id}"))!.Status);

        var delete = await client.DeleteAsync($"/tasks/{task.Id}");
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/tasks/{task.Id}")).StatusCode);
    }
}
