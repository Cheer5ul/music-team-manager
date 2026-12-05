using System.Net;
using System.Net.Http.Json;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class ReleaseTests(ApiFactory factory)
{
    private record Created(Guid Id);
    private record Summary(Guid Id, string Title, DateTime ReleaseDate, int StepCount, int DoneCount);
    private record Step(Guid Id, string Title, DateTime DueDate, bool Done, int Position);
    private record Details(Guid Id, string Title, DateTime ReleaseDate, List<Step> Steps);
    private record TaskItem(Guid Id, string Title, Guid? ReleaseId, string? ReleaseTitle);
    private record Personal(Guid GroupId);
    private record Mine(Guid Id, string Title, Guid GroupId, string GroupName, bool IsPersonal,
        int StepCount, int TrackCount, int OpenNotes);

    private static readonly DateTime Release = DateTime.UtcNow.Date.AddDays(40).AddHours(15);

    private static async Task<(string g, Guid id)> CreateRelease(HttpClient client, string title = "Night drive")
    {
        var g = $"/groups/{await client.CreateGroup()}";
        var response = await client.PostAsJsonAsync($"{g}/releases", new
        {
            title,
            releaseDate = Release,
            steps = new[]
            {
                // The first step lies in the past: work done before the release was planned.
                new { title = "Beat", dueDate = Release.AddDays(-56) },
                new { title = "Recording", dueDate = Release.AddDays(-14) },
                new { title = "Release", dueDate = Release },
            },
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (g, (await response.Content.ReadFromJsonAsync<Created>())!.Id);
    }

    [Fact]
    public async Task Created_release_lists_its_steps_and_they_show_up_as_my_tasks()
    {
        var client = await factory.CreateApprovedClient();
        var (g, id) = await CreateRelease(client);

        var list = await client.GetFromJsonAsync<List<Summary>>($"{g}/releases");
        var summary = Assert.Single(list!);
        Assert.Equal((3, 0), (summary.StepCount, summary.DoneCount));

        var details = await client.GetFromJsonAsync<Details>($"{g}/releases/{id}");
        Assert.Equal(["Beat", "Recording", "Release"], details!.Steps.Select(s => s.Title));

        // Steps are tasks assigned to the creator, linked back to the release.
        var mine = await client.GetFromJsonAsync<List<TaskItem>>("/me/tasks?assignedOnly=true");
        Assert.Equal(3, mine!.Count(t => t.ReleaseId == id && t.ReleaseTitle == "Night drive"));
    }

    [Fact]
    public async Task Moving_the_release_shifts_only_unfinished_steps()
    {
        var client = await factory.CreateApprovedClient();
        var (g, id) = await CreateRelease(client);
        var before = (await client.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps;
        await client.PatchAsJsonAsync($"{g}/releases/{id}/steps/{before[0].Id}", new { done = true });

        var move = await client.PatchAsJsonAsync($"{g}/releases/{id}", new { releaseDate = Release.AddDays(7), title = "Night drive II" });
        Assert.Equal(HttpStatusCode.OK, move.StatusCode);

        var after = (await client.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!;
        Assert.Equal("Night drive II", after.Title);
        Assert.Equal(before[0].DueDate, after.Steps[0].DueDate);
        Assert.Equal(before[1].DueDate.AddDays(7), after.Steps[1].DueDate);
        Assert.Equal(before[2].DueDate.AddDays(7), after.Steps[2].DueDate);
    }

    [Fact]
    public async Task Steps_can_be_added_edited_reordered_and_deleted()
    {
        var client = await factory.CreateApprovedClient();
        var (g, id) = await CreateRelease(client);

        var add = await client.PostAsJsonAsync($"{g}/releases/{id}/steps", new { title = "Cover", dueDate = Release.AddDays(-7) });
        var cover = (await add.Content.ReadFromJsonAsync<Created>())!.Id;
        var steps = (await client.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps;
        Assert.Equal("Cover", steps[^1].Title);

        var past = DateTime.UtcNow.AddDays(-3);
        var edit = await client.PatchAsJsonAsync($"{g}/releases/{id}/steps/{cover}", new { title = "Artwork", dueDate = past, done = true });
        Assert.Equal(HttpStatusCode.OK, edit.StatusCode);

        var order = new[] { cover, steps[0].Id, steps[1].Id, steps[2].Id };
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"{g}/releases/{id}/steps/order", new { stepIds = order })).StatusCode);
        var reordered = (await client.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps;
        Assert.Equal(order, reordered.Select(s => s.Id));
        Assert.True(reordered[0].Done);
        Assert.Equal("Artwork", reordered[0].Title);

        // An order that leaves a step out is refused.
        var partial = await client.PutAsJsonAsync($"{g}/releases/{id}/steps/order", new { stepIds = order[..2] });
        Assert.Equal(HttpStatusCode.BadRequest, partial.StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.DeleteAsync($"{g}/releases/{id}/steps/{cover}")).StatusCode);
        Assert.Equal(3, (await client.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps.Count);
    }

    [Fact]
    public async Task Deleting_a_release_removes_its_steps()
    {
        var client = await factory.CreateApprovedClient();
        var (g, id) = await CreateRelease(client);

        Assert.Equal(HttpStatusCode.OK, (await client.DeleteAsync($"{g}/releases/{id}")).StatusCode);

        Assert.Empty((await client.GetFromJsonAsync<List<Summary>>($"{g}/releases"))!);
        Assert.Empty((await client.GetFromJsonAsync<List<TaskItem>>($"{g}/tasks"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{g}/releases/{id}")).StatusCode);
    }

    [Fact]
    public async Task Invalid_release_is_rejected()
    {
        var client = await factory.CreateApprovedClient();
        var g = $"/groups/{await client.CreateGroup()}";

        var noTitle = await client.PostAsJsonAsync($"{g}/releases", new { title = " ", releaseDate = Release });
        var farAway = await client.PostAsJsonAsync($"{g}/releases", new { title = "Later", releaseDate = DateTime.UtcNow.AddYears(5) });

        Assert.Equal(HttpStatusCode.BadRequest, noTitle.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, farAway.StatusCode);
    }

    [Fact]
    public async Task Other_projects_cannot_see_or_change_a_release()
    {
        var owner = await factory.CreateApprovedClient();
        var (g, id) = await CreateRelease(owner);
        var step = (await owner.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps[0].Id;

        var stranger = await factory.CreateApprovedClient();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"{g}/releases/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"{g}/releases/{id}")).StatusCode);

        // A step is only reachable through its own release in its own project.
        var (otherG, otherId) = await CreateRelease(stranger);
        var viaOther = await stranger.PatchAsJsonAsync($"{otherG}/releases/{otherId}/steps/{step}", new { done = true });
        Assert.Equal(HttpStatusCode.NotFound, viaOther.StatusCode);
        Assert.False((await owner.GetFromJsonAsync<Details>($"{g}/releases/{id}"))!.Steps[0].Done);
    }

    [Fact]
    public async Task Releases_page_lists_personal_and_project_releases_of_the_caller_only()
    {
        var client = await factory.CreateApprovedClient();
        var (projectG, projectId) = await CreateRelease(client, "Band EP");
        var personal = (await client.GetFromJsonAsync<Personal>("/me/personal"))!.GroupId;
        var create = await client.PostAsJsonAsync($"/groups/{personal}/releases", new
        {
            title = "Solo single",
            releaseDate = Release.AddDays(-10),
            steps = new[] { new { title = "Mix", dueDate = Release.AddDays(-20) } },
        });
        Assert.Equal(HttpStatusCode.OK, create.StatusCode);
        var soloId = (await create.Content.ReadFromJsonAsync<Created>())!.Id;
        // Tracks work in the personal space as in a project.
        var track = await client.PostAsJsonAsync($"/groups/{personal}/releases/{soloId}/tracks", new { title = "Intro" });
        Assert.Equal(HttpStatusCode.OK, track.StatusCode);

        var list = (await client.GetFromJsonAsync<List<Mine>>("/me/releases"))!;
        Assert.Equal(["Solo single", "Band EP"], list.Select(r => r.Title)); // soonest first
        Assert.Equal((personal, true, 1, 1, 0), (list[0].GroupId, list[0].IsPersonal, list[0].StepCount, list[0].TrackCount, list[0].OpenNotes));
        Assert.Equal((Guid.Parse(projectG.Split('/')[^1]), false, 0), (list[1].GroupId, list[1].IsPersonal, list[1].TrackCount));
        Assert.Equal(projectId, list[1].Id);

        // Personal steps are the caller's own tasks.
        var mine = await client.GetFromJsonAsync<List<TaskItem>>("/me/tasks");
        Assert.Contains(mine!, t => t.ReleaseId == soloId);

        var stranger = await factory.CreateApprovedClient();
        Assert.Empty((await stranger.GetFromJsonAsync<List<Mine>>("/me/releases"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/groups/{personal}/releases/{soloId}")).StatusCode);
    }
}
