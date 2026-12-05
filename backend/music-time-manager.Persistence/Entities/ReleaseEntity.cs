namespace music_time_manager.Persistence.Entities;

public class ReleaseEntity
{
    public Guid Id { get; set; }
    public Guid GroupId { get; set; }
    public GroupEntity Group { get; set; } = null!;
    public string Title { get; set; } = string.Empty;
    public DateTime ReleaseDate { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>The release's steps: ordinary tasks with ReleaseId set.</summary>
    public ICollection<TaskEntity> Steps { get; set; } = new List<TaskEntity>();
}
