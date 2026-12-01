namespace music_time_manager.Core.Models;

/// <summary>A task with its subtasks and assignees, as list views show it.</summary>
public record TaskWithAssignees(Task Task, IReadOnlyList<TaskAssignee> Assignees);
