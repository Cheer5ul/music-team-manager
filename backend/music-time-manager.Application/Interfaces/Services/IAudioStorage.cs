namespace music_time_manager.Application.Interfaces.Services;

public record StoredObject(long SizeBytes, string? ContentType);

/// <summary>
/// Object storage for audio files (Backblaze B2 in production, MinIO in tests). The browser talks to it directly
/// through short-lived signed URLs; the API only signs, checks and deletes.
/// </summary>
public interface IAudioStorage
{
    /// <summary>False when Storage settings are missing: track uploads and playback answer 503.</summary>
    bool IsConfigured { get; }
    /// <summary>
    /// A URL the browser PUTs the file to, with exactly this Content-Type and exactly this many bytes: both are
    /// signed, so storage refuses any other file (a bigger one sent later through the same URL included).
    /// </summary>
    Task<string> GetUploadUrl(string key, string contentType, long sizeBytes, TimeSpan validFor);
    /// <summary>A URL to read the file; with a file name the browser saves it instead of playing.</summary>
    Task<string> GetDownloadUrl(string key, string? saveAsFileName, TimeSpan validFor);
    /// <summary>Null when there is no such object.</summary>
    Task<StoredObject?> Find(string key, CancellationToken ct);
    Task DeletePrefix(string prefix, CancellationToken ct);
}

public static class AudioStorageExtensions
{
    /// <summary>
    /// Removes files after their rows are gone. Best effort: a storage hiccup must not fail the delete
    /// the user asked for, and an orphaned file only costs space.
    /// </summary>
    public static async Task TryDeletePrefix(this IAudioStorage storage, string prefix)
    {
        if (!storage.IsConfigured) return;
        try
        {
            // Not the request's token: the rows are already deleted, the files should follow even if the client left.
            await storage.DeletePrefix(prefix, CancellationToken.None);
        }
        catch (Exception)
        {
            // shortcut: orphaned files are not retried; add a periodic sweep if storage use grows.
        }
    }
}

/// <summary>Where files live in the bucket: one prefix per project, release, track, so deletes are prefix deletes.</summary>
public static class StorageKeys
{
    public static string Group(Guid groupId) => $"groups/{groupId}/";
    public static string Release(Guid groupId, Guid releaseId) => $"{Group(groupId)}releases/{releaseId}/";
    public static string Track(Guid groupId, Guid releaseId, Guid trackId) =>
        $"{Release(groupId, releaseId)}tracks/{trackId}/";
    public static string Version(Guid groupId, Guid releaseId, Guid trackId, Guid versionId, string fileName) =>
        $"{Track(groupId, releaseId, trackId)}{versionId}{Path.GetExtension(fileName).ToLowerInvariant()}";
}
