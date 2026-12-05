using music_time_manager.Core.Errors;

namespace music_time_manager.Core.Models;

/// <summary>A finished upload of a track. Pending uploads are never listed.</summary>
public record TrackVersion(Guid Id, int Number, string FileName, long SizeBytes, double DurationSeconds,
    Guid UploadedBy, string UploadedByName, DateTime UploadedAt);

/// <summary>A track of a release with its versions, newest first.</summary>
public record TrackSummary(Guid Id, string Title, int Position, IReadOnlyList<TrackVersion> Versions,
    int OpenComments);

/// <summary>Note: something to fix (can be marked fixed). Praise: a moment that works, kept as is.</summary>
public enum CommentKind
{
    Note,
    Praise,
}

/// <summary>A comment on a moment (End null) or a region of one version. Replies have ParentId set.</summary>
public record TrackComment(Guid Id, Guid VersionId, int VersionNumber, Guid? ParentId, CommentKind Kind,
    double StartSeconds, double? EndSeconds, string Text, Guid AuthorId, string AuthorName, bool Resolved,
    DateTime CreatedAt, DateTime? EditedAt);

/// <summary>A version row as the services need it, pending or not.</summary>
/// <remarks>SizeBytes: the size declared at upload, until completion stores the real one (the same).</remarks>
public record TrackVersionFile(Guid Id, Guid TrackId, string ObjectKey, string FileName, string ContentType,
    long SizeBytes, bool Ready, double DurationSeconds, float[]? Peaks);

public record UploadTicket(Guid VersionId, string UploadUrl, string ContentType);

public record PlaybackInfo(string Url, string DownloadUrl, double DurationSeconds, float[] Peaks);

public static class TrackRules
{
    public const int MAX_TITLE_LENGTH = 100;
    public const int MAX_TRACKS = 30;
    public const int MAX_COMMENT_LENGTH = 1000;
    public const long MAX_FILE_BYTES = 150L * 1024 * 1024;
    /// <summary>Enough for a smooth waveform at any screen width; a few KB in the database.</summary>
    public const int MAX_PEAKS = 4000;
    public static readonly TimeSpan MaxDuration = TimeSpan.FromHours(3);

    private static readonly HashSet<string> Extensions =
        [".wav", ".mp3", ".flac", ".aif", ".aiff", ".m4a", ".aac", ".ogg", ".opus"];

    public static Error? CheckTitle(string? title) =>
        string.IsNullOrWhiteSpace(title) || title.Trim().Length > MAX_TITLE_LENGTH
            ? TrackErrors.InvalidTitle(title ?? "")
            : null;

    /// <summary>Audio only, by both the declared type and the extension, and within the size limit.</summary>
    public static Error? CheckFile(string? fileName, string? contentType, long sizeBytes) =>
        string.IsNullOrWhiteSpace(fileName) || fileName.Length > 200
        || !Extensions.Contains(Path.GetExtension(fileName).ToLowerInvariant())
        || !IsAudio(contentType)
        || sizeBytes is <= 0 or > MAX_FILE_BYTES
            ? TrackErrors.InvalidFile(MAX_FILE_BYTES / 1024 / 1024)
            : null;

    public static bool IsAudio(string? contentType) =>
        contentType is not null && contentType.StartsWith("audio/", StringComparison.OrdinalIgnoreCase)
                                && contentType.Length <= 50 && !contentType.Any(char.IsWhiteSpace);

    public static Error? CheckWaveform(double durationSeconds, float[]? peaks) =>
        durationSeconds <= 0 || durationSeconds > MaxDuration.TotalSeconds || double.IsNaN(durationSeconds)
        || peaks is null || peaks.Length is 0 or > MAX_PEAKS
        || peaks.Any(p => float.IsNaN(p) || p < -1 || p > 1)
            ? TrackErrors.InvalidWaveform()
            : null;

    public static Error? CheckComment(string? text, double start, double? end, double duration) =>
        string.IsNullOrWhiteSpace(text) || text.Trim().Length > MAX_COMMENT_LENGTH
        || double.IsNaN(start) || start < 0 || start > duration + 1
        || end is { } e && (double.IsNaN(e) || e <= start || e > duration + 1)
            ? TrackErrors.InvalidComment(MAX_COMMENT_LENGTH)
            : null;
}
