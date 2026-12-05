"use client";

import React, { useState } from "react";
import {
  KeyRound,
  Plus,
  Trash2,
  ExternalLink,
  Copy,
  Server,
  MonitorPlay,
  UserRound,
  KeySquare,
  Clock,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ListeningPort,
  NewResourceInput,
  Project,
  Resource,
  ResourceStatus,
  ResourceType,
} from "@/types/workbench";
import { getExpiringResources, effectiveResourceStatus } from "@/lib/resources";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage } from "@/lib/hooks/types";

type NotifyType = "success" | "error" | "info";

interface ResourcesViewProps {
  resources: Resource[];
  projects: Project[];
  onRefreshPorts: () => void | Promise<void>;
  onCreate: (input: NewResourceInput) => void | Promise<unknown>;
  onUpdate: (input: Partial<Resource> & { id: number }) => void | Promise<void>;
  onRemove: (id: number) => void | Promise<void>;
  onCopy: (text: string) => void | Promise<void>;
  onNotify?: (text: string, type?: NotifyType) => void;
}

const TYPE_LABEL: Record<ResourceType, string> = {
  server: "服务器",
  local_service: "本机服务",
  account: "平台账号",
  credential: "API / 凭证",
  other: "其他",
};

const STATUS_META: Record<ResourceStatus, { label: string; tone: string }> = {
  online: { label: "在线", tone: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30" },
  offline: { label: "离线", tone: "text-zinc-300 bg-zinc-500/15 border-zinc-500/30" },
  unknown: { label: "未知", tone: "text-fg-muted bg-surface-2 border-line-subtle" },
  expired: { label: "已过期", tone: "text-red-300 bg-red-500/15 border-red-500/30" },
};

export function ResourcesView({
  resources,
  projects,
  onRefreshPorts,
  onCreate,
  onUpdate,
  onRemove,
  onCopy,
  onNotify,
}: ResourcesViewProps) {
  const [ports, setPorts] = useState<ListeningPort[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<ResourceType>("server");
  const [purpose, setPurpose] = useState("");
  const [status, setStatus] = useState<ResourceStatus>("unknown");
  const [credential, setCredential] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [openUrl, setOpenUrl] = useState("");
  const [projectId, setProjectId] = useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getDataAdapter().system.ports();
        if (!cancelled) setPorts(list);
      } catch {
        if (!cancelled) setPorts([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const expiring = getExpiringResources(resources);
  const groups: Array<{ id: ResourceType; title: string; icon: React.ReactNode; items: Resource[] }> = [
    { id: "server", title: "服务器", icon: <Server className="w-4 h-4 text-cyan-400" />, items: resources.filter((r) => r.type === "server") },
    { id: "account", title: "平台账号", icon: <UserRound className="w-4 h-4 text-blue-400" />, items: resources.filter((r) => r.type === "account") },
    { id: "credential", title: "API 密钥与凭证位置", icon: <KeySquare className="w-4 h-4 text-amber-400" />, items: resources.filter((r) => r.type === "credential") },
    { id: "other", title: "其他资源", icon: <KeyRound className="w-4 h-4 text-fg-muted" />, items: resources.filter((r) => r.type === "other" || r.type === "local_service") },
  ];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    const created = await onCreate({
      name: name.trim(),
      type,
      purpose: purpose.trim(),
      status,
      credential_location: credential.trim(),
      expires_at: expiresAt || null,
      open_url: openUrl.trim() || null,
      project_id: projectId ? Number(projectId) : null,
    });
    if (created) {
      setName("");
      setPurpose("");
      setCredential("");
      setExpiresAt("");
      setOpenUrl("");
      setProjectId("");
      setShowForm(false);
    }
  };

  const copyOpenUrl = (item: Resource) => {
    if (!item.open_url) {
      onNotify?.("该资源没有可复制的打开链接（凭证位置不复制）", "error");
      return;
    }
    void onCopy(item.open_url);
  };

  const killPort = async (pid: number) => {
    try {
      await getDataAdapter().system.killPort(pid);
      onNotify?.("已结束该端口进程");
      await onRefreshPorts();
      setPorts(await getDataAdapter().system.ports());
    } catch (error) {
      onNotify?.(errorMessage(error, "结束进程失败"), "error");
    }
  };

  const openLocal = async (url: string) => {
    try {
      await getDataAdapter().system.open(url, "browser");
    } catch (error) {
      onNotify?.(errorMessage(error, "打开失败"), "error");
    }
  };

  const renderResource = (item: Resource) => {
    const effective = effectiveResourceStatus(item);
    const meta = STATUS_META[effective] ?? STATUS_META.unknown;
    const project = projects.find((entry) => entry.id === item.project_id);

    return (
      <div key={item.id} className="p-3 rounded-xl bg-surface-1 border border-line-subtle group">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-strong truncate">{item.name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${meta.tone}`}>
                {meta.label}
              </span>
            </div>
            {item.purpose && (
              <p className="text-[11px] text-fg-subtle mt-0.5 truncate">
                {item.purpose}
                {project ? ` · ${project.name}` : ""}
              </p>
            )}
            <div className="mt-1.5 text-[11px] text-fg-muted flex items-center gap-1 min-w-0">
              <ShieldCheck className="w-3 h-3 text-fg-subtle shrink-0" />
              <span className="truncate">
                凭证位置：{item.credential_location || "未记录"}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-3 text-[10px] text-fg-subtle">
              <span>到期 {item.expires_at ? item.expires_at.slice(0, 10) : "未设置"}</span>
              <select
                value={item.status}
                onChange={(event) =>
                  void onUpdate({ id: item.id, status: event.target.value as ResourceStatus })
                }
                className="bg-transparent border border-line-subtle rounded px-1 py-0.5 text-[10px] text-fg-muted outline-none"
              >
                {Object.entries(STATUS_META).map(([value, config]) => (
                  <option key={value} value={value}>
                    {config.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {item.open_url && (
              <>
                <button
                  onClick={() => void openLocal(item.open_url!)}
                  title="打开链接"
                  className="p-1.5 rounded-lg text-fg-subtle hover:text-blue-300 hover:bg-surface-2"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => copyOpenUrl(item)}
                  title="复制打开链接（不复制凭证）"
                  className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-strong hover:bg-surface-2"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              onClick={() => void onRemove(item.id)}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-fg-subtle hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">资源</h2>
            <p className="text-xs text-fg-muted">
              只记「凭证存在哪」，绝不保存 / 显示 / 导出密码与密钥原文
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowForm((prev) => !prev)}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          新增资源
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass-card rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="资源名称"
              required
              className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
            />
            <select
              value={type}
              onChange={(event) => setType(event.target.value as ResourceType)}
              className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
            >
              {Object.entries(TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as ResourceStatus)}
              className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
            >
              {Object.entries(STATUS_META).map(([value, config]) => (
                <option key={value} value={value}>
                  {config.label}
                </option>
              ))}
            </select>
          </div>
          <input
            value={purpose}
            onChange={(event) => setPurpose(event.target.value)}
            placeholder="用途 / 关联项目"
            className="w-full bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <input
            value={credential}
            onChange={(event) => setCredential(event.target.value)}
            placeholder="凭证存在哪（如 1Password 条目 / 环境变量名），不要填原文"
            className="w-full bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="date"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
              title="到期日"
              className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
            />
            <input
              value={openUrl}
              onChange={(event) => setOpenUrl(event.target.value)}
              placeholder="安全打开链接（可选）"
              className="sm:col-span-2 bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
            />
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
            >
              <option value="">不关联项目</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-2 rounded-xl bg-surface-2 text-xs text-fg-muted"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
            >
              保存
            </button>
          </div>
        </form>
      )}

      {expiring.length > 0 && (
        <section className="glass-card rounded-2xl p-4 border-amber-500/25">
          <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4" />
            7 天内到期
          </h3>
          <div className="space-y-1.5">
            {expiring.map((item) => (
              <div key={item.id} className="flex items-center gap-2 text-[11px]">
                <span className="text-fg-strong">{item.name}</span>
                <span className="text-amber-300">到期 {item.expires_at?.slice(0, 10)}</span>
                <span className="ml-auto text-fg-subtle">{item.credential_location || "未记录凭证"}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-fg-strong flex items-center gap-2">
            <MonitorPlay className="w-4 h-4 text-emerald-400" />
            本机在跑服务
          </h3>
          <button
            onClick={() => {
              void onRefreshPorts();
              void getDataAdapter().system.ports().then(setPorts).catch(() => undefined);
            }}
            className="text-[11px] text-fg-subtle hover:text-fg-strong"
          >
            重新探测
          </button>
        </div>
        {ports.length === 0 ? (
          <p className="text-xs text-fg-subtle">没有探测到开发端口。</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {ports.map((port) => (
              <div key={`${port.pid}:${port.port}`} className="p-3 rounded-xl bg-surface-1 border border-line-subtle flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <div className="min-w-0">
                  <p className="text-xs text-fg-strong font-mono truncate">
                    :{port.port} · {port.process}
                  </p>
                  <p className="text-[10px] text-fg-subtle truncate">
                    PID {port.pid}
                    {port.projectName ? ` · ${port.projectName}` : port.cwd ? ` · ${port.cwd}` : ""}
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    onClick={() => void openLocal(port.url)}
                    title="在浏览器打开"
                    className="p-1.5 rounded-lg text-fg-subtle hover:text-blue-300 hover:bg-surface-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void onCopy(port.url)}
                    title="复制地址"
                    className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-strong hover:bg-surface-2"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void killPort(port.pid)}
                    title="结束进程释放端口"
                    className="p-1.5 rounded-lg text-fg-subtle hover:text-red-400 hover:bg-red-500/10"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {groups.map((group) => (
        <section key={group.id} className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-fg-strong flex items-center gap-2 mb-3">
            {group.icon}
            {group.title}
            <span className="text-[10px] text-fg-subtle font-normal">{group.items.length}</span>
          </h3>
          {group.items.length === 0 ? (
            <p className="text-xs text-fg-subtle">暂无记录。</p>
          ) : (
            <div className="space-y-2">{group.items.map(renderResource)}</div>
          )}
        </section>
      ))}

      <p className="text-[11px] text-fg-subtle px-2">
        零 Secret：表单会拦截疑似密钥原文；导出备份会剥离密钥类配置；「复制」只复制打开链接，从不复制凭证字段。
      </p>
    </div>
  );
}
