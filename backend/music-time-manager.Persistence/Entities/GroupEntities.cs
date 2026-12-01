using music_time_manager.Core.Models;

namespace music_time_manager.Persistence.Entities;

public class GroupEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool IsPersonal { get; set; }
    public ICollection<GroupMemberEntity> Members { get; set; } = new List<GroupMemberEntity>();
}

public class GroupMemberEntity
{
    public Guid GroupId { get; set; }
    public GroupEntity Group { get; set; } = null!;
    public Guid UserId { get; set; }
    public UserEntity User { get; set; } = null!;
    public GroupRole Role { get; set; }
    public DateTime JoinedAt { get; set; }
}

public class InviteCodeEntity
{
    public Guid Id { get; set; }
    public Guid GroupId { get; set; }
    public GroupEntity Group { get; set; } = null!;
    public string Code { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public int? MaxUses { get; set; }
    public int UsedCount { get; set; }
    public DateTime? RevokedAt { get; set; }
}
