using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.Authorization;
using music_time_manager.API.Events;
using music_time_manager.API.Extensions;
using music_time_manager.Application.Services;
using music_time_manager.Core.Models;

namespace music_time_manager.API.Controllers;

public record TrackTitleRequest(string Title);
/// <param name="ContentMd5">Base64 MD5 of the file; the browser sends it as the Content-MD5 header of the PUT.</param>
public record UploadUrlRequest(string FileName, string ContentType, long SizeBytes, string ContentMd5);
public record CompleteUploadRequest(double DurationSeconds, float[]? Peaks);
public record AddCommentRequest(Guid VersionId, Guid? ParentId, double StartSeconds, double? EndSeconds, string Text,
    CommentKind? Kind);
public record UpdateCommentRequest(string? Text, bool? Resolved);

/// <summary>Tracks of a release: mix versions in object storage and comments on moments or regions of them.</summary>
[ApiController]
[Route("groups/{groupId:guid}/releases/{releaseId:guid}/tracks")]
[Authorize]
[GroupMember]
[TaskEvents]
[EnableRateLimiting("per-user")]
public class TracksController(ITrackService tracks, IFailureHandler failureHandler) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<TrackSummary>>> GetAll(Guid groupId, Guid releaseId, CancellationToken ct) =>
        Respond(await tracks.GetTracks(groupId, releaseId, ct));

    [HttpPost]
    public async Task<ActionResult<CreatedResponse>> Create(Guid groupId, Guid releaseId,
        [FromBody] TrackTitleRequest request, CancellationToken ct)
    {
        if (User.GetUserId() is not { } userId) return Unauthorized();
        var result = await tracks.CreateTrack(groupId, releaseId, request.Title, userId, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(new CreatedResponse(result.Value));
    }

    [HttpPatch("{trackId:guid}")]
    public async Task<ActionResult> Rename(Guid groupId, Guid releaseId, Guid trackId,
        [FromBody] TrackTitleRequest request, CancellationToken ct) =>
        Respond(await tracks.RenameTrack(groupId, releaseId, trackId, request.Title, ct));

    [HttpDelete("{trackId:guid}")]
    public async Task<ActionResult> Delete(Guid groupId, Guid releaseId, Guid trackId, CancellationToken ct) =>
        Respond(await tracks.DeleteTrack(groupId, releaseId, trackId, ct));

    /// <summary>Step 1 of an upload: a pending version and a signed URL the browser PUTs the file to.</summary>
    [HttpPost("{trackId:guid}/versions/upload-url")]
    public async Task<ActionResult<UploadTicket>> RequestUpload(Guid groupId, Guid releaseId, Guid trackId,
        [FromBody] UploadUrlRequest request, CancellationToken ct)
    {
        if (User.GetUserId() is not { } userId) return Unauthorized();
        return Respond(await tracks.RequestUpload(groupId, releaseId, trackId, request.FileName, request.ContentType,
            request.SizeBytes, request.ContentMd5, userId, ct));
    }

    /// <summary>Step 2: the file is in storage; check it and number the version.</summary>
    [HttpPost("{trackId:guid}/versions/{versionId:guid}/complete")]
    public async Task<ActionResult> CompleteUpload(Guid groupId, Guid releaseId, Guid trackId, Guid versionId,
        [FromBody] CompleteUploadRequest request, CancellationToken ct) =>
        Respond(await tracks.CompleteUpload(groupId, releaseId, trackId, versionId, request.DurationSeconds,
            request.Peaks, ct));

    [HttpDelete("{trackId:guid}/versions/{versionId:guid}")]
    public async Task<ActionResult> DeleteVersion(Guid groupId, Guid releaseId, Guid trackId, Guid versionId,
        CancellationToken ct) =>
        Respond(await tracks.DeleteVersion(groupId, releaseId, trackId, versionId, ct));

    /// <summary>Short-lived URLs to play and download the file, with its waveform.</summary>
    [HttpGet("{trackId:guid}/versions/{versionId:guid}/playback")]
    public async Task<ActionResult<PlaybackInfo>> Playback(Guid groupId, Guid releaseId, Guid trackId, Guid versionId,
        CancellationToken ct) =>
        Respond(await tracks.GetPlayback(groupId, releaseId, trackId, versionId, ct));

    /// <summary>Comments of every version, so a newer mix shows which notes on older ones were fixed.</summary>
    [HttpGet("{trackId:guid}/comments")]
    public async Task<ActionResult<List<TrackComment>>> GetComments(Guid groupId, Guid releaseId, Guid trackId,
        CancellationToken ct) =>
        Respond(await tracks.GetComments(groupId, releaseId, trackId, ct));

    [HttpPost("{trackId:guid}/comments")]
    public async Task<ActionResult<CreatedResponse>> AddComment(Guid groupId, Guid releaseId, Guid trackId,
        [FromBody] AddCommentRequest request, CancellationToken ct)
    {
        if (User.GetUserId() is not { } userId) return Unauthorized();
        var result = await tracks.AddComment(groupId, releaseId, trackId, request.VersionId, request.ParentId,
            request.Kind ?? CommentKind.Note, request.StartSeconds, request.EndSeconds, request.Text, userId, ct);
        return result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(new CreatedResponse(result.Value));
    }

    [HttpPatch("{trackId:guid}/comments/{commentId:guid}")]
    public async Task<ActionResult> UpdateComment(Guid groupId, Guid releaseId, Guid trackId, Guid commentId,
        [FromBody] UpdateCommentRequest request, CancellationToken ct)
    {
        if (User.GetUserId() is not { } userId) return Unauthorized();
        return Respond(await tracks.UpdateComment(groupId, releaseId, trackId, commentId, request.Text,
            request.Resolved, userId, ct));
    }

    [HttpDelete("{trackId:guid}/comments/{commentId:guid}")]
    public async Task<ActionResult> DeleteComment(Guid groupId, Guid releaseId, Guid trackId, Guid commentId,
        CancellationToken ct)
    {
        if (User.GetUserId() is not { } userId) return Unauthorized();
        return Respond(await tracks.DeleteComment(groupId, releaseId, trackId, commentId, userId, ct));
    }

    private ActionResult Respond(Core.Result.Result result) =>
        result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok();

    private ActionResult Respond<T>(Core.Result.ResultT<T> result) =>
        result.IsFailure ? failureHandler.HandleFailure(result, HttpContext) : Ok(result.Value);
}
