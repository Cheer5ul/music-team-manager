using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using music_time_manager.Core.Models;
using Task = System.Threading.Tasks.Task;
using music_time_manager.Persistence;
using music_time_manager.Persistence.Entities;
using music_time_manager.Tests.Infrastructure;

namespace music_time_manager.Tests;

[Collection(ApiCollection.Name)]
public class LegacyMigrationTests(ApiFactory factory)
{
    private record Group(Guid Id, string Name, string Role);
    private record TaskItem(Guid Id, string Title);

    [Fact]
    public async Task Legacy_tasks_move_into_default_group_owned_by_admin_once()
    {
        var admin = await factory.GetAdminClient();
        var adminName = (await admin.GetMe()).Username;
        var oldUser = await factory.CreateApprovedClient();
        var oldUserId = (await oldUser.GetMe()).Id;

        var title = $"Legacy {Guid.NewGuid():N}"[..20];
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MusicTimeManagerDbContext>();
            db.Tasks.Add(new TaskEntity
            {
                Id = Guid.NewGuid(), Title = title, DueDate = DateTime.UtcNow.AddDays(3),
                CreatedAt = DateTime.UtcNow, CreatedBy = oldUserId, Status = Status.ToDo, GroupId = null
            });
            await db.SaveChangesAsync();

            Assert.Equal(0, await LegacyGroupMigration.RunAsync(db, "nobody-with-this-name"));
            Assert.True(await LegacyGroupMigration.RunAsync(db, adminName) >= 1);
            Assert.Equal(0, await LegacyGroupMigration.RunAsync(db, adminName));
            Assert.False(await db.Tasks.AnyAsync(t => t.GroupId == null));
        }

        var adminGroup = (await admin.GetFromJsonAsync<List<Group>>("/groups"))!
            .Single(g => g.Name == LegacyGroupMigration.DefaultGroupName);
        Assert.Equal("Owner", adminGroup.Role);

        var userGroup = (await oldUser.GetFromJsonAsync<List<Group>>("/groups"))!.Single(g => g.Id == adminGroup.Id);
        Assert.Equal("Member", userGroup.Role);
        var tasks = await oldUser.GetFromJsonAsync<List<TaskItem>>($"/groups/{adminGroup.Id}/tasks");
        Assert.Contains(tasks!, t => t.Title == title);
    }
}
