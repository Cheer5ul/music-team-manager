using music_time_manager.Core.Models;
using Task = System.Threading.Tasks.Task;

namespace music_time_manager.Core.Interfaces;

/// <remarks>
/// Isolation: every method takes the groupId; a release or step of another group is never read or changed.
/// </remarks>
public interface IReleaseRepository
{
    Task<List<ReleaseSummary>> GetForGroup(Guid groupId, CancellationToken ct);
    /// <summary>Releases of every group the user belongs to, the personal one included.</summary>
    Task<List<MyRelease>> GetForUser(Guid userId, CancellationToken ct);
    Task<ReleaseDetails?> Get(Guid groupId, Guid releaseId, CancellationToken ct);
    Task<bool> Exists(Guid groupId, Guid releaseId, CancellationToken ct);
    Task<int> CountSteps(Guid groupId, Guid releaseId, CancellationToken ct);
    /// <summary>Creates the release and its steps (assigned to the creator) in one transaction.</summary>
    Task Create(Guid groupId, Guid releaseId, string title, DateTime releaseDate, Guid createdBy,
        IReadOnlyList<NewReleaseStep> steps, CancellationToken ct);
    /// <summary>Renames or moves the release; a move shifts unfinished steps by the same amount.</summary>
    Task Update(Guid groupId, Guid releaseId, string? title, DateTime? releaseDate, CancellationToken ct);
    /// <summary>Removes the release with all its steps.</summary>
    Task Delete(Guid groupId, Guid releaseId, CancellationToken ct);

    Task AddStep(Guid groupId, Guid releaseId, Guid stepId, NewReleaseStep step, Guid createdBy, CancellationToken ct);
    /// <summary>False when the step is not in this release of this group.</summary>
    Task<bool> UpdateStep(Guid groupId, Guid releaseId, Guid stepId, string? title, DateTime? dueDate, bool? done,
        CancellationToken ct);
    Task<bool> DeleteStep(Guid groupId, Guid releaseId, Guid stepId, CancellationToken ct);
    /// <summary>False unless stepIds lists every step of the release exactly once.</summary>
    Task<bool> ReorderSteps(Guid groupId, Guid releaseId, IReadOnlyList<Guid> stepIds, CancellationToken ct);
}
