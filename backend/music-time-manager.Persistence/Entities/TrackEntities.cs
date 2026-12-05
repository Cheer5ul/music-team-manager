namespace music_time_manager.Persistence.Entities;

public class TrackEntity
{
    public Guid Id { get; set; }
    /// <summary>Copied from the release so every query can filter by project directly.</summary>
    public Guid GroupId { get; set; }
    public Guid ReleaseId { get; set; }
    public ReleaseEntity Release { get; set; } = null!;
    public string Title { get; set; } = string.Empty;
    public int Position { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public ICollection<TrackVersionEntity> Versions { get; set; } = new List<TrackVersionEntity>();
}

public class TrackVersionEntity
{
    public Guid Id { get; set; }
    public Guid TrackId { get; set; }
    public TrackEntity Track { get; set; } = null!;
    /// <summary>Null while the upload is pending; 1, 2, 3… once it is complete.</summary>
    public int? Number { get; set; }
    public string ObjectKey { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public double DurationSeconds { get; set; }
    /// <summary>Waveform computed in the browser at upload, so playback never downloads the file to draw it.</summary>
    public float[]? Peaks { get; set; }
    public Guid UploadedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public ICollection<TrackCommentEntity> Comments { get; set; } = new List<TrackCommentEntity>();
}

public class TrackCommentEntity
{
    public Guid Id { get; set; }
    public Guid VersionId { get; set; }
    public TrackVersionEntity Version { get; set; } = null!;
    public Guid? ParentId { get; set; }
    public TrackCommentEntity? Parent { get; set; }
    public music_time_manager.Core.Models.CommentKind Kind { get; set; }
    public double StartSeconds { get; set; }
    public double? EndSeconds { get; set; }
    public string Text { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public bool Resolved { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>Set when the author changes the text, so readers see the words are not the original ones.</summary>
    public DateTime? EditedAt { get; set; }
}
