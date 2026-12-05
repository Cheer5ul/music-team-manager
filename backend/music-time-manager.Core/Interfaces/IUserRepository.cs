using music_time_manager.Core.Models;
using Task = System.Threading.Tasks.Task;

namespace music_time_manager.Persistence.Repositories;

public interface IUserRepository
{
    Task<User?> GetByUsername(string username, CancellationToken ct);
    Task<User?> GetById(Guid id, CancellationToken ct);
    Task<(int CompletedCount, int MissedCound)> GetStats(Guid groupId, Guid userId, CancellationToken ct);
    Task Create(User user, CancellationToken ct);
    Task UpdateUsername(Guid id, string newUsername, CancellationToken ct);
    Task UpdatePassword(Guid id, string newPassword, CancellationToken ct);
    Task Delete(Guid id, CancellationToken ct);
    Task<List<User>> GetByStatus(UserStatus? status, CancellationToken ct);
    Task<List<Guid>> GetSiteAdminIds(CancellationToken ct);
    Task UpdateStatus(Guid id, UserStatus status, CancellationToken ct);
    /// <returns>The new avatar version.</returns>
    Task<long> SetAvatar(Guid userId, byte[] data, string contentType, CancellationToken ct);
    Task RemoveAvatar(Guid userId, CancellationToken ct);
    /// <summary>Null brings the intro tour back.</summary>
    Task SetOnboardingDone(Guid userId, DateTime? doneAt, CancellationToken ct);
    Task<(byte[] Data, string ContentType)?> GetAvatar(Guid userId, CancellationToken ct);
    /// <summary>Makes the user a site admin and approves them. False unless exactly one user has this name.</summary>
    Task<bool> PromoteToSiteAdmin(string username, CancellationToken ct);
}