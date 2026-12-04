using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.Authorization;
using music_time_manager.API.Events;
using music_time_manager.API.Extensions;
using music_time_manager.Application.Services;
using music_time_manager.Core.Models;

namespace music_time_manager.API.Controllers;

public record ReleaseStepRequest(string Title, DateTime DueDate);
public record CreateReleaseRequest(string Title, DateTime ReleaseDate, List<ReleaseStepRequest>? Steps);
public record UpdateReleaseRequest(string? Title, DateTime? ReleaseDate);
public record UpdateStepRequest(string? Title, DateTime? DueDate, bool? Done);
public record ReorderStepsRequest(List<Guid> StepIds);
public record CreatedResponse(Guid Id);

/// <summary>Releases of a project and their steps (tasks shown as circles on the release screen).</summary>
[ApiController]
[Route("groups/{groupId:guid}/releases")]
[Authorize]
[GroupMember]
[TaskEvents]
[EnableRateLimiting("per-user")]
public class ReleasesController(IReleaseService releases, IFailureHandler failureHandler) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ReleaseSummary>>> GetAll(Guid groupId, CancellationToken ct) =>
        Ok(await releases.GetForGroup(groupId, ct));

    [HttpGet("{releaseId:guid}")]
    public async Task<ActionResult<ReleaseDetails>> Get(Guid groupId, Guid releaseId, CancellationToken ct)
    {
        var result = await releases.Get(groupId, releaseId, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(result.Value);
    }

    [HttpPost]
    public async Task<ActionResult<CreatedResponse>> Create(Guid groupId, [FromBody] CreateReleaseRequest request,
        CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return Unauthorized();
        var steps = (request.Steps ?? []).Select(s => new NewReleaseStep(s.Title, s.DueDate)).ToList();
        var result = await releases.Create(groupId, request.Title, request.ReleaseDate, steps, userId.Value, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(new CreatedResponse(result.Value));
    }

    [HttpPatch("{releaseId:guid}")]
    public async Task<ActionResult> Update(Guid groupId, Guid releaseId, [FromBody] UpdateReleaseRequest request,
        CancellationToken ct)
    {
        var result = await releases.Update(groupId, releaseId, request.Title, request.ReleaseDate, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();
    }

    [HttpDelete("{releaseId:guid}")]
    public async Task<ActionResult> Delete(Guid groupId, Guid releaseId, CancellationToken ct)
    {
        var result = await releases.Delete(groupId, releaseId, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();
    }

    [HttpPost("{releaseId:guid}/steps")]
    public async Task<ActionResult<CreatedResponse>> AddStep(Guid groupId, Guid releaseId,
        [FromBody] ReleaseStepRequest request, CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return Unauthorized();
        var result = await releases.AddStep(groupId, releaseId, request.Title, request.DueDate, userId.Value, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(new CreatedResponse(result.Value));
    }

    [HttpPatch("{releaseId:guid}/steps/{stepId:guid}")]
    public async Task<ActionResult> UpdateStep(Guid groupId, Guid releaseId, Guid stepId,
        [FromBody] UpdateStepRequest request, CancellationToken ct)
    {
        var result = await releases.UpdateStep(groupId, releaseId, stepId, request.Title, request.DueDate, request.Done, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();
    }

    [HttpDelete("{releaseId:guid}/steps/{stepId:guid}")]
    public async Task<ActionResult> DeleteStep(Guid groupId, Guid releaseId, Guid stepId, CancellationToken ct)
    {
        var result = await releases.DeleteStep(groupId, releaseId, stepId, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();
    }

    [HttpPut("{releaseId:guid}/steps/order")]
    public async Task<ActionResult> Reorder(Guid groupId, Guid releaseId, [FromBody] ReorderStepsRequest request,
        CancellationToken ct)
    {
        var result = await releases.ReorderSteps(groupId, releaseId, request.StepIds ?? [], ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();
    }
}
