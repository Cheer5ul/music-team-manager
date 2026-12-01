import {
  useEffect,
  useState,
  type ComponentProps,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { Link, NavLink, Outlet, useMatch, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AudioWaveform,
  CalendarDays,
  Check,
  ChevronsUpDown,
  Bell,
  KeyRound,
  ListTodo,
  LogOut,
  Moon,
  Eye,
  EyeOff,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Users,
} from "lucide-react";
import { Toaster } from "sonner";
import { cn } from "./lib";
import type { User } from "./types";
import { setAppLanguage } from "./i18n";
import { apiClient, getApiErrorMessage } from "./api/client";
import { AnimatePresence, motion } from "framer-motion";
import axios from "axios";
import { lastGroup, useAdminUsersQuery, useGroupsQuery, useLogoutMutation, useMeQuery } from "./api/hooks";
import { useConfirm } from "./confirm";

export function Button({
  className,
  variant = "primary",
  icon,
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "ghost";
  icon?: ReactNode;
}) {
  return (
    <button
      className={cn(
        "focus-ring inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
        variant === "primary" &&
          "bg-stone-900 text-white hover:bg-stone-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300",
        variant === "secondary" &&
          "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800",
        variant === "ghost" &&
          "text-stone-500 hover:bg-stone-100 hover:text-stone-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100",
        className,
      )}
      {...props}
    >
      {icon}
      {props.children}
    </button>
  );
}
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "max-w-full rounded-xl border border-stone-200 bg-white dark:border-neutral-800 dark:bg-neutral-900",
        className,
      )}
      {...props}
    />
  );
}
export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "focus-ring w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100 dark:placeholder:text-neutral-400",
        className,
      )}
      {...props}
    />
  );
}
/** Password field with a show/hide toggle. */
export function PasswordInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <div className={cn("relative", className)}>
      <Input {...props} type={visible ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
        title={visible ? t("auth.hidePassword") : t("auth.showPassword")}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-stone-400 hover:text-stone-700 dark:hover:text-neutral-200"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** Logout behind a confirmation: one stray click should not end the session. */
export function useConfirmedLogout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const logout = useLogoutMutation();
  return async () => {
    if (!(await confirm({ title: t("auth.logoutConfirm"), confirmLabel: t("auth.logout") }))) return;
    logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) });
  };
}

const avatarColors = ["#d9e1ff", "#d8f3df", "#f6dfc7", "#eeddf5", "#d6eff0"];
export function Avatar({
  user,
  size = "md",
}: {
  user: User;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation();
  const s = {
    sm: "h-6 w-6 text-[10px]",
    md: "h-8 w-8 text-xs",
    lg: "h-12 w-12 text-base",
  }[size];
  const color =
    avatarColors[
      Array.from(user.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        avatarColors.length
    ];
  return (
    <div
      title={user.username ?? t("common.unassigned")}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold text-stone-700",
        s,
      )}
      style={{ backgroundColor: color }}
    >
      {user.username?.[0]?.toUpperCase() ?? "?"}
    </div>
  );
}
export function AvatarGroup({ users }: { users: User[] | null | undefined }) {
  return users?.length ? (
    <div className="flex max-w-full overflow-hidden -space-x-1.5">
      {users.map((user) => (
        <Avatar key={user.id} user={user} size="sm" />
      ))}
    </div>
  ) : null;
}
export function PageHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-950 dark:text-neutral-100 sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm text-stone-500 dark:text-neutral-400">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

const readTheme = () => {
  const saved = localStorage.getItem("theme");
  return saved
    ? saved === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
};
const applyTheme = (dark: boolean) =>
  document.documentElement.classList.toggle("dark", dark);
export function ThemeInitializer() {
  useEffect(() => {
    applyTheme(readTheme());
  }, []);
  return null;
}
export function ThemeToaster() {
  const [dark, setDark] = useState(readTheme);
  useEffect(() => {
    const syncTheme = () => setDark(readTheme());
    window.addEventListener("themechange", syncTheme);
    return () => window.removeEventListener("themechange", syncTheme);
  }, []);
  return <Toaster theme={dark ? "dark" : "light"} richColors />;
}
function ThemeToggle() {
  const { t } = useTranslation();
  const [dark, setDark] = useState(readTheme);
  useEffect(() => {
    applyTheme(dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
    window.dispatchEvent(new Event("themechange"));
  }, [dark]);
  return (
    <button
      type="button"
      aria-label={dark ? t("theme.toLight") : t("theme.toDark")}
      onClick={() => setDark((value) => !value)}
      className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
function LanguageToggle() {
  const { i18n, t } = useTranslation();
  const next = i18n.language === "ru" ? "en" : "ru";
  return (
    <button
      type="button"
      aria-label={t("language.switch")}
      onClick={() => setAppLanguage(next)}
      className="focus-ring rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-stone-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
    >
      {i18n.language === "ru" ? t("language.en") : t("language.ru")}
    </button>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Shows the current group and switches between groups; also the way to create or join one. */
export function GroupSwitcher({ groupId }: { groupId?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const groups = useGroupsQuery();
  const [open, setOpen] = useState(false);
  const current = groups.data?.find((g) => g.id === groupId);
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("groups.switch")}
        onClick={() => setOpen((v) => !v)}
        className="focus-ring flex w-full items-center gap-2.5 rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-left text-sm transition hover:bg-stone-50 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-violet-600 text-[11px] font-semibold text-white">
          {current ? initials(current.name) : <Users size={14} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{current?.name ?? t("groups.choose")}</span>
          {current && (
            <span className="block text-xs text-stone-500 dark:text-neutral-400">
              {t("groups.members", { count: current.memberCount })}
            </span>
          )}
        </span>
        <ChevronsUpDown size={15} className="shrink-0 text-stone-400" />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-stone-200 bg-white p-1 shadow-xl dark:border-neutral-700 dark:bg-neutral-900"
            >
              {groups.data?.map((g) => (
                <button
                  key={g.id}
                  role="menuitem"
                  onClick={() => go(`/g/${g.id}/today`)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-neutral-800"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-stone-200 text-[10px] font-semibold text-stone-700 dark:bg-neutral-700 dark:text-neutral-200">
                    {initials(g.name)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{g.name}</span>
                  {g.id === groupId && <Check size={15} className="text-violet-600" />}
                </button>
              ))}
              {groups.data?.length ? <div className="my-1 border-t border-stone-100 dark:border-neutral-800" /> : null}
              <button
                role="menuitem"
                onClick={() => go("/welcome?mode=create")}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-stone-600 hover:bg-stone-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <Plus size={15} /> {t("groups.create")}
              </button>
              <button
                role="menuitem"
                onClick={() => go("/welcome?mode=join")}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-stone-600 hover:bg-stone-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <KeyRound size={15} /> {t("groups.joinByCode")}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function AdminLink({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const pending = useAdminUsersQuery("Pending");
  const count = pending.data?.length ?? 0;
  return (
    <NavLink
      to="/admin"
      className={({ isActive }) =>
        cn(
          compact
            ? "flex flex-none items-center gap-1 rounded-md px-2 py-1.5 text-xs"
            : "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
          isActive
            ? "bg-stone-100 font-medium text-stone-950 dark:bg-neutral-800 dark:text-neutral-100"
            : "text-stone-500 hover:bg-stone-50 hover:text-stone-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100",
        )
      }
    >
      <ShieldCheck size={compact ? 14 : 17} />
      <span className="flex-1">{t("nav.admin")}</span>
      {count > 0 && (
        <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
          {count}
        </span>
      )}
    </NavLink>
  );
}

function UserMenu() {
  const { t } = useTranslation();
  const me = useMeQuery();
  const logout = useConfirmedLogout();
  if (!me.data) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
      <Avatar user={me.data} size="sm" />
      <span className="min-w-0 flex-1 truncate text-sm">{me.data.username}</span>
      <button
        type="button"
        aria-label={t("auth.logout")}
        title={t("auth.logout")}
        onClick={logout}
        className="focus-ring rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
      >
        <LogOut size={15} />
      </button>
    </div>
  );
}

export function AppShell() {
  const { t } = useTranslation();
  const groups = useGroupsQuery();
  const routeGroupId = useMatch("/g/:groupId/*")?.params.groupId;
  // Outside a group (e.g. /admin) keep the last group's navigation, if it is still ours.
  const groupId = routeGroupId ?? groups.data?.find((g) => g.id === lastGroup())?.id;
  const me = useMeQuery();
  const isAdmin = Boolean(me.data?.isSiteAdmin);
  const [notificationModal, setNotificationModal] = useState(false);
  const [notificationsLinked, setNotificationsLinked] = useState(false);
  const [notificationPending, setNotificationPending] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [notificationNotice, setNotificationNotice] = useState("");
  const [notificationErrorStage, setNotificationErrorStage] = useState<"status" | "action">("status");
  const openCreate = () => window.dispatchEvent(new Event("open-new-task"));
  const openNotifications = async () => {
    setNotificationModal(true);
    setNotificationError("");
    setNotificationNotice("");
    setNotificationPending(true);
    try {
      const response = await apiClient.get<{ isLinked: boolean }>("/notifications/telegram/status");
      setNotificationsLinked(response.data.isLinked);
    } catch (error) {
      setNotificationErrorStage("status");
      setNotificationError(getApiErrorMessage(error));
    } finally {
      setNotificationPending(false);
    }
  };
  const updateNotifications = async () => {
    setNotificationPending(true);
    setNotificationError("");
    setNotificationNotice("");
    try {
      if (notificationsLinked) {
        await apiClient.post("/notifications/telegram/unlink");
        setNotificationsLinked(false);
      } else {
        const response = await apiClient.post<unknown>("/notifications/telegram/link");
        const data = response.data;
        const link = typeof data === "string"
          ? data
          : data && typeof data === "object" && "url" in data
            ? String(data.url)
            : data && typeof data === "object" && "link" in data
              ? String(data.link)
              : "";
        if (!link) throw new Error(t("notifications.linkFailed"));
        window.location.assign(link);
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const data = error.response?.data as {
          type?: string;
          errors?: Array<{ code?: string; description?: string }>;
          detail?: string;
        } | undefined;
        const code = data?.errors?.[0]?.code ?? data?.type;
        if (code === "Telegram.TelegramRegistrationLinkStillValid") {
          const message = data?.errors?.[0]?.description ?? data?.detail ?? "";
          const link = message.match(/https?:\/\/\S+/)?.[0]?.replace(/[),.;]+$/, "");
          if (link) {
            window.location.assign(link);
            return;
          }
          setNotificationNotice(t("notifications.linkAlreadyCreated"));
          setNotificationErrorStage("action");
          setNotificationPending(false);
          return;
        }
      }
      setNotificationErrorStage("action");
      setNotificationError(getApiErrorMessage(error));
    } finally {
      setNotificationPending(false);
    }
  };
  const nav = groupId
    ? [
        { to: `/g/${groupId}/today`, label: t("nav.today"), icon: CalendarDays },
        { to: `/g/${groupId}/tasks`, label: t("nav.tasks"), icon: ListTodo },
        { to: `/g/${groupId}/team`, label: t("nav.team"), icon: Users },
        { to: `/g/${groupId}/settings`, label: t("nav.settings"), icon: Settings },
      ]
    : [];
  const brandClass =
    "flex items-center gap-2.5 rounded-lg px-2 font-semibold tracking-tight transition-opacity hover:opacity-70";
  return (
    <>
      <div className="min-h-screen max-w-full overflow-x-hidden bg-stone-50 text-stone-900 dark:bg-neutral-950 dark:text-neutral-100">
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-stone-200 bg-white px-4 py-5 dark:border-neutral-800 dark:bg-neutral-900 md:flex">
          <Link to="/" className={cn("mb-6", brandClass)}>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-stone-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
              <AudioWaveform size={17} />
            </div>
            <span>{t("appName")}</span>
          </Link>
          <div className="mb-5">
            <GroupSwitcher groupId={groupId} />
          </div>
          <nav className="space-y-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
                    isActive
                      ? "bg-stone-100 font-medium text-stone-950 dark:bg-neutral-800 dark:text-neutral-100"
                      : "text-stone-500 hover:bg-stone-50 hover:text-stone-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100",
                  )
                }
              >
                <item.icon size={17} />
                {item.label}
              </NavLink>
            ))}
          <button
            type="button"
            className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition text-stone-500 hover:bg-stone-50 hover:text-stone-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            onClick={openNotifications}
          >
            <Bell size={17} />
            {t("notifications.connect")}
          </button>
          {isAdmin && <AdminLink />}
          </nav>
          <div className="mt-auto border-t border-stone-100 pt-3 dark:border-neutral-800">
            <UserMenu />
          </div>
        </aside>
        <main className="min-w-0 md:pl-60">
          <header className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50/95 px-4 py-3 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95 md:px-8">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <Link to="/" className={cn("min-w-0 md:hidden", brandClass)}>
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-stone-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
                  <AudioWaveform size={16} />
                </div>
                <span className="truncate">{t("appName")}</span>
              </Link>
              <div className="hidden md:block" />
              <div className="flex items-center gap-2">
                <LanguageToggle />
                <ThemeToggle />
                {groupId && (
                  <Button
                    className="shrink-0"
                    aria-label={t("task.new")}
                    onClick={openCreate}
                    icon={<Plus size={16} />}
                  >
                    <span className="hidden sm:inline">{t("task.new")}</span>
                  </Button>
                )}
              </div>
            </div>
          </header>
          <div className="mx-auto max-w-6xl px-4 py-7 md:px-8">
            <div className="mb-3 space-y-1 md:hidden">
              <GroupSwitcher groupId={groupId} />
              <UserMenu />
            </div>
            <div className="mb-5 flex gap-1 overflow-x-auto border-b border-stone-200 pb-3 dark:border-neutral-800 md:hidden">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "flex flex-none items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs",
                      isActive
                        ? "bg-stone-200 text-stone-950 dark:bg-neutral-800 dark:text-neutral-100"
                        : "text-stone-500 dark:text-neutral-400",
                    )
                  }
                >
                  <item.icon className="shrink-0" size={14} />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
              <button
                type="button"
                className="focus-ring flex flex-none items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs text-stone-500 transition hover:bg-stone-100 hover:text-stone-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                onClick={openNotifications}
              >
                <Bell className="shrink-0" size={14} />
                <span>{t("notifications.connect")}</span>
              </button>
              {isAdmin && <AdminLink compact />}
            </div>
            <Outlet />
          </div>
        </main>
      </div>
      <AnimatePresence>
        {notificationModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-stone-950/20 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setNotificationModal(false);
            }}
          >
            <Card className="w-full max-w-md p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{t("notifications.title")}</h2>
                <button
                  type="button"
                  aria-label={t("common.close")}
                  onClick={() => setNotificationModal(false)}
                  className="rounded p-1 text-stone-500 hover:bg-stone-100 dark:hover:bg-neutral-800"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <p className="mt-4 text-sm text-stone-700 dark:text-neutral-300">
                {notificationPending
                  ? t("common.loading")
                  : notificationsLinked
                    ? t("notifications.unlinkPrompt")
                    : t("notifications.linkPrompt")}
              </p>
              {notificationError && (
                <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">
                  {notificationError}
                </p>
              )}
              {notificationNotice && (
                <p role="status" className="mt-4 text-sm text-stone-600 dark:text-neutral-400">
                  {notificationNotice}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setNotificationModal(false)}>
                  {t("notifications.no")}
                </Button>
                {!notificationPending && !notificationError && (
                  <Button type="button" onClick={updateNotifications}>
                    {t("notifications.yes")}
                  </Button>
                )}
                {notificationError && !notificationPending && (
                  <Button
                    type="button"
                    onClick={notificationErrorStage === "status" ? openNotifications : updateNotifications}
                  >
                    {t("common.retry")}
                  </Button>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
export function AuthShell({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 dark:bg-neutral-950">
      <section className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-stone-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
            <AudioWaveform size={18} />
          </div>
          <span className="font-semibold tracking-tight dark:text-neutral-100">
            {t("appName")}
          </span>
        </div>
        <Card className="p-6 sm:p-8">
          <div className="mb-4 flex justify-end">
            <button
              aria-label={t("language.switch")}
              onClick={() =>
                setAppLanguage(i18n.language === "ru" ? "en" : "ru")
              }
              className="text-xs font-semibold text-stone-500 dark:text-neutral-400"
            >
              {i18n.language === "ru" ? "EN" : "RU"}
            </button>
          </div>
          <h1 className="text-xl font-semibold text-stone-950 dark:text-neutral-100">
            {title}
          </h1>
          <div className="mt-6">{children}</div>
        </Card>
        <p className="mt-5 text-center text-sm text-stone-500 dark:text-neutral-400">
          {footer}
        </p>
      </section>
    </main>
  );
}
