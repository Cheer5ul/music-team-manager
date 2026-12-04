using System.Collections.Concurrent;
using System.Threading.Channels;

namespace music_time_manager.API.Events;

/// <summary>Something changed in a project's tasks; clients refetch, and toast when another member created a task.</summary>
public record TaskChange(Guid GroupId, string GroupName, Guid ActorId, string ActorName, string Kind);

/// <summary>
/// In-memory fan-out of live events to the open /events streams of each user.
/// shortcut: one server process only; with several instances use a shared bus (Redis, Postgres LISTEN/NOTIFY).
/// </summary>
public sealed class LiveEvents
{
    private readonly ConcurrentDictionary<Guid, ConcurrentDictionary<Channel<TaskChange>, byte>> _streams = new();

    public (ChannelReader<TaskChange> Reader, Action Unsubscribe) Subscribe(Guid userId)
    {
        // A stalled tab must not grow memory: keep only the latest events.
        var channel = Channel.CreateBounded<TaskChange>(new BoundedChannelOptions(50)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
        });
        var mine = _streams.GetOrAdd(userId, _ => new());
        mine[channel] = 0;
        return (channel.Reader, () =>
        {
            mine.TryRemove(channel, out _);
            channel.Writer.TryComplete();
        });
    }

    public void Publish(IEnumerable<Guid> userIds, TaskChange change)
    {
        foreach (var userId in userIds)
            if (_streams.TryGetValue(userId, out var channels))
                foreach (var channel in channels.Keys)
                    channel.Writer.TryWrite(change);
    }
}
