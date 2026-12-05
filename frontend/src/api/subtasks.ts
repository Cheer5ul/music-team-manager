import { apiClient } from "./client";
import type { Subtask, TaskStatus } from "../types";

export interface SubtaskFilters {
  status?: TaskStatus;
  isOverdue?: boolean;
  assigneeId?: string;
  taskId?: string;
}
export const getSubtasks = async (g: string, params?: SubtaskFilters) =>
  (await apiClient.get<Subtask[]>(`/groups/${g}/subtasks`, { params })).data;
export const createSubtask = (g: string, taskId: string, title: string) =>
  apiClient.post<void>(`/groups/${g}/tasks/${taskId}/subtasks`, { title });
export const updateSubtaskTitle = (g: string, id: string, newTitle: string) =>
  apiClient.patch<void>(`/groups/${g}/subtasks/${id}`, { newTitle });
export const deleteSubtask = (g: string, id: string) =>
  apiClient.delete<void>(`/groups/${g}/subtasks/${id}`);
export const updateSubtaskStatus = (g: string, id: string, status: TaskStatus) =>
  apiClient.patch<void>(`/groups/${g}/subtasks/${id}/status`, undefined, {
    params: { status },
  });
export const assignSubtaskUsers = (g: string, id: string, userIds: string[]) =>
  apiClient.put<void>(`/groups/${g}/subtasks/${id}/assignees`, { userIds });
