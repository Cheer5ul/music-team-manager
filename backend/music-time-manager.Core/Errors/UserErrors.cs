namespace music_time_manager.Core.Errors.User;

public static class UserErrors
{
    private static class Codes
    {
        public const string InvalidUsername = "User.InvalidUserName";
        public const string FailedToLogin = "User.FailedToLogin";
        public const string UsernameAlreadyUsed = "User.UsernameAlreadyUsed";
        public const string DoesNotExist = "User.DoesNotExist";
        public const string InvalidPassword = "User.InvalidPassword";
        public const string IncorrectCurrentPassword = "User.IncorrectCurrentPassword";
        public const string AccessDenied = "User.AccessDenied";
        public const string InvalidAvatar = "User.InvalidAvatar";
        public const string CannotChangeOwnStatus = "User.CannotChangeOwnStatus";
        public const string CannotChangeAdminStatus = "User.CannotChangeAdminStatus";
    }
    public static Error InvalidUsername(string username) =>
        new Error(Codes.InvalidUsername,
            $"Username '{username}' is invalid.",
            ErrorType.Validation);

    public static Error FailedToLogin() =>
        new Error(Codes.FailedToLogin,
            $"Failed to login.",
            ErrorType.Validation);

    public static Error NameAlreadyUsed(string name) =>
        new Error(Codes.UsernameAlreadyUsed,
            $"User with name '{name}' already exists.",
            ErrorType.Conflict);

    public static Error DoesNotExist() =>
        new Error(Codes.DoesNotExist,
            $"User does not exist.",
            ErrorType.NotFound);
    public static Error DoesNotExist(Guid id) =>
        new Error(Codes.DoesNotExist,
            $"User with id {id} does not exist.",
            ErrorType.NotFound);

    public static Error DoesNotExist(string username) =>
        new Error(Codes.DoesNotExist,
            $"User with username '{username}' does not exist.",
            ErrorType.NotFound);

    public static Error InvalidPassword() =>
        new Error(Codes.InvalidPassword,
            $"Password is invalid.",
            ErrorType.Validation);

    public static Error IncorrectCurrentPassword() =>
        new Error(Codes.IncorrectCurrentPassword,
            $"Current password is incorrect.",
            ErrorType.Validation);

    public static Error InvalidAvatar() =>
        new Error(Codes.InvalidAvatar,
            "Avatar must be a JPEG, PNG or WebP image up to 512 KB.",
            ErrorType.Validation);

    public static Error AccessDenied() =>
        new Error(Codes.AccessDenied,
            "Access to this account is denied.",
            ErrorType.Forbidden);

    public static Error CannotChangeAdminStatus() =>
        new Error(Codes.CannotChangeAdminStatus,
            "A site admin cannot be rejected or banned.",
            ErrorType.Validation);

    public static Error CannotChangeOwnStatus() =>
        new Error(Codes.CannotChangeOwnStatus,
            "You cannot change your own status.",
            ErrorType.Validation);
}
