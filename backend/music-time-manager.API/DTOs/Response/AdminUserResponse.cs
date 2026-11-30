using music_time_manager.Core.Models;

namespace music_time_manager.API.DTOs;

public record AdminUserResponse(Guid Id, string Username, UserStatus Status, bool IsSiteAdmin, DateTime CreatedAt);

public record MeResponse(Guid Id, string Username, UserStatus Status, bool IsSiteAdmin);
