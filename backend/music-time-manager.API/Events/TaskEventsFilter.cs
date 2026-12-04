using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using music_time_manager.API.Extensions;
using music_time_manager.Core.Interfaces;
using music_time_manager.Persistence.Repositories;

namespace music_time_manager.API.Events;

/// <summary>After a successful change under /groups/{groupId}, tells every member's open tabs to refresh.</summary>
[AttributeUsage(AttributeTargets.Class)]
public sealed class TaskEventsAttribute() : TypeFilterAttribute(typeof(TaskEventsFilter));

public sealed class TaskEventsFilter(LiveEvents events, IGroupRepository groups, IUserRepository users)
    : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var executed = await next();

        if (HttpMethods.IsGet(context.HttpContext.Request.Method) || executed.Exception is not null) return;
        if (executed.Result is not IStatusCodeActionResult { StatusCode: >= 200 and < 300 }) return;
        if (!Guid.TryParse(context.RouteData.Values["groupId"]?.ToString(), out var groupId)) return;
        var actorId = context.HttpContext.User.GetUserId();
        if (actorId is null) return;

        // The response is done; a lost event only means a later refresh.
        var ct = CancellationToken.None;
        var group = await groups.GetForMember(groupId, actorId.Value, ct);
        if (group is null) return;
        var members = await groups.GetMembers(groupId, ct);
        var actor = members.FirstOrDefault(m => m.UserId == actorId)?.Username
                    ?? (await users.GetById(actorId.Value, ct))?.UserName ?? "";
        var kind = context.ActionDescriptor.RouteValues["action"] switch
        {
            "CreateTask" or "RecreateTask" => "created",
            "DeleteTask" => "deleted",
            _ => "updated",
        };
        events.Publish(members.Select(m => m.UserId), new TaskChange(groupId, group.Name, actorId.Value, actor, kind));
    }
}
