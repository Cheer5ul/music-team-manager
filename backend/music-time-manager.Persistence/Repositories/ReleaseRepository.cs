using Microsoft.EntityFrameworkCore;
using music_time_manager.Core.Interfaces;
using music_time_manager.Core.Models;
using music_time_manager.Persistence.Entities;
using Task = System.Threading.Tasks.Task;

namespace music_time_manager.Persistence.Repositories;

public class ReleaseRepository(MusicTimeManagerDbContext db) : IReleaseRepository
{
    public Task<List<ReleaseSummary>> GetForGroup(Guid groupId, CancellationToken ct) =>
        db.Releases.AsNoTracking()
            .Where(r => r.GroupId == groupId)
            .OrderBy(r => r.ReleaseDate)
            .Select(r => new ReleaseSummary(r.Id, r.Title, r.ReleaseDate,
                r.Steps.Count, r.Steps.Count(s => s.Status == Status.Done)))
            .ToListAsync(ct);

    public Task<List<MyRelease>> GetForUser(Guid userId, CancellationToken ct) =>
        db.Releases.AsNoTracking()
            .Where(r => r.Group.Members.Any(m => m.UserId == userId))
            .OrderBy(r => r.ReleaseDate)
            .Select(r => new MyRelease(r.Id, r.Title, r.ReleaseDate,
                r.Steps.Count, r.Steps.Count(s => s.Status == Status.Done),
                r.GroupId, r.Group.Name, r.Group.IsPersonal,
                db.Tracks.Count(t => t.ReleaseId == r.Id),
                // Same rule as a track's open count: unresolved root notes; praise is never "open".
                db.TrackComments.Count(c => c.Version.Track.ReleaseId == r.Id && c.ParentId == null
                                            && c.Kind == CommentKind.Note && !c.Resolved)))
            .ToListAsync(ct);

    public async Task<ReleaseDetails?> Get(Guid groupId, Guid releaseId, CancellationToken ct)
    {
        var release = await db.Releases.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == releaseId && r.GroupId == groupId, ct);
        if (release is null) return null;

        var steps = await db.Tasks.AsNoTracking()
            .Where(t => t.ReleaseId == releaseId && t.GroupId == groupId)
            .OrderBy(t => t.ReleasePosition).ThenBy(t => t.DueDate)
            .Select(t => new ReleaseStep(t.Id, t.Title, t.DueDate, t.Status == Status.Done, t.ReleasePosition ?? 0))
            .ToListAsync(ct);

        return new ReleaseDetails(release.Id, release.Title, release.ReleaseDate, steps);
    }

    public Task<bool> Exists(Guid groupId, Guid releaseId, CancellationToken ct) =>
        db.Releases.AnyAsync(r => r.Id == releaseId && r.GroupId == groupId, ct);

    public Task<int> CountSteps(Guid groupId, Guid releaseId, CancellationToken ct) =>
        db.Tasks.CountAsync(t => t.ReleaseId == releaseId && t.GroupId == groupId, ct);

    public async Task Create(Guid groupId, Guid releaseId, string title, DateTime releaseDate, Guid createdBy,
        IReadOnlyList<NewReleaseStep> steps, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var release = new ReleaseEntity
        {
            Id = releaseId, GroupId = groupId, Title = title, ReleaseDate = releaseDate,
            CreatedBy = createdBy, CreatedAt = now,
        };
        db.Releases.Add(release);
        for (var i = 0; i < steps.Count; i++)
            db.Tasks.Add(NewStepEntity(groupId, releaseId, Guid.NewGuid(), steps[i], i, createdBy, now));

        // One SaveChanges is one transaction: the release never exists without its steps.
        await db.SaveChangesAsync(ct);
    }

    public async Task Update(Guid groupId, Guid releaseId, string? title, DateTime? releaseDate, CancellationToken ct)
    {
        var release = await db.Releases.FirstAsync(r => r.Id == releaseId && r.GroupId == groupId, ct);
        if (title is not null) release.Title = title;
        if (releaseDate is { } date && date != release.ReleaseDate)
        {
            var delta = date - release.ReleaseDate;
            release.ReleaseDate = date;
            var open = await db.Tasks
                .Where(t => t.ReleaseId == releaseId && t.GroupId == groupId && t.Status != Status.Done)
                .ToListAsync(ct);
            foreach (var step in open) step.DueDate += delta;
        }
        await db.SaveChangesAsync(ct);
    }

    public Task Delete(Guid groupId, Guid releaseId, CancellationToken ct) =>
        // Steps go with it: Tasks.ReleaseId cascades on delete.
        db.Releases.Where(r => r.Id == releaseId && r.GroupId == groupId).ExecuteDeleteAsync(ct);

    public async Task AddStep(Guid groupId, Guid releaseId, Guid stepId, NewReleaseStep step, Guid createdBy,
        CancellationToken ct)
    {
        var last = await db.Tasks
            .Where(t => t.ReleaseId == releaseId && t.GroupId == groupId)
            .MaxAsync(t => t.ReleasePosition, ct) ?? -1;
        db.Tasks.Add(NewStepEntity(groupId, releaseId, stepId, step, last + 1, createdBy, DateTime.UtcNow));
        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> UpdateStep(Guid groupId, Guid releaseId, Guid stepId, string? title, DateTime? dueDate,
        bool? done, CancellationToken ct)
    {
        var step = await db.Tasks.FirstOrDefaultAsync(
            t => t.Id == stepId && t.ReleaseId == releaseId && t.GroupId == groupId, ct);
        if (step is null) return false;
        if (title is not null) step.Title = title;
        if (dueDate is not null) step.DueDate = dueDate.Value;
        if (done is not null) step.Status = done.Value ? Status.Done : Status.ToDo;
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> DeleteStep(Guid groupId, Guid releaseId, Guid stepId, CancellationToken ct) =>
        await db.Tasks
            .Where(t => t.Id == stepId && t.ReleaseId == releaseId && t.GroupId == groupId)
            .ExecuteDeleteAsync(ct) > 0;

    public async Task<bool> ReorderSteps(Guid groupId, Guid releaseId, IReadOnlyList<Guid> stepIds, CancellationToken ct)
    {
        var steps = await db.Tasks
            .Where(t => t.ReleaseId == releaseId && t.GroupId == groupId)
            .ToListAsync(ct);
        if (steps.Count != stepIds.Count || stepIds.Distinct().Count() != stepIds.Count) return false;

        var byId = steps.ToDictionary(s => s.Id);
        for (var i = 0; i < stepIds.Count; i++)
        {
            if (!byId.TryGetValue(stepIds[i], out var step)) return false;
            step.ReleasePosition = i;
        }
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static TaskEntity NewStepEntity(Guid groupId, Guid releaseId, Guid id, NewReleaseStep step, int position,
        Guid createdBy, DateTime now) => new()
    {
        Id = id,
        Title = step.Title,
        DueDate = step.DueDate,
        CreatedAt = now,
        CreatedBy = createdBy,
        Status = Status.ToDo,
        GroupId = groupId,
        ReleaseId = releaseId,
        ReleasePosition = position,
        // The person who plans the release owns its steps until someone else is assigned.
        TaskAssignees = [new TaskAssigneeEntity { TaskId = id, UserId = createdBy }],
    };
}
