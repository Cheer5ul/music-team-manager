namespace music_time_manager.Core.Errors;

public static class TrackErrors
{
    private static class Codes
    {
        public const string InvalidTitle = "Track.InvalidTitle";
        public const string TooManyTracks = "Track.TooManyTracks";
        public const string InvalidFile = "Track.InvalidFile";
        public const string InvalidWaveform = "Track.InvalidWaveform";
        public const string UploadMissing = "Track.UploadMissing";
        public const string InvalidComment = "Track.InvalidComment";
        public const string NotFound = "Track.NotFound";
        public const string VersionNotFound = "Track.VersionNotFound";
        public const string CommentNotFound = "Track.CommentNotFound";
        public const string NotCommentAuthor = "Track.NotCommentAuthor";
        public const string StorageNotConfigured = "Storage.NotConfigured";
    }

    public static Error InvalidTitle(string title) =>
        new(Codes.InvalidTitle, $"Track title '{title}' is invalid.", ErrorType.Validation);

    public static Error TooManyTracks(int max) =>
        new(Codes.TooManyTracks, $"A release can have at most {max} tracks.", ErrorType.Validation);

    public static Error InvalidFile(long maxMegabytes) =>
        new(Codes.InvalidFile, $"Upload an audio file (WAV, MP3, FLAC, AIFF, M4A, OGG) up to {maxMegabytes} MB.",
            ErrorType.Validation);

    public static Error InvalidWaveform() =>
        new(Codes.InvalidWaveform, "Duration or waveform of the upload is invalid.", ErrorType.Validation);

    public static Error UploadMissing() =>
        new(Codes.UploadMissing, "The file did not reach the storage or is not the declared audio file.",
            ErrorType.Validation);

    public static Error InvalidComment(int max) =>
        new(Codes.InvalidComment, $"A comment needs text up to {max} characters and a time inside the track.",
            ErrorType.Validation);

    public static Error NotFound(Guid id) =>
        new(Codes.NotFound, $"Track with id {id} does not exist.", ErrorType.NotFound);

    public static Error VersionNotFound(Guid id) =>
        new(Codes.VersionNotFound, $"Track version with id {id} does not exist.", ErrorType.NotFound);

    public static Error CommentNotFound(Guid id) =>
        new(Codes.CommentNotFound, $"Comment with id {id} does not exist.", ErrorType.NotFound);

    public static Error NotCommentAuthor() =>
        new(Codes.NotCommentAuthor, "Only the author can edit or delete this comment.", ErrorType.Forbidden);

    public static Error StorageNotConfigured() =>
        new(Codes.StorageNotConfigured, "File storage is not configured on this server.", ErrorType.Unavailable);
}
