using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Caching.Memory;
using music_time_manager.API.Extensions;
using music_time_manager.Core.Models;
using Task = System.Threading.Tasks.Task;
using music_time_manager.Persistence.Repositories;

namespace music_time_manager.API.Authorization;

public static class Policies
{
    /// <summary>Signed in, any status. Only for endpoints a pending user needs (me, logout).</summary>
    public const string Authenticated = "Authenticated";
    public const string SiteAdmin = "SiteAdmin";
}

/// <summary>Signed in and approved; optionally a site admin too.</summary>
public sealed class ApprovedUserRequirement(bool requireSiteAdmin) : IAuthorizationRequirement
{
    public bool RequireSiteAdmin { get; } = requireSiteAdmin;
}

/// <summary>
/// Status lives in the DB, not the JWT, so approve/ban apply without re-login.
/// Cached briefly to avoid a DB hit per request; admin actions invalidate the entry.
/// </summary>
public sealed class UserAccessCache(IMemoryCache cache, IUserRepository userRepository)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromSeconds(30);

    public async Task<(UserStatus Status, bool IsSiteAdmin)?> Get(Guid userId, CancellationToken ct)
    {
        if (cache.TryGetValue(Key(userId), out (UserStatus, bool) cached)) return cached;

        var user = await userRepository.GetById(userId, ct);
        if (user is null) return null;

        var access = (user.Status, user.IsSiteAdmin);
        cache.Set(Key(userId), access, Ttl);
        return access;
    }

    public void Invalidate(Guid userId) => cache.Remove(Key(userId));

    private static string Key(Guid userId) => $"user-access:{userId}";
}

public sealed class ApprovedUserHandler(UserAccessCache accessCache) : AuthorizationHandler<ApprovedUserRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context,
        ApprovedUserRequirement requirement)
    {
        var userId = context.User.GetUserId();
        if (userId is null) return;

        var ct = (context.Resource as HttpContext)?.RequestAborted ?? CancellationToken.None;
        var access = await accessCache.Get(userId.Value, ct);
        if (access is null || access.Value.Status != UserStatus.Approved) return;
        if (requirement.RequireSiteAdmin && !access.Value.IsSiteAdmin) return;

        context.Succeed(requirement);
    }
}
