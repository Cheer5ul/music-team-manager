namespace music_time_manager.Core.Errors;

public static class ReleaseErrors
{
    private static class Codes
    {
        public const string InvalidTitle = "Release.InvalidTitle";
        public const string InvalidDate = "Release.InvalidDate";
        public const string InvalidStep = "Release.InvalidStep";
        public const string TooManySteps = "Release.TooManySteps";
        public const string InvalidOrder = "Release.InvalidOrder";
        public const string NotFound = "Release.NotFound";
        public const string StepNotFound = "Release.StepNotFound";
    }

    public static Error InvalidTitle(string title) =>
        new(Codes.InvalidTitle, $"Release title '{title}' is invalid.", ErrorType.Validation);

    public static Error InvalidDate(DateTime date) =>
        new(Codes.InvalidDate, $"Date '{date:O}' is too far from today.", ErrorType.Validation);

    public static Error InvalidStep(string title) =>
        new(Codes.InvalidStep, $"Step title '{title}' is invalid.", ErrorType.Validation);

    public static Error TooManySteps(int max) =>
        new(Codes.TooManySteps, $"A release can have at most {max} steps.", ErrorType.Validation);

    public static Error InvalidOrder() =>
        new(Codes.InvalidOrder, "The order must list every step of the release exactly once.", ErrorType.Validation);

    public static Error NotFound(Guid id) =>
        new(Codes.NotFound, $"Release with id {id} does not exist.", ErrorType.NotFound);

    public static Error StepNotFound(Guid id) =>
        new(Codes.StepNotFound, $"Step with id {id} does not exist.", ErrorType.NotFound);
}
