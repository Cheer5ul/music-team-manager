namespace music_time_manager.Core.Models;

/// <summary>A task seen outside its group (my tasks, calendar): carries the group it belongs to.</summary>
public record ProjectTask(TaskWithAssignees Item, Guid GroupId, string GroupName);
