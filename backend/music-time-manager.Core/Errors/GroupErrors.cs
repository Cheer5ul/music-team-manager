namespace music_time_manager.Core.Errors;

public static class GroupErrors
{
    private static class Codes
    {
        public const string InvalidName = "Group.InvalidName";
        public const string NotFound = "Group.NotFound";
        public const string OwnerOnly = "Group.OwnerOnly";
        public const string AlreadyMember = "Group.AlreadyMember";
        public const string MemberNotFound = "Group.MemberNotFound";
        public const string LastOwnerCannotLeave = "Group.LastOwnerCannotLeave";
        public const string InvalidInviteCode = "Group.InvalidInviteCode";
        public const string InviteNotFound = "Group.InviteNotFound";
        public const string InvalidInviteSettings = "Group.InvalidInviteSettings";
        public const string PersonalProject = "Group.PersonalProject";
    }

    public static Error InvalidName(string name) =>
        new(Codes.InvalidName, $"Group name '{name}' is invalid.", ErrorType.Validation);

    /// <summary>Also returned for groups the user is not in: do not reveal they exist.</summary>
    public static Error NotFound(Guid id) =>
        new(Codes.NotFound, $"Group with id {id} does not exist.", ErrorType.NotFound);

    public static Error OwnerOnly() =>
        new(Codes.OwnerOnly, "Only the group owner can do this.", ErrorType.Forbidden);

    public static Error AlreadyMember() =>
        new(Codes.AlreadyMember, "You are already a member of this group.", ErrorType.Conflict);

    public static Error MemberNotFound(Guid userId) =>
        new(Codes.MemberNotFound, $"User {userId} is not a member of this group.", ErrorType.NotFound);

    public static Error LastOwnerCannotLeave() =>
        new(Codes.LastOwnerCannotLeave, "The last owner cannot leave the group.", ErrorType.DomainInvariantViolation);

    /// <summary>One error for unknown, expired, revoked and used-up codes: no hints for guessing.</summary>
    public static Error InvalidInviteCode() =>
        new(Codes.InvalidInviteCode, "Invite code is invalid or expired.", ErrorType.Validation);

    public static Error InviteNotFound(Guid id) =>
        new(Codes.InviteNotFound, $"Invite with id {id} does not exist.", ErrorType.NotFound);

    public static Error PersonalProject() =>
        new(Codes.PersonalProject, "Personal tasks cannot be shared, renamed or deleted.", ErrorType.Validation);

    public static Error InvalidInviteSettings() =>
        new(Codes.InvalidInviteSettings, "Invite lifetime must be 1-30 days and max uses 1-1000.", ErrorType.Validation);
}
