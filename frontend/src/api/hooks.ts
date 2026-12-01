import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import axios from "axios";
import { getMe, login, logout, register, type Credentials } from "./auth";
import {
  assignTaskUsers,
  createTask,
  deleteTask,
  getTask,
  getTasks,
  recreateTask,
  type CreateTaskRequest,
  type RecreateTaskRequest,
  type TaskFilters,
  updateTask,
  updateTaskStatus,
  type UpdateTaskRequest,
} from "./tasks";
import {
  assignSubtaskUsers,
  createSubtask,
  deleteSubtask,
  updateSubtaskStatus,
  updateSubtaskTitle,
} from "./subtasks";
import { getUserStats } from "./users";
import {
  createGroup,
  createInvite,
  deleteGroup,
  getAdminUsers,
  getGroups,
  getInvites,
  getMembers,
  joinGroup,
  removeMember,
  renameGroup,
  revokeInvite,
  setUserStatus,
} from "./groups";
import type { AccountStatus, Me, TaskStatus, User } from "../types";
import i18n from "../i18n";

/** Current group from the URL (/g/:groupId/...). Only valid inside group routes. */
export const useGroupId = () => useParams<{ groupId: string }>().groupId!;

const LAST_GROUP_KEY = "last_group";
export const rememberGroup = (id: string) => localStorage.setItem(LAST_GROUP_KEY, id);
export const lastGroup = () => localStorage.getItem(LAST_GROUP_KEY);

export const isUnauthorized = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401;

const meKey = ["auth", "me"] as const;
const groupsKey = ["groups"] as const;
const tasksKey = (g: string) => ["groups", g, "tasks"] as const;
const taskKey = (g: string, id: string) => ["groups", g, "tasks", "detail", id] as const;
const membersKey = (g: string) => ["groups", g, "members"] as const;
const invitesKey = (g: string) => ["groups", g, "invites"] as const;

export const useMeQuery = () =>
  useQuery({
    queryKey: meKey,
    queryFn: getMe,
    // 401 means signed out; anything else (server waking up, network) is worth retrying.
    retry: (count, error) => !isUnauthorized(error) && count < 5,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
    staleTime: 60_000,
    // A pending account checks back on its own, so approval shows up without a reload.
    refetchInterval: (query) => (query.state.data?.status === "Pending" ? 15_000 : false),
  });

export const useLoginMutation = () =>
  useMutation({ mutationFn: (body: Credentials) => login(body) });
export const useRegisterMutation = () =>
  useMutation({ mutationFn: (body: Credentials) => register(body) });
export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: () => queryClient.clear(),
  });
}

// ---------- groups ----------
export const useGroupsQuery = (enabled = true) =>
  useQuery({ queryKey: groupsKey, queryFn: getGroups, enabled });

export function useCreateGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createGroup(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupsKey }),
  });
}
export function useJoinGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => joinGroup(code),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupsKey }),
  });
}
export function useRenameGroupMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: (name: string) => renameGroup(g, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupsKey }),
  });
}
export function useDeleteGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => deleteGroup(groupId),
    onSuccess: (_, groupId) => {
      queryClient.removeQueries({ queryKey: ["groups", groupId] });
      return queryClient.invalidateQueries({ queryKey: groupsKey });
    },
  });
}
export const useMembersQuery = () => {
  const g = useGroupId();
  return useQuery({ queryKey: membersKey(g), queryFn: () => getMembers(g) });
};
/** Group members as plain users: what assignee pickers need. */
export const useUsersQuery = () => {
  const g = useGroupId();
  return useQuery({
    queryKey: membersKey(g),
    queryFn: () => getMembers(g),
    select: (members): User[] => members.map((m) => ({ id: m.userId, username: m.username })),
  });
};
export function useRemoveMemberMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: (userId: string) => removeMember(g, userId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: membersKey(g) }),
        queryClient.invalidateQueries({ queryKey: groupsKey }),
        queryClient.invalidateQueries({ queryKey: tasksKey(g) }),
      ]),
  });
}
export const useInvitesQuery = (enabled: boolean) => {
  const g = useGroupId();
  return useQuery({ queryKey: invitesKey(g), queryFn: () => getInvites(g), enabled });
};
export function useCreateInviteMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: (body: { expiresInDays?: number; maxUses?: number }) => createInvite(g, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: invitesKey(g) }),
  });
}
export function useRevokeInviteMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: (inviteId: string) => revokeInvite(g, inviteId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: invitesKey(g) }),
  });
}
export const useUserStatsQuery = (userId: string) => {
  const g = useGroupId();
  return useQuery({
    queryKey: ["groups", g, "members", userId, "stats"],
    queryFn: () => getUserStats(g, userId),
    staleTime: 60_000,
  });
};

// ---------- admin ----------
export const useAdminUsersQuery = (status?: AccountStatus) =>
  useQuery({ queryKey: ["admin", "users", status ?? "all"], queryFn: () => getAdminUsers(status) });
export function useSetUserStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" | "ban" }) =>
      setUserStatus(id, action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
}

// ---------- tasks ----------
export const useTasksQuery = (filters?: TaskFilters) => {
  const g = useGroupId();
  return useQuery({
    queryKey: [...tasksKey(g), filters ?? {}],
    queryFn: () => getTasks(g, filters),
  });
};
export const useTaskQuery = (id: string | null) => {
  const g = useGroupId();
  return useQuery({
    queryKey: taskKey(g, id ?? ""),
    queryFn: () => getTask(g, id!),
    enabled: Boolean(id),
  });
};
export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: async ({
      task,
      assigneeIds,
    }: {
      task: CreateTaskRequest;
      assigneeIds: string[];
    }) => {
      const currentUser = queryClient.getQueryData<Me>(meKey);
      const beforeIds = new Set(
        (currentUser ? await getTasks(g, { createdBy: currentUser.id }) : []).map(
          (item) => item.id,
        ),
      );
      let created = await createTask(g, task);
      if (!created?.id && currentUser) {
        const createdByUser = await getTasks(g, { createdBy: currentUser.id });
        created = createdByUser
          .filter((item) => !beforeIds.has(item.id))
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
      }
      if (assigneeIds.length && !created?.id)
        throw new Error(i18n.t("task.taskCreateMissingId"));
      if (assigneeIds.length && created)
        await assignTaskUsers(g, created.id, assigneeIds);
      return created;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey(g) }),
  });
}
export function useTaskStatusMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      updateTaskStatus(g, id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey(g) }),
  });
}
export function useRecreateTaskMutation() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RecreateTaskRequest }) =>
      recreateTask(g, id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey(g) }),
  });
}
// Detail keys sit under the list key, so invalidating the list refreshes both.
function useRefreshTasks() {
  const queryClient = useQueryClient();
  const g = useGroupId();
  return () => queryClient.invalidateQueries({ queryKey: tasksKey(g) });
}
export function useUpdateTaskMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateTaskRequest }) => updateTask(g, id, body),
    onSuccess: refresh,
  });
}
export function useDeleteTaskMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({ mutationFn: (id: string) => deleteTask(g, id), onSuccess: refresh });
}
export function useAssignTaskUsersMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id, userIds }: { id: string; userIds: string[] }) => assignTaskUsers(g, id, userIds),
    onSuccess: refresh,
  });
}
export function useCreateSubtaskMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) => createSubtask(g, taskId, title),
    onSuccess: refresh,
  });
}
export function useSubtaskStatusMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; taskId: string; status: TaskStatus }) =>
      updateSubtaskStatus(g, id, status),
    onSuccess: refresh,
  });
}
export function useUpdateSubtaskMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; taskId: string; title: string }) =>
      updateSubtaskTitle(g, id, title),
    onSuccess: refresh,
  });
}
export function useDeleteSubtaskMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id }: { id: string; taskId: string }) => deleteSubtask(g, id),
    onSuccess: refresh,
  });
}
export function useAssignSubtaskUsersMutation() {
  const g = useGroupId();
  const refresh = useRefreshTasks();
  return useMutation({
    mutationFn: ({ id, userIds }: { id: string; taskId: string; userIds: string[] }) =>
      assignSubtaskUsers(g, id, userIds),
    onSuccess: refresh,
  });
}
