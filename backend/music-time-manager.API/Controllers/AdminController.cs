using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.Authorization;
using music_time_manager.API.DTOs;
using music_time_manager.API.Extensions;
using music_time_manager.Application.Services;
using music_time_manager.Core.Models;

namespace music_time_manager.API.Controllers;

[ApiController]
[Route("admin")]
[Authorize(Policy = Policies.SiteAdmin)]
[EnableRateLimiting("per-user")]
public class AdminController : ControllerBase
{
    private readonly IUserService _userService;
    private readonly IFailureHandler _failureHandler;
    private readonly UserAccessCache _accessCache;

    public AdminController(IUserService userService, IFailureHandler failureHandler, UserAccessCache accessCache)
    {
        _userService = userService;
        _failureHandler = failureHandler;
        _accessCache = accessCache;
    }

    /// <summary>Users of the site, optionally filtered by status (e.g. ?status=Pending).</summary>
    [HttpGet("users")]
    public async Task<ActionResult<List<AdminUserResponse>>> GetUsers([FromQuery] UserStatus? status,
        CancellationToken ct)
    {
        var result = await _userService.GetByStatus(status, ct);
        if (result.IsFailure) return _failureHandler.HandleFailure(result, HttpContext);

        return Ok(result.Value!.Select(u =>
            new AdminUserResponse(u.Id, u.UserName, u.Status, u.IsSiteAdmin, u.CreatedAt, u.AvatarVersion)).ToList());
    }

    [HttpPost("users/{id:guid}/approve")]
    public Task<ActionResult> Approve(Guid id, CancellationToken ct) => SetStatus(id, UserStatus.Approved, ct);

    [HttpPost("users/{id:guid}/reject")]
    public Task<ActionResult> Reject(Guid id, CancellationToken ct) => SetStatus(id, UserStatus.Rejected, ct);

    [HttpPost("users/{id:guid}/ban")]
    public Task<ActionResult> Ban(Guid id, CancellationToken ct) => SetStatus(id, UserStatus.Banned, ct);

    private async Task<ActionResult> SetStatus(Guid id, UserStatus status, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        if (actorId is null) return Unauthorized();

        var result = await _userService.SetStatus(actorId.Value, id, status, ct);
        if (result.IsFailure) return _failureHandler.HandleFailure(result, HttpContext);

        _accessCache.Invalidate(id);
        return Ok();
    }
}
