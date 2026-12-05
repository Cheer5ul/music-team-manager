using Microsoft.EntityFrameworkCore;
using music_time_manager.Core.Models;
using music_time_manager.Persistence.Entities;

namespace music_time_manager.Persistence;

/// <summary>
/// One-time move of tasks created before groups existed into a default group.
/// Runs at startup, does nothing once no task is left without a group.
/// Code, not an EF migration: the owner is the admin from config, which migrations cannot read.
/// </summary>
public static class LegacyGroupMigration
{
    public const string DefaultGroupName = "Main";

    /// <returns>Number of tasks moved; 0 when there was nothing to move or no admin to own the group.</returns>
    public static async Task<int> RunAsync(MusicTimeManagerDbContext db, string? adminUsername, CancellationToken ct = default)
    {
        if (!await db.Tasks.AnyAsync(t => t.GroupId == null, ct)) return 0;
        if (string.IsNullOrWhiteSpace(adminUsername)) return 0;

        var admin = await db.Users.Where(u => u.UserName == adminUsername && u.IsSiteAdmin)
            .Select(u => new { u.Id }).SingleOrDefaultAsync(ct);
        if (admin is null) return 0;

        var moved = 0;
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var now = DateTime.UtcNow;
            var groupId = Guid.NewGuid();

            // Everyone who already used the app keeps seeing the shared tasks.
            var memberIds = await db.Users
                .Where(u => u.Status == UserStatus.Approved && u.Id != admin.Id)
                .Select(u => u.Id)
                .ToListAsync(ct);

            db.Groups.Add(new GroupEntity
            {
                Id = groupId,
                Name = DefaultGroupName,
                CreatedBy = admin.Id,
                CreatedAt = now,
                Members = memberIds
                    .Select(id => new GroupMemberEntity { UserId = id, Role = GroupRole.Member, JoinedAt = now })
                    .Append(new GroupMemberEntity { UserId = admin.Id, Role = GroupRole.Owner, JoinedAt = now })
                    .ToList()
            });
            await db.SaveChangesAsync(ct);

            moved = await db.Tasks.Where(t => t.GroupId == null)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.GroupId, groupId), ct);

            await transaction.CommitAsync(ct);
        });
        return moved;
    }
}
