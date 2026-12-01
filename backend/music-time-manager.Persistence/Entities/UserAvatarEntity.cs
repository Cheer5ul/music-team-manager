namespace music_time_manager.Persistence.Entities;

/// <summary>Avatar bytes, apart from Users so user queries stay light.</summary>
public class UserAvatarEntity
{
    public Guid UserId { get; set; }
    public UserEntity User { get; set; } = null!;
    public byte[] Data { get; set; } = [];
    public string ContentType { get; set; } = string.Empty;
}
