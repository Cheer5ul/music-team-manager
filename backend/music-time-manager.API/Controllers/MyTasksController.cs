using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.DTOs;
using music_time_manager.API.Extensions;
using music_time_manager.Persistence.Repositories;

namespace music_time_manager.API.Controllers;

/// <summary>Tasks across all of the caller's groups: the personal "my tasks" and calendar views.</summary>
[ApiController]
[Route("me/tasks")]
[Authorize]
[EnableRateLimiting("per-user")]
public class MyTasksController(ITaskRepository tasks) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<TaskResponse>>> Get([FromQuery] bool assignedOnly, CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return Unauthorized();

        var items = await tasks.GetTasksForUser(userId.Value, assignedOnly, ct);
        return Ok(items.Select(i => TaskResponse.From(i.Item, i.GroupId, i.GroupName)).ToList());
    }
}
