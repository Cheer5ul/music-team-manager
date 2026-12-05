using music_time_manager.Core.Errors;

namespace music_time_manager.Core.Models;

/// <summary>A release in the project list: progress counts only.</summary>
public record ReleaseSummary(Guid Id, string Title, DateTime ReleaseDate, int StepCount, int DoneCount);

/// <summary>A release in the cross-project "Releases" list: where it lives, its progress and its tracks.</summary>
public record MyRelease(Guid Id, string Title, DateTime ReleaseDate, int StepCount, int DoneCount,
    Guid GroupId, string GroupName, bool IsPersonal, int TrackCount, int OpenNotes);

/// <summary>A step of a release. Steps are ordinary tasks linked to the release, ordered by Position.</summary>
public record ReleaseStep(Guid Id, string Title, DateTime DueDate, bool Done, int Position);

public record ReleaseDetails(Guid Id, string Title, DateTime ReleaseDate, IReadOnlyList<ReleaseStep> Steps);

public record NewReleaseStep(string Title, DateTime DueDate);

public static class ReleaseRules
{
    public const int MIN_TITLE_LENGTH = 1;
    public const int MAX_TITLE_LENGTH = 100;
    public const int MAX_STEPS = 30;
    /// <summary>Releases and their steps may lie in the past (already done work), but within reason.</summary>
    public static readonly TimeSpan MaxDistance = TimeSpan.FromDays(3 * 365);

    public static Error? CheckTitle(string? title) =>
        string.IsNullOrWhiteSpace(title) || title.Trim().Length is < MIN_TITLE_LENGTH or > MAX_TITLE_LENGTH
            ? ReleaseErrors.InvalidTitle(title ?? "")
            : null;

    public static Error? CheckDate(DateTime date) =>
        (date - DateTime.UtcNow).Duration() > MaxDistance ? ReleaseErrors.InvalidDate(date) : null;

    public static Error? CheckStep(string? title, DateTime dueDate) =>
        string.IsNullOrWhiteSpace(title) || title.Trim().Length > Task.MAX_TITLE_LENGTH
            ? ReleaseErrors.InvalidStep(title ?? "")
            : CheckDate(dueDate);
}
