import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  AudioWaveform,
  Ban,
  Check,
  Copy,
  Crown,
  Hourglass,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShieldX,
  WifiOff,
  Trash2,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { Avatar, Button, Card, Input, PageHeader, useConfirmedLogout } from "./components";
import { useConfirm } from "./confirm";
import { getApiErrorMessage } from "./api/client";
import {
  useAdminUsersQuery,
  useCreateGroupMutation,
  useCreateInviteMutation,
  useDeleteGroupMutation,
  useGroupId,
  useGroupsQuery,
  useInvitesQuery,
  useJoinGroupMutation,
  useMeQuery,
  useMembersQuery,
  useRemoveMemberMutation,
  useRenameGroupMutation,
  useRevokeInviteMutation,
  useSetUserStatusMutation,
  useTasksQuery,
  useUserStatsQuery,
} from "./api/hooks";
import { cn, formatDate, pageMotion } from "./lib";
import type { AccountStatus, GroupMember, Invite, Task } from "./types";

// ---------- full-screen states ----------

function CenteredScreen({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 dark:bg-neutral-950">
      <motion.section {...pageMotion} className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
          {icon}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-950 dark:text-neutral-100">{title}</h1>
        <div className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-neutral-400">{children}</div>
      </motion.section>
    </main>
  );
}

function LogoutButton() {
  const { t } = useTranslation();
  const logout = useConfirmedLogout();
  return (
    <Button variant="ghost" icon={<LogOut size={15} />} onClick={logout}>
      {t("auth.logout")}
    </Button>
  );
}

export function PendingScreen() {
  const { t } = useTranslation();
  const me = useMeQuery();
  return (
    <CenteredScreen icon={<Hourglass size={26} />} title={t("pending.title", { name: me.data?.username })}>
      <p>{t("pending.text")}</p>
      <p className="mt-2 text-stone-500 dark:text-neutral-500">{t("pending.auto")}</p>
      <div className="mt-8 flex justify-center gap-2">
        <Button
          variant="secondary"
          icon={<RefreshCw size={15} className={cn(me.isFetching && "animate-spin")} />}
          onClick={() => me.refetch()}
        >
          {t("pending.check")}
        </Button>
        <LogoutButton />
      </div>
    </CenteredScreen>
  );
}

export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <CenteredScreen icon={<WifiOff size={26} />} title={t("offline.title")}>
      <p>{t("offline.text")}</p>
      <div className="mt-8 flex justify-center">
        <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </CenteredScreen>
  );
}

export function BlockedScreen() {
  const { t } = useTranslation();
  return (
    <CenteredScreen icon={<ShieldX size={26} />} title={t("blocked.title")}>
      <p>{t("blocked.text")}</p>
      <div className="mt-8 flex justify-center">
        <LogoutButton />
      </div>
    </CenteredScreen>
  );
}

// ---------- onboarding: create or join ----------

/** Shows a typed code as XXXX-XXXX while keeping only valid characters. */
const formatCode = (raw: string) => {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
};

export function WelcomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const me = useMeQuery();
  const groups = useGroupsQuery();
  const create = useCreateGroupMutation();
  const join = useJoinGroupMutation();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const mode = params.get("mode");
  const hasGroups = Boolean(groups.data?.length);

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const group = await create.mutateAsync(name.trim());
      toast.success(t("welcome.created", { name: group.name }));
      navigate(`/g/${group.id}/team`, { replace: true });
    } catch {}
  };
  const submitJoin = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const group = await join.mutateAsync(code);
      toast.success(t("welcome.joined", { name: group.name }));
      navigate(`/g/${group.id}/today`, { replace: true });
    } catch {}
  };

  const card = (active: boolean) =>
    cn("p-6 transition", active && "ring-2 ring-violet-500/60 dark:ring-violet-400/50");

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-10 dark:bg-neutral-950 sm:py-16">
      <motion.div {...pageMotion} className="mx-auto max-w-3xl">
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-semibold tracking-tight">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-stone-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
              <AudioWaveform size={17} />
            </div>
            {t("appName")}
          </div>
          {me.data?.isSiteAdmin && (
            <Link to="/admin" className="ml-auto mr-4 text-sm font-medium text-violet-700 hover:underline dark:text-violet-300">
              {t("admin.title")}
            </Link>
          )}
          {hasGroups ? (
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:hover:text-neutral-100">
              <ArrowLeft size={15} /> {t("welcome.back")}
            </Link>
          ) : (
            <LogoutButton />
          )}
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-stone-950 dark:text-neutral-100 sm:text-4xl">
          {hasGroups ? t("welcome.titleMore") : t("welcome.title", { name: me.data?.username })}
        </h1>
        <p className="mt-3 max-w-xl text-stone-600 dark:text-neutral-400">{t("welcome.subtitle")}</p>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card className={card(mode === "create")}>
            <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              <Plus size={20} />
            </div>
            <h2 className="font-semibold">{t("welcome.createTitle")}</h2>
            <p className="mt-1 text-sm text-stone-500 dark:text-neutral-400">{t("welcome.createText")}</p>
            <form onSubmit={submitCreate} className="mt-5 space-y-3">
              <Input
                autoFocus={mode !== "join"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("welcome.namePlaceholder")}
                maxLength={100}
                aria-label={t("welcome.nameLabel")}
                required
              />
              {create.isError && <p className="text-sm text-red-700">{getApiErrorMessage(create.error)}</p>}
              <Button className="w-full" disabled={create.isPending || !name.trim()}>
                {create.isPending ? t("common.creating") : t("welcome.createButton")}
              </Button>
            </form>
          </Card>

          <Card className={card(mode === "join")}>
            <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <KeyRound size={20} />
            </div>
            <h2 className="font-semibold">{t("welcome.joinTitle")}</h2>
            <p className="mt-1 text-sm text-stone-500 dark:text-neutral-400">{t("welcome.joinText")}</p>
            <form onSubmit={submitJoin} className="mt-5 space-y-3">
              <Input
                autoFocus={mode === "join"}
                value={code}
                onChange={(e) => setCode(formatCode(e.target.value))}
                placeholder="K7M2-QXPA"
                aria-label={t("welcome.codeLabel")}
                className="font-mono text-base tracking-[0.2em]"
                autoComplete="off"
                spellCheck={false}
                required
              />
              {join.isError && <p className="text-sm text-red-700">{getApiErrorMessage(join.error)}</p>}
              <Button className="w-full" variant="secondary" disabled={join.isPending || code.length < 9}>
                {join.isPending ? t("auth.pleaseWait") : t("welcome.joinButton")}
              </Button>
            </form>
          </Card>
        </div>
        <p className="mt-6 text-sm text-stone-500 dark:text-neutral-500">{t("welcome.hint")}</p>
      </motion.div>
    </main>
  );
}

// ---------- team ----------

function InvitesCard() {
  const { t } = useTranslation();
  const invites = useInvitesQuery(true);
  const create = useCreateInviteMutation();
  const revoke = useRevokeInviteMutation();

  const copy = async (invite: Invite) => {
    try {
      await navigator.clipboard.writeText(invite.code);
      toast.success(t("team.copied", { code: invite.code }));
    } catch {
      toast.info(t("team.copyFailed", { code: invite.code }));
    }
  };
  const make = async (body: { maxUses?: number }) => {
    try {
      await copy(await create.mutateAsync(body));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold">{t("team.inviteTitle")}</h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-neutral-400">{t("team.inviteText")}</p>
        </div>
        <div className="flex shrink-0 gap-2 whitespace-nowrap">
          <Button onClick={() => make({})} disabled={create.isPending} icon={<Plus size={15} />}>
            {t("team.newCode")}
          </Button>
          <Button variant="secondary" onClick={() => make({ maxUses: 1 })} disabled={create.isPending}>
            {t("team.oneTime")}
          </Button>
        </div>
      </div>

      {invites.data?.length ? (
        <ul className="mt-5 space-y-2">
          {invites.data.map((invite) => (
            <li
              key={invite.id}
              className="flex flex-col gap-3 rounded-lg border border-stone-200 px-3 py-2.5 dark:border-neutral-800 sm:flex-row sm:items-center"
            >
              <span className="font-mono text-lg font-semibold tracking-[0.15em]">{invite.code}</span>
              <span className="flex-1 text-xs text-stone-500 dark:text-neutral-400">
                {t("team.validUntil", { date: formatDate(invite.expiresAt) })}
                {" · "}
                {invite.maxUses
                  ? t("team.usesLeft", { count: invite.maxUses - invite.usedCount })
                  : t("team.used", { count: invite.usedCount })}
              </span>
              <div className="flex gap-1.5">
                <Button variant="secondary" className="px-2.5 py-1.5" onClick={() => copy(invite)} icon={<Copy size={14} />}>
                  {t("team.copy")}
                </Button>
                <Button
                  variant="ghost"
                  className="px-2.5 py-1.5"
                  aria-label={t("team.revoke")}
                  title={t("team.revoke")}
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(invite.id)}
                  icon={<Trash2 size={14} />}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        !invites.isPending && <p className="mt-5 text-sm text-stone-500 dark:text-neutral-400">{t("team.noCodes")}</p>
      )}
    </Card>
  );
}

function MemberRow({
  member,
  tasks,
  isMe,
  canRemove,
  onRemove,
}: {
  member: GroupMember;
  tasks: Task[];
  isMe: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const stats = useUserStatsQuery(member.userId);
  const active = tasks.filter((task) => task.status !== "Done").length;
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar user={{ id: member.userId, username: member.username }} size="lg" />
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate font-medium">
            {member.username}
            {isMe && <span className="text-xs font-normal text-stone-400">({t("team.you")})</span>}
          </p>
          <p className="flex items-center gap-1 text-xs text-stone-500 dark:text-neutral-400">
            {member.role === "Owner" ? (
              <>
                <Crown size={12} className="text-amber-500" /> {t("team.owner")}
              </>
            ) : (
              t("team.member")
            )}
          </p>
        </div>
      </div>
      <div className="flex gap-5 text-sm">
        <Stat label={t("team.inWork")} value={active} />
        <Stat label={t("team.done")} value={stats.data?.completedTasks} />
        <Stat label={t("team.missed")} value={stats.data?.missedTasks} warn />
      </div>
      {/* Fixed width keeps the stat columns aligned across rows. */}
      <div className="sm:w-28 sm:text-right">
        {canRemove && (
          <Button
            variant="ghost"
            className="px-2.5 py-1.5"
            onClick={onRemove}
            icon={isMe ? <LogOut size={14} /> : <UserMinus size={14} />}
          >
            {isMe ? t("team.leave") : t("team.remove")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value?: number; warn?: boolean }) {
  return (
    <div className="min-w-14">
      <p className={cn("text-base font-semibold", warn && value ? "text-red-600" : "text-stone-900 dark:text-neutral-100")}>
        {value ?? "–"}
      </p>
      <p className="text-xs text-stone-500 dark:text-neutral-400">{label}</p>
    </div>
  );
}

export function TeamPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const groupId = useGroupId();
  const me = useMeQuery();
  const groups = useGroupsQuery();
  const members = useMembersQuery();
  const tasks = useTasksQuery();
  const remove = useRemoveMemberMutation();
  const confirm = useConfirm();
  const group = groups.data?.find((g) => g.id === groupId);
  const isOwner = group?.role === "Owner";

  const tasksByAssignee = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks.data ?? [])
      for (const assignee of task.assignees ?? []) map.set(assignee.id, [...(map.get(assignee.id) ?? []), task]);
    return map;
  }, [tasks.data]);

  const onRemove = async (member: GroupMember) => {
    const isMe = member.userId === me.data?.id;
    const ok = await confirm({
      title: isMe ? t("team.leaveTitle", { group: group?.name }) : t("team.removeTitle", { name: member.username }),
      text: isMe ? t("team.leaveConfirm") : t("team.removeConfirm"),
      confirmLabel: isMe ? t("team.leave") : t("team.remove"),
      danger: true,
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(member.userId);
      if (isMe) navigate("/", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  if (!group) return null;
  return (
    <motion.div {...pageMotion} className="space-y-6">
      <PageHeader title={group.name} description={t("team.description")} />
      {isOwner && <InvitesCard />}
      <Card className="divide-y divide-stone-100 dark:divide-neutral-800">
        <div className="flex items-center gap-2 px-5 py-3 text-sm font-medium text-stone-700 dark:text-neutral-300">
          <Users size={16} /> {t("groups.members", { count: members.data?.length ?? group.memberCount })}
        </div>
        {members.data?.map((member) => {
          const isMe = member.userId === me.data?.id;
          return (
            <MemberRow
              key={member.userId}
              member={member}
              tasks={tasksByAssignee.get(member.userId) ?? []}
              isMe={isMe}
              // The last owner cannot leave (server enforces it too).
              canRemove={isMe ? member.role !== "Owner" : isOwner}
              onRemove={() => onRemove(member)}
            />
          );
        })}
      </Card>
      {!isOwner && (
        <p className="text-sm text-stone-500 dark:text-neutral-400">{t("team.askOwner")}</p>
      )}
    </motion.div>
  );
}

// ---------- group settings ----------

function SettingsSection({ title, text, children, danger }: { title: string; text?: string; children: ReactNode; danger?: boolean }) {
  return (
    <Card className={cn("p-5", danger && "border-red-200 dark:border-red-900")}>
      <h2 className={cn("font-semibold", danger && "text-red-700 dark:text-red-400")}>{title}</h2>
      {text && <p className="mt-1 text-sm text-stone-500 dark:text-neutral-400">{text}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const groupId = useGroupId();
  const me = useMeQuery();
  const groups = useGroupsQuery();
  const rename = useRenameGroupMutation();
  const remove = useRemoveMemberMutation();
  const deleteGroup = useDeleteGroupMutation();
  const confirm = useConfirm();
  const group = groups.data?.find((g) => g.id === groupId);
  const [name, setName] = useState<string | null>(null);
  if (!group) return null;
  const isOwner = group.role === "Owner";
  const value = name ?? group.name;
  const changed = value.trim() !== group.name && value.trim().length > 0;

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await rename.mutateAsync(value.trim());
      setName(null);
      toast.success(t("settings.saved"));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };
  const leave = async () => {
    const ok = await confirm({
      title: t("team.leaveTitle", { group: group.name }),
      text: t("team.leaveConfirm"),
      confirmLabel: t("team.leave"),
      danger: true,
    });
    if (!ok || !me.data) return;
    try {
      await remove.mutateAsync(me.data.id);
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };
  const destroy = async () => {
    const ok = await confirm({
      title: t("settings.deleteTitle", { group: group.name }),
      text: t("settings.deleteConfirm"),
      confirmLabel: t("settings.deleteButton"),
      danger: true,
      typeToConfirm: group.name,
    });
    if (!ok) return;
    try {
      await deleteGroup.mutateAsync(group.id);
      toast.success(t("settings.deleted", { group: group.name }));
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <motion.div {...pageMotion} className="max-w-2xl space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description", { group: group.name })} />

      <SettingsSection title={t("settings.nameTitle")} text={isOwner ? t("settings.nameText") : t("settings.nameOwnerOnly")}>
        <form onSubmit={saveName} className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={value}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            disabled={!isOwner}
            aria-label={t("settings.nameTitle")}
          />
          {isOwner && (
            <Button disabled={!changed || rename.isPending} className="shrink-0">
              {rename.isPending ? t("common.saving") : t("common.save")}
            </Button>
          )}
        </form>
      </SettingsSection>

      <SettingsSection title={t("settings.inviteTitle")} text={isOwner ? t("settings.inviteText") : t("team.askOwner")}>
        <Link
          to={`/g/${group.id}/team`}
          className="focus-ring inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 text-sm font-medium hover:bg-stone-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          <Users size={15} /> {t("settings.toTeam")}
        </Link>
      </SettingsSection>

      {isOwner ? (
        <SettingsSection title={t("settings.dangerTitle")} text={t("settings.deleteText")} danger>
          <Button
            variant="secondary"
            onClick={destroy}
            disabled={deleteGroup.isPending}
            icon={<Trash2 size={15} />}
            className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
          >
            {t("settings.deleteButton")}
          </Button>
        </SettingsSection>
      ) : (
        <SettingsSection title={t("settings.leaveTitle")} text={t("settings.leaveText")} danger>
          <Button variant="secondary" onClick={leave} disabled={remove.isPending} icon={<LogOut size={15} />}>
            {t("team.leave")}
          </Button>
        </SettingsSection>
      )}
    </motion.div>
  );
}

// ---------- site admin ----------

const statusStyle: Record<AccountStatus, string> = {
  Pending: "bg-amber-50 text-amber-700",
  Approved: "bg-emerald-50 text-emerald-700",
  Rejected: "bg-stone-100 text-stone-600",
  Banned: "bg-red-50 text-red-700",
};

export function AdminPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"Pending" | "all">("Pending");
  const me = useMeQuery();
  const users = useAdminUsersQuery(tab === "all" ? undefined : tab);
  const setStatus = useSetUserStatusMutation();
  const confirm = useConfirm();

  if (me.data && !me.data.isSiteAdmin) return null;

  const act = async (id: string, action: "approve" | "reject" | "ban", username: string) => {
    if (
      action === "ban" &&
      !(await confirm({ title: t("admin.banTitle", { name: username }), text: t("admin.banConfirm"), confirmLabel: t("admin.ban"), danger: true }))
    )
      return;
    setStatus.mutate(
      { id, action },
      {
        onSuccess: () => toast.success(t(`admin.done.${action}`, { name: username })),
        onError: (error) => toast.error(getApiErrorMessage(error)),
      },
    );
  };

  return (
    <motion.div {...pageMotion}>
      <PageHeader title={t("admin.title")} description={t("admin.description")} />
      <div className="mb-5 flex gap-5 border-b border-stone-200 dark:border-neutral-800">
        {(["Pending", "all"] as const).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "border-b-2 px-1 pb-2 text-sm",
              tab === key ? "border-stone-900 font-medium dark:border-neutral-100" : "border-transparent text-stone-500",
            )}
          >
            {t(key === "Pending" ? "admin.pending" : "admin.all")}
          </button>
        ))}
      </div>
      {users.isPending ? (
        <p className="text-sm text-stone-500">{t("common.loading")}</p>
      ) : !users.data?.length ? (
        <Card className="p-10 text-center text-sm text-stone-500">
          {tab === "Pending" ? t("admin.noPending") : t("admin.empty")}
        </Card>
      ) : (
        <Card className="divide-y divide-stone-100 dark:divide-neutral-800">
          {users.data.map((user) => {
            const self = user.id === me.data?.id;
            return (
              <div key={user.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar user={user} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {user.username}
                      {user.isSiteAdmin && <ShieldBadge />}
                    </p>
                    <p className="text-xs text-stone-500">{t("admin.registered", { date: formatDate(user.createdAt) })}</p>
                  </div>
                </div>
                <span className={cn("w-fit rounded px-2 py-0.5 text-xs font-medium", statusStyle[user.status])}>
                  {t(`admin.status.${user.status}`)}
                </span>
                {!self && (
                  <div className="flex gap-1.5">
                    {user.status !== "Approved" && (
                      <Button className="px-3 py-1.5" disabled={setStatus.isPending} onClick={() => act(user.id, "approve", user.username)} icon={<Check size={14} />}>
                        {t("admin.approve")}
                      </Button>
                    )}
                    {user.status === "Pending" && (
                      <Button variant="secondary" className="px-3 py-1.5" disabled={setStatus.isPending} onClick={() => act(user.id, "reject", user.username)} icon={<X size={14} />}>
                        {t("admin.reject")}
                      </Button>
                    )}
                    {user.status === "Approved" && !user.isSiteAdmin && (
                      <Button variant="ghost" className="px-3 py-1.5" disabled={setStatus.isPending} onClick={() => act(user.id, "ban", user.username)} icon={<Ban size={14} />}>
                        {t("admin.ban")}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </motion.div>
  );
}

function ShieldBadge() {
  const { t } = useTranslation();
  return <span className="ml-2 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">{t("admin.badge")}</span>;
}
