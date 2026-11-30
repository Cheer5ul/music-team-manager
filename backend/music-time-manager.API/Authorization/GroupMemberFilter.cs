using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using music_time_manager.API.Extensions;
using music_time_manager.Application.Services;

namespace music_time_manager.API.Authorization;

/// <summary>
/// For routes under /groups/{groupId}: non-members get 404, so other groups stay invisible.
/// Repositories filter by groupId as well, this is the first line of defence.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class GroupMemberAttribute() : TypeFilterAttribute(typeof(GroupMemberFilter));

public sealed class GroupMemberFilter(IGroupService groupService, IFailureHandler failureHandler) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.GetUserId();
        if (userId is null)
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        if (!Guid.TryParse(context.RouteData.Values["groupId"]?.ToString(), out var groupId))
        {
            context.Result = new NotFoundResult();
            return;
        }

        var access = await groupService.EnsureMember(groupId, userId.Value, context.HttpContext.RequestAborted);
        if (access.IsFailure)
        {
            context.Result = failureHandler.HandleFailure(access, context.HttpContext);
            return;
        }

        await next();
    }
}
