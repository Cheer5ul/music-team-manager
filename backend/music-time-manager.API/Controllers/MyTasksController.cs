using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.DTOs;
using music_time_manager.API.Extensions;
using music_time_manager.Application.Services;
using music_time_manager.Core.Interfaces;
using music_time_manager.Core.Models;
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

    /// <summary>Releases across the caller's projects and personal space, soonest first.</summary>
    [HttpGet("/me/releases")]
    public async Task<ActionResult<List<MyRelease>>> Releases([FromServices] IReleaseRepository releases, CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return Unauthorized();
        return Ok(await releases.GetForUser(userId.Value, ct));
    }

    /// <summary>Id of the caller's personal task list, created on first use.</summary>
    [HttpGet("/me/personal")]
    public async Task<ActionResult<PersonalResponse>> Personal([FromServices] IGroupService groups, CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return Unauthorized();
        return Ok(new PersonalResponse(await groups.GetPersonal(userId.Value, ct)));
    }
}

public record PersonalResponse(Guid GroupId);
