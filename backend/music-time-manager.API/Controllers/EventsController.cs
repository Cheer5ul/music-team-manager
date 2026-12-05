using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using music_time_manager.API.Events;
using music_time_manager.API.Extensions;

namespace music_time_manager.API.Controllers;

/// <summary>One Server-Sent Events stream per open tab: "tasks" events, plus a "ping" so proxies keep it open.</summary>
[ApiController]
[Route("events")]
[Authorize]
[EnableRateLimiting("per-user")]
public class EventsController(LiveEvents events) : ControllerBase
{
    private static readonly TimeSpan Ping = TimeSpan.FromSeconds(25);
    // The auth check runs only on connect: end streams regularly so expired, banned or removed users drop off.
    private static readonly TimeSpan MaxLifetime = TimeSpan.FromMinutes(10);

    [HttpGet]
    public IResult Stream(CancellationToken ct)
    {
        var userId = User.GetUserId();
        if (userId is null) return TypedResults.Unauthorized();
        return TypedResults.ServerSentEvents(Read(userId.Value, ct));
    }

    private async IAsyncEnumerable<SseItem<TaskChange?>> Read(Guid userId, [EnumeratorCancellation] CancellationToken ct)
    {
        var (reader, unsubscribe) = events.Subscribe(userId);
        var endAt = DateTime.UtcNow + MaxLifetime;
        try
        {
            // Sends the headers now: the client sees the stream open before the first change.
            yield return new SseItem<TaskChange?>(null, "ping");
            while (!ct.IsCancellationRequested)
            {
                if (DateTime.UtcNow >= endAt)
                {
                    // Planned end: the client reconnects without treating it as a lost connection.
                    yield return new SseItem<TaskChange?>(null, "bye");
                    yield break;
                }
                var ready = reader.WaitToReadAsync(ct).AsTask();
                var finished = await System.Threading.Tasks.Task.WhenAny(ready, System.Threading.Tasks.Task.Delay(Ping, ct));
                if (ct.IsCancellationRequested) yield break;
                if (finished != ready)
                {
                    yield return new SseItem<TaskChange?>(null, "ping");
                    continue;
                }
                if (!await ready) yield break;
                while (reader.TryRead(out var change))
                    yield return new SseItem<TaskChange?>(change, "tasks");
            }
        }
        finally
        {
            unsubscribe();
        }
    }
}
