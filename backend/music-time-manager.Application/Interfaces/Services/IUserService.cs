using music_time_manager.Core.Models;
using music_time_manager.Core.Result;

namespace music_time_manager.Application.Services;

public interface IUserService
{
    Task<Result> Create(string username, string password, CancellationToken ct = default);
    Task<ResultT<string>> Login(string username, string password, CancellationToken ct = default);
    Task<ResultT<User>> GetByUsername(string username, CancellationToken ct = default);
    Task<ResultT<User>> GetById(Guid id, CancellationToken ct = default);
    Task<ResultT<(int CompletedCount, int MissedCound)>> GetStats(Guid groupId, Guid userId, CancellationToken ct = default);
    Task<Result> UpdateUsername(Guid id, string newUsername, CancellationToken ct = default);
    Task<Result> UpdatePassword(Guid id, string currentPassword, string newPassword, CancellationToken ct = default);
    Task<Result> Delete(Guid id, CancellationToken ct = default);
    Task<ResultT<List<User>>> GetByStatus(UserStatus? status, CancellationToken ct = default);
    Task<ResultT<long>> SetAvatar(Guid userId, byte[] data, CancellationToken ct = default);
    Task<Result> SetStatus(Guid actorId, Guid userId, UserStatus status, CancellationToken ct = default);
}