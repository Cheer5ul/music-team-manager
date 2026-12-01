import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AppShell, ThemeInitializer, ThemeToaster } from "./components";
import { LoginPage, RegisterPage, TasksPage, TodayPage } from "./pages";
import { AdminPage, BlockedScreen, OfflineScreen, PendingScreen, SettingsPage, TeamPage, WelcomePage } from "./group-pages";
import { CreateTaskModal } from "./task-modals";
import { isUnauthorized, lastGroup, rememberGroup, useGroupsQuery, useMeQuery } from "./api/hooks";

function Loading() {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-screen place-items-center text-sm text-stone-500">
      {t("common.loading")}
    </main>
  );
}

/** Signed in and approved, otherwise the matching screen. */
function SessionGate() {
  const session = useMeQuery();
  // Keep showing the app while a background refetch fails; a server restart is not a logout.
  if (session.data) {
    if (session.data.status === "Pending") return <PendingScreen />;
    if (session.data.status !== "Approved") return <BlockedScreen />;
    return <Outlet />;
  }
  if (session.isPending) return <Loading />;
  if (isUnauthorized(session.error)) return <Navigate to="/login" replace />;
  return <OfflineScreen onRetry={() => session.refetch()} />;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const session = useMeQuery();
  if (session.isPending) return <Loading />;
  return session.data ? <Navigate to="/" replace /> : <>{children}</>;
}

/** "/" opens the last group, the first group, or onboarding when there is none. */
function HomeRedirect() {
  const groups = useGroupsQuery();
  if (groups.isPending) return <Loading />;
  const list = groups.data ?? [];
  if (!list.length) return <Navigate to="/welcome" replace />;
  const target = list.find((g) => g.id === lastGroup()) ?? list[0];
  return <Navigate to={`/g/${target.id}/today`} replace />;
}

function GroupGuard() {
  const { t } = useTranslation();
  const { groupId } = useParams();
  const groups = useGroupsQuery();
  const known = groups.data?.some((g) => g.id === groupId);

  useEffect(() => {
    if (known && groupId) rememberGroup(groupId);
  }, [known, groupId]);
  useEffect(() => {
    if (groups.isSuccess && !known) toast.error(t("groups.notFound"));
  }, [groups.isSuccess, known, t]);

  if (groups.isPending) return <Loading />;
  if (!known) return <Navigate to="/" replace />;
  return (
    <>
      <Outlet />
      <CreateTaskModal />
    </>
  );
}

export function App() {
  return (
    <>
      <ThemeInitializer />
      <ThemeToaster />
      <Routes>
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route element={<SessionGate />}>
          <Route index element={<HomeRedirect />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route element={<AppShell />}>
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/g/:groupId" element={<GroupGuard />}>
              <Route index element={<Navigate to="today" replace />} />
              <Route path="today" element={<TodayPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
