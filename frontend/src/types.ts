export type TaskStatus = "ToDo" | "InProgress" | "Done";

export interface User {
  id: string;
  username: string;
  /** Changes on every upload; null/undefined means no avatar. */
  avatarVersion?: number | null;
}

export type AccountStatus = "Pending" | "Approved" | "Rejected" | "Banned";

export interface Me extends User {
  status: AccountStatus;
  isSiteAdmin: boolean;
  /** Null until the intro tour is finished or skipped. */
  onboardingDoneAt: string | null;
}

export type GroupRole = "Owner" | "Member";

export interface Group {
  id: string;
  name: string;
  role: GroupRole;
  memberCount: number;
  createdAt: string;
}

export interface GroupMember {
  userId: string;
  username: string;
  role: GroupRole;
  joinedAt: string;
  avatarVersion: number | null;
}

export interface Invite {
  id: string;
  code: string;
  createdAt: string;
  expiresAt: string;
  maxUses: number | null;
  usedCount: number;
}

export interface AdminUser {
  id: string;
  username: string;
  status: AccountStatus;
  isSiteAdmin: boolean;
  createdAt: string;
}

export interface Subtask {
  id: string;
  title: string | null;
  status: TaskStatus;
  isOverdue: boolean;
  taskId: string;
  assignees?: User[] | null;
}

export interface Task {
  id: string;
  title: string | null;
  description: string | null;
  /** Start of the task. */
  dueDate: string;
  /** Length from dueDate; null is a plain deadline (drawn one hour long). */
  durationMinutes?: number | null;
  createdAt: string;
  status: TaskStatus;
  isOverdue: boolean;
  createdBy: string;
  recreatedFromTaskId: string | null;
  assignees: User[] | null;
  subtasks: Subtask[] | null;
  /** Only in cross-project lists (my tasks, calendar). */
  groupId?: string | null;
  groupName?: string | null;
  /** Set when the task is a step of a release. */
  releaseId?: string | null;
  releaseTitle?: string | null;
}

export interface ReleaseSummary {
  id: string;
  title: string;
  releaseDate: string;
  stepCount: number;
  doneCount: number;
}

export interface ReleaseStep {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
  position: number;
}

export interface ReleaseDetails {
  id: string;
  title: string;
  releaseDate: string;
  steps: ReleaseStep[];
}

export interface UserStats {
  completedTasks: number;
  missedTasks: number;
}
export interface ProblemDetails {
  type?: string;
  title?: string;
  detail?: string;
  status?: number;
  errors?: Array<{ code: string; description: string }>;
}
