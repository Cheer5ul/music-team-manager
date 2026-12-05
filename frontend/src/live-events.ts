import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { apiBaseUrl } from "./api/client";

interface TaskChange {
  groupId: string;
  groupName: string;
  actorId: string;
  actorName: string;
  kind: "created" | "updated" | "deleted";
}

/**
 * Keeps task lists live: the server streams a "tasks" event whenever a project's tasks change.
 * EventSource reconnects by itself; after a drop everything is refetched, since events may have been missed.
 */
export function useLiveEvents(myId: string | undefined) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();
  useEffect(() => {
    if (!myId) return;
    const source = new EventSource(`${apiBaseUrl}/events`, { withCredentials: true });
    let dropped = false;
    let planned = false;
    // The server ends each stream after a while so its auth check runs again; that reconnect needs no refetch.
    source.addEventListener("bye", () => (planned = true));
    source.addEventListener("error", () => {
      dropped = !planned;
      planned = false;
    });
    source.addEventListener("open", () => {
      if (dropped) void queryClient.invalidateQueries();
      dropped = false;
    });
    source.addEventListener("tasks", (event) => {
      const change = JSON.parse((event as MessageEvent<string>).data) as TaskChange;
      void queryClient.invalidateQueries({ queryKey: ["me", "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["me", "releases"] });
      void queryClient.invalidateQueries({ queryKey: ["groups", change.groupId] });
      if (change.actorId !== myId && change.kind === "created")
        toast(t("live.created", { name: change.actorName, project: change.groupName }), {
          action: { label: t("live.open"), onClick: () => navigate(`/p/${change.groupId}`) },
          duration: 8000,
        });
    });
    return () => source.close();
  }, [myId, queryClient, navigate, t]);
}
