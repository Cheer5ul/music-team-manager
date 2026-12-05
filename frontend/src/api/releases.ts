import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import { useGroupId } from "./hooks";
import type { MyRelease, ReleaseDetails, ReleaseSummary } from "../types";

export interface NewStep {
  title: string;
  dueDate: string;
}

const releasesKey = (g: string) => ["groups", g, "releases"] as const;
const releaseKey = (g: string, id: string) => ["groups", g, "releases", id] as const;

export const useReleasesQuery = () => {
  const g = useGroupId();
  return useQuery({
    queryKey: releasesKey(g),
    queryFn: async () => (await apiClient.get<ReleaseSummary[]>(`/groups/${g}/releases`)).data,
  });
};

/** Every release the user can open: personal ones and those of their projects. */
export const myReleasesKey = ["me", "releases"] as const;
export const useMyReleasesQuery = () =>
  useQuery({
    queryKey: myReleasesKey,
    queryFn: async () => (await apiClient.get<MyRelease[]>("/me/releases")).data,
  });

export const useReleaseQuery = (id: string) => {
  const g = useGroupId();
  return useQuery({
    queryKey: releaseKey(g, id),
    queryFn: async () => (await apiClient.get<ReleaseDetails>(`/groups/${g}/releases/${id}`)).data,
  });
};

/** Every release change can touch steps, which are tasks: refresh releases and task lists alike. */
function useReleaseMutation<T, R>(fn: (g: string, body: T) => Promise<R>) {
  const g = useGroupId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: T) => fn(g, body),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: releasesKey(g) }),
        queryClient.invalidateQueries({ queryKey: ["groups", g, "tasks"] }),
        queryClient.invalidateQueries({ queryKey: ["me", "tasks"] }),
        queryClient.invalidateQueries({ queryKey: myReleasesKey }),
      ]),
  });
}

export const useCreateReleaseMutation = () =>
  useReleaseMutation(async (g, body: { title: string; releaseDate: string; steps: NewStep[] }) =>
    (await apiClient.post<{ id: string }>(`/groups/${g}/releases`, body)).data);

export const useUpdateReleaseMutation = () =>
  useReleaseMutation((g, { id, ...body }: { id: string; title?: string; releaseDate?: string }) =>
    apiClient.patch(`/groups/${g}/releases/${id}`, body));

export function useDeleteReleaseMutation() {
  const g = useGroupId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/groups/${g}/releases/${id}`),
    onSuccess: (_, id) => {
      // Skip the deleted release itself: refetching it 404s with retries, and awaiting that kept the dialog stuck open.
      // Not awaited, so the caller closes the dialog and leaves the page at once (same fix as task delete).
      void queryClient.invalidateQueries({ queryKey: releasesKey(g), predicate: (q) => q.queryKey[3] !== id });
      void queryClient.invalidateQueries({ queryKey: ["groups", g, "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["me", "tasks"] });
      void queryClient.invalidateQueries({ queryKey: myReleasesKey });
    },
  });
}

export const useAddStepMutation = () =>
  useReleaseMutation(async (g, { releaseId, ...body }: { releaseId: string } & NewStep) =>
    (await apiClient.post<{ id: string }>(`/groups/${g}/releases/${releaseId}/steps`, body)).data);

export const useUpdateStepMutation = () =>
  useReleaseMutation(
    (g, { releaseId, stepId, ...body }: { releaseId: string; stepId: string; title?: string; dueDate?: string; done?: boolean }) =>
      apiClient.patch(`/groups/${g}/releases/${releaseId}/steps/${stepId}`, body),
  );

export const useDeleteStepMutation = () =>
  useReleaseMutation((g, { releaseId, stepId }: { releaseId: string; stepId: string }) =>
    apiClient.delete(`/groups/${g}/releases/${releaseId}/steps/${stepId}`));

export const useReorderStepsMutation = () =>
  useReleaseMutation((g, { releaseId, stepIds }: { releaseId: string; stepIds: string[] }) =>
    apiClient.put(`/groups/${g}/releases/${releaseId}/steps/order`, { stepIds }));
