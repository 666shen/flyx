import type {
  KernelApiItem,
  KernelCapabilitiesApiData,
  KernelStateApiData,
  NodeApiItem,
} from "@/api/types";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Search, X } from "lucide-react";

import { groupItems } from "./group";
import { eligibleNodes } from "./inbound-form-modal";
import { KERNEL_STATUS } from "./presets";

import { ActionSheet } from "@/components/action-sheet";
import {
  RowActionButton,
  StatusPill,
  type RowStatus,
} from "@/components/page-kit";
import {
  controlKernel,
  getKernelLogs,
  getKernelVersions,
  installKernel,
} from "@/api";
import { Button } from "@/shadcn-bridge/heroui/button";
import { Card, CardBody } from "@/shadcn-bridge/heroui/card";
import { Input } from "@/shadcn-bridge/heroui/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@/shadcn-bridge/heroui/modal";
import { Select, SelectItem } from "@/shadcn-bridge/heroui/select";

const modalBase = "!w-[calc(100%-32px)] !mx-auto sm:!w-full overflow-hidden";

export interface InstallRequest {
  nodeId: number;
  kernelType: string;
}

interface Props {
  caps: KernelCapabilitiesApiData | null;
  kernels: KernelApiItem[];
  nodes: NodeApiItem[];
  installRequest: InstallRequest | null;
  onInstallRequestHandled: () => void;
  onChanged: () => void;
}

function shortVersion(v: string): string {
  const m = v.match(/\d+\.\d+\.\d+/);

  return m ? m[0] : v;
}

function kernelRowStatus(k: KernelApiItem): RowStatus {
  if (k.status === "running") return k.synced ? "ok" : "warn";
  if (k.status === "error") return "bad";
  if (k.status === "pending") return "warn";

  return "off";
}

export function KernelPanel({
  caps,
  kernels,
  nodes,
  installRequest,
  onInstallRequestHandled,
  onChanged,
}: Props) {
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [releases, setReleases] = useState<{
    type: string;
    items: { version: string; prerelease: boolean }[];
    error: string;
  } | null>(null);
  const [customVersion, setCustomVersion] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [installForm, setInstallForm] = useState({
    nodeId: "",
    kernelType: "xray",
    version: "latest",
  });
  const [installing, setInstalling] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [logsFor, setLogsFor] = useState<KernelApiItem | null>(null);
  const [logs, setLogs] = useState<KernelStateApiData | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<KernelApiItem | null>(null);
  const [removeFailed, setRemoveFailed] = useState(false);

  useEffect(() => {
    if (!installRequest) return;
    setInstallForm({
      nodeId: String(installRequest.nodeId),
      kernelType: installRequest.kernelType,
      version: "latest",
    });
    setInstallOpen(true);
    onInstallRequestHandled();
  }, [installRequest, onInstallRequestHandled]);

  const kernelName = (type: string) => {
    const info = caps?.kernels.find((k) => k.type === type);

    return info?.relay ? `${info.name}（转发引擎）` : (info?.name ?? type);
  };

  const openInstall = (nodeId?: number, kernelType = "xray") => {
    setInstallForm({
      nodeId: nodeId ? String(nodeId) : "",
      kernelType,
      version:
        caps?.kernels.find((k) => k.type === kernelType)?.versions?.[0] ??
        "latest",
    });
    setInstallOpen(true);
  };

  const doInstall = async () => {
    if (!installForm.nodeId) {
      toast.error("请选择服务器");

      return;
    }
    setInstalling(true);
    try {
      const res = await installKernel({
        nodeId: Number(installForm.nodeId),
        kernelType: installForm.kernelType,
        version: installForm.version.trim() || "latest",
      });

      if (res.code === 0) {
        toast.success("内核已安装并启动");
        setInstallOpen(false);
      } else {
        toast.error(res.msg || "安装失败", { duration: 8000 });
      }
      onChanged();
    } finally {
      setInstalling(false);
    }
  };

  const doControl = async (
    k: KernelApiItem,
    action: "start" | "stop" | "restart",
  ) => {
    setBusy(`${k.id}-${action}`);
    try {
      const res = await controlKernel(k.id, action);

      if (res.code === 0) {
        toast.success("操作成功");
      } else {
        toast.error(res.msg || "操作失败");
      }
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const openLogs = async (k: KernelApiItem) => {
    setLogsFor(k);
    setLogs(null);
    setLogsLoading(true);
    try {
      const res = await getKernelLogs(k.id);

      if (res.code === 0) {
        setLogs(res.data);
      } else {
        toast.error(res.msg || "获取日志失败");
      }
    } finally {
      setLogsLoading(false);
    }
  };

  const doRemove = async (force: boolean) => {
    if (!removeTarget) return;
    setBusy(`${removeTarget.id}-remove`);
    try {
      const res = await controlKernel(removeTarget.id, "remove", force);

      if (res.code === 0) {
        toast.success("已卸载");
        setRemoveTarget(null);
        onChanged();
      } else {
        setRemoveFailed(true);
        toast.error(res.msg || "卸载失败");
      }
    } finally {
      setBusy(null);
    }
  };

  const installNodeOptions = eligibleNodes(nodes);
  const versionListType =
    installOpen &&
    !caps?.kernels.find((k) => k.type === installForm.kernelType)?.versions
      ?.length
      ? installForm.kernelType
      : "";

  useEffect(() => {
    if (!versionListType || releases?.type === versionListType) return;
    setCustomVersion(false);
    getKernelVersions(versionListType)
      .then((res) =>
        setReleases({
          type: versionListType,
          items: res.code === 0 ? res.data || [] : [],
          error: res.code === 0 ? "" : res.msg || "获取版本列表失败",
        }),
      )
      .catch(() =>
        setReleases({
          type: versionListType,
          items: [],
          error: "获取版本列表失败",
        }),
      );
  }, [versionListType]);

  const releaseItems =
    releases?.type === installForm.kernelType ? releases.items : [];
  const pinnedVersions =
    caps?.kernels.find((k) => k.type === installForm.kernelType)?.versions ??
    [];

  const nodeGroups = groupItems(
    kernels,
    (k) => String(k.nodeId),
    (_key, k) => k.nodeName || `服务器 ${k.nodeId}`,
  );
  const sheetKernel = kernels.find((k) => k.id === sheetFor) ?? null;

  const runningCount = kernels.filter((k) => k.status === "running").length;
  const abnormalCount = kernels.filter(
    (k) => k.status !== "running" || Boolean(k.lastError),
  ).length;
  const totalInbounds = kernels.reduce((sum, k) => sum + k.inboundCount, 0);

  const kernelTypes = useMemo(() => {
    const counts = new Map<string, number>();

    for (const k of kernels) {
      counts.set(k.kernelType, (counts.get(k.kernelType) ?? 0) + 1);
    }

    return Array.from(counts.entries());
  }, [kernels]);

  const filteredKernels = useMemo(() => {
    const q = query.trim().toLowerCase();

    return kernels.filter((k) => {
      if (selectedNodeId !== null && k.nodeId !== selectedNodeId) return false;
      if (typeFilter === "abnormal") {
        if (k.status === "running" && !k.lastError) return false;
      } else if (typeFilter !== "all" && k.kernelType !== typeFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        k.nodeName,
        k.kernelType,
        kernelName(k.kernelType),
        k.installedVersion,
        k.version,
        k.lastError,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return hay.includes(q);
    });
  }, [kernels, selectedNodeId, typeFilter, query]);

  return (
    <div className="space-y-3">
      {/* 紧凑自适应服务器微卡条（对标图二顶部节点概览，点击即筛选下方内核） */}
      {nodeGroups.length > 0 && (
        <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {nodeGroups.map((g) => {
            const nodeId = g.items[0].nodeId;
            const online = g.items[0]?.nodeOnline;
            const active = selectedNodeId === nodeId;
            const running = g.items.filter(
              (k) => k.status === "running",
            ).length;
            const inboundSum = g.items.reduce((s, k) => s + k.inboundCount, 0);

            return (
              <div
                key={g.key}
                className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border px-3 py-2 transition-all ${
                  active
                    ? "border-primary/60 bg-primary-50/75 shadow-[0_1px_3px_rgba(180,83,9,0.12)] dark:bg-primary/15"
                    : !online
                      ? "border-danger/30 bg-danger-50/40 hover:border-danger/50 dark:bg-danger-900/10"
                      : "border-border bg-content1 shadow-[0_1px_2px_rgba(60,42,20,0.04)] hover:border-primary/40 hover:bg-surface-subtle"
                }`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedNodeId(active ? null : nodeId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedNodeId(active ? null : nodeId);
                  }
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
                    {g.title}
                  </span>
                  <StatusPill
                    label={online ? "在线" : "离线"}
                    status={online ? "ok" : "bad"}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-default-500">
                  <span className="truncate font-mono">
                    内核 {running}/{g.items.length} · 入站 {inboundSum}
                  </span>
                  <button
                    className="inline-flex shrink-0 items-center gap-0.5 rounded border border-border bg-content1 px-1.5 py-0.5 text-[10px] font-medium text-primary-700 hover:border-primary/50 hover:bg-primary-50 dark:text-primary"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openInstall(nodeId);
                    }}
                  >
                    <Plus className="h-3 w-3" />
                    安装
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 单行紧凑筛选条 + 内联统计 + 安装按钮 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          className={`h-7 rounded-lg border px-2.5 text-xs transition-all ${
            selectedNodeId === null && typeFilter === "all"
              ? "border-primary/50 bg-primary-100/90 font-medium text-primary-800 dark:bg-primary/20 dark:text-primary"
              : "border-border bg-content1 text-default-600 hover:border-primary/35"
          }`}
          type="button"
          onClick={() => {
            setSelectedNodeId(null);
            setTypeFilter("all");
          }}
        >
          全部{" "}
          <span className="font-mono text-[11px] opacity-75">
            {kernels.length}
          </span>
        </button>
        {kernelTypes.map(([type, count]) => (
          <button
            key={type}
            className={`h-7 rounded-lg border px-2.5 text-xs transition-all ${
              typeFilter === type
                ? "border-primary/50 bg-primary-100/90 font-medium text-primary-800 dark:bg-primary/20 dark:text-primary"
                : "border-border bg-content1 text-default-600 hover:border-primary/35"
            }`}
            type="button"
            onClick={() => setTypeFilter(typeFilter === type ? "all" : type)}
          >
            {kernelName(type)}{" "}
            <span className="font-mono text-[11px] opacity-75">{count}</span>
          </button>
        ))}
        {abnormalCount > 0 && (
          <button
            className={`h-7 rounded-lg border px-2.5 text-xs transition-all ${
              typeFilter === "abnormal"
                ? "border-danger/50 bg-danger-100 font-medium text-danger-700"
                : "border-danger/30 bg-content1 text-danger hover:bg-danger-50"
            }`}
            type="button"
            onClick={() =>
              setTypeFilter(typeFilter === "abnormal" ? "all" : "abnormal")
            }
          >
            异常 <span className="font-mono text-[11px]">{abnormalCount}</span>
          </button>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="hidden font-mono text-[11px] text-default-500 xl:inline">
            运行中 {runningCount}/{kernels.length} · 已部署 {nodeGroups.length}{" "}
            台 · 入站 {totalInbounds}
          </span>
          <label className="flex h-7 w-44 items-center gap-1.5 rounded-lg border border-input bg-content1 px-2 text-xs focus-within:border-primary/60">
            <Search className="h-3.5 w-3.5 shrink-0 text-default-400" />
            <input
              className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-default-400"
              placeholder="搜索服务器/内核/版本"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                aria-label="清除搜索"
                className="text-default-400 hover:text-foreground"
                type="button"
                onClick={() => setQuery("")}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </label>
          <Button
            className="h-7 px-2.5 text-xs"
            color="primary"
            size="sm"
            startContent={<Plus className="h-3.5 w-3.5" />}
            onPress={() => openInstall(selectedNodeId ?? undefined)}
          >
            安装内核
          </Button>
        </div>
      </div>

      {kernels.length === 0 ? (
        <Card className="shadow-none">
          <CardBody className="py-10 text-center text-sm text-default-500">
            还没有在任何服务器上安装内核。点击“安装内核”，先在服务器上安装
            Xray，再到“节点”里创建入站。
          </CardBody>
        </Card>
      ) : filteredKernels.length === 0 ? (
        <Card className="shadow-none">
          <CardBody className="py-8 text-center text-xs text-default-500">
            没有匹配的内核记录
          </CardBody>
        </Card>
      ) : (
        /* 全宽紧凑内核管理表（对标图二结构化表格 + 行内快捷操作按钮） */
        <div className="overflow-x-auto rounded-xl border border-border bg-content1 shadow-[0_1px_2px_rgba(60,42,20,0.04)]">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-header text-[11px] font-semibold text-default-600">
                <th className="w-28 px-3 py-2">状态</th>
                <th className="px-3 py-2">内核</th>
                <th className="px-3 py-2">所属服务器</th>
                <th className="w-28 px-3 py-2">版本</th>
                <th className="w-20 px-3 py-2 text-right">入站数</th>
                <th className="px-3 py-2">状态摘要 / 错误信息</th>
                <th className="w-[270px] px-3 py-2 text-right">快捷操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {filteredKernels.map((k) => {
                const st = KERNEL_STATUS[k.status] ?? {
                  label: k.status,
                  color: "default" as const,
                };
                const statusLabel =
                  !k.synced && !k.lastError && k.status !== "offline"
                    ? "待同步"
                    : st.label;
                const rowSt = kernelRowStatus(k);
                const isAlert =
                  k.status === "error" ||
                  k.status === "offline" ||
                  Boolean(k.lastError);
                const isRelayEngine = Boolean(
                  caps?.kernels.find((c) => c.type === k.kernelType)?.relay,
                );

                return (
                  <tr
                    key={k.id}
                    className={`cursor-pointer transition-colors ${
                      isAlert
                        ? "bg-danger-50/45 hover:bg-danger-50/75 dark:bg-danger-900/10"
                        : "bg-content1 hover:bg-surface-subtle"
                    }`}
                    onClick={() => setSheetFor(k.id)}
                  >
                    <td className="px-3 py-2">
                      <StatusPill label={statusLabel} status={rowSt} />
                    </td>
                    <td className="px-3 py-2 font-semibold text-foreground">
                      {kernelName(k.kernelType)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            k.nodeOnline ? "bg-success" : "bg-danger"
                          }`}
                        />
                        <span className="truncate font-medium text-default-700">
                          {k.nodeName || `服务器 ${k.nodeId}`}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="inline-block rounded border border-secondary/20 bg-secondary-100/80 px-1.5 py-0.5 font-mono text-[11px] text-secondary-700 dark:bg-secondary/20 dark:text-secondary-600">
                        v
                        {k.installedVersion
                          ? shortVersion(k.installedVersion)
                          : k.version}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-medium tabular-nums text-foreground">
                      {k.inboundCount}
                    </td>
                    <td className="max-w-[280px] px-3 py-2">
                      {k.lastError ? (
                        <span
                          className="block truncate text-danger"
                          title={k.lastError}
                        >
                          {k.lastError}
                        </span>
                      ) : !k.nodeOnline ? (
                        <span className="text-default-400">
                          服务器连接已断开
                        </span>
                      ) : (
                        <span className="text-default-500">运行正常</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <RowActionButton
                          disabled={busy === `${k.id}-restart` || !k.enabled}
                          onPress={() => void doControl(k, "restart")}
                        >
                          重启
                        </RowActionButton>
                        {k.enabled ? (
                          <RowActionButton
                            disabled={busy === `${k.id}-stop`}
                            onPress={() => void doControl(k, "stop")}
                          >
                            停止
                          </RowActionButton>
                        ) : (
                          <RowActionButton
                            disabled={busy === `${k.id}-start`}
                            onPress={() => void doControl(k, "start")}
                          >
                            启动
                          </RowActionButton>
                        )}
                        <RowActionButton onPress={() => void openLogs(k)}>
                          日志
                        </RowActionButton>
                        {!isRelayEngine && (
                          <RowActionButton
                            onPress={() => openInstall(k.nodeId, k.kernelType)}
                          >
                            版本
                          </RowActionButton>
                        )}
                        <RowActionButton
                          danger
                          onPress={() => {
                            setRemoveFailed(false);
                            setRemoveTarget(k);
                          }}
                        >
                          卸载
                        </RowActionButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ActionSheet
        actions={
          sheetKernel
            ? [
                sheetKernel.enabled
                  ? {
                      key: "stop",
                      label: "停止",
                      onPress: () => doControl(sheetKernel, "stop"),
                    }
                  : {
                      key: "start",
                      label: "启动",
                      color: "success" as const,
                      onPress: () => doControl(sheetKernel, "start"),
                    },
                {
                  key: "restart",
                  label: "重启",
                  disabled: !sheetKernel.enabled,
                  onPress: () => doControl(sheetKernel, "restart"),
                },
                {
                  key: "logs",
                  label: "日志",
                  onPress: () => openLogs(sheetKernel),
                },
                // realm's version follows the panel.
                ...(caps?.kernels.find((k) => k.type === sheetKernel.kernelType)
                  ?.relay
                  ? []
                  : [
                      {
                        key: "upgrade",
                        label: "换版本",
                        onPress: () =>
                          openInstall(
                            sheetKernel.nodeId,
                            sheetKernel.kernelType,
                          ),
                      },
                    ]),
                {
                  key: "remove",
                  label: "卸载",
                  color: "danger" as const,
                  onPress: () => {
                    setRemoveFailed(false);
                    setRemoveTarget(sheetKernel);
                  },
                },
              ]
            : []
        }
        isOpen={Boolean(sheetKernel)}
        subtitle={
          sheetKernel &&
          `${sheetKernel.nodeName || `服务器 ${sheetKernel.nodeId}`} · ${
            sheetKernel.installedVersion
              ? shortVersion(sheetKernel.installedVersion)
              : sheetKernel.version
          } · ${sheetKernel.inboundCount} 个入站`
        }
        title={sheetKernel ? kernelName(sheetKernel.kernelType) : ""}
        onClose={() => setSheetFor(null)}
      >
        {sheetKernel?.lastError && (
          <p className="text-xs text-danger break-all">
            {sheetKernel.lastError}
          </p>
        )}
      </ActionSheet>

      <Modal
        classNames={{ base: modalBase }}
        isOpen={installOpen}
        placement="center"
        onOpenChange={setInstallOpen}
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                <h2 className="text-xl font-bold">安装内核</h2>
                <p className="text-small text-default-500">
                  服务器会从官方 Release 下载并校验
                  SHA256，首次安装可能需要一两分钟
                </p>
              </ModalHeader>
              <ModalBody>
                <div className="space-y-3">
                  <Select
                    label="服务器"
                    placeholder="选择服务器"
                    selectedKeys={
                      installForm.nodeId ? [installForm.nodeId] : []
                    }
                    onSelectionChange={(keys) =>
                      setInstallForm((p) => ({
                        ...p,
                        nodeId: String(Array.from(keys)[0] ?? ""),
                      }))
                    }
                  >
                    {installNodeOptions.map((n) => (
                      <SelectItem
                        key={String(n.id)}
                        textValue={
                          n.status === 1 ? n.name : `${n.name}（离线）`
                        }
                      >
                        {n.status === 1 ? n.name : `${n.name}（离线）`}
                      </SelectItem>
                    ))}
                  </Select>
                  <Select
                    disabledKeys={(caps?.kernels ?? [])
                      .filter((k) => !k.implemented)
                      .map((k) => k.type)}
                    label="内核"
                    selectedKeys={[installForm.kernelType]}
                    onSelectionChange={(keys) =>
                      setInstallForm((p) => ({
                        ...p,
                        kernelType: String(Array.from(keys)[0] ?? "xray"),
                        version:
                          caps?.kernels.find(
                            (k) => k.type === String(Array.from(keys)[0]),
                          )?.versions?.[0] ?? "latest",
                      }))
                    }
                  >
                    {(caps?.kernels ?? [])
                      .filter((k) => !k.relay)
                      .map((k) => (
                        <SelectItem
                          key={k.type}
                          textValue={
                            k.implemented ? k.name : `${k.name}（即将支持）`
                          }
                        >
                          {k.implemented ? k.name : `${k.name}（即将支持）`}
                        </SelectItem>
                      ))}
                  </Select>
                  {pinnedVersions.length > 0 ? (
                    <Select
                      description="官方渠道不提供校验文件，仅开放已核对 SHA256 的版本"
                      label="版本"
                      selectedKeys={[
                        pinnedVersions.includes(installForm.version)
                          ? installForm.version
                          : pinnedVersions[0],
                      ]}
                      onSelectionChange={(keys) =>
                        setInstallForm((p) => ({
                          ...p,
                          version: String(Array.from(keys)[0] ?? ""),
                        }))
                      }
                    >
                      {pinnedVersions.map((v) => (
                        <SelectItem key={v} textValue={v}>
                          {v}
                          {installForm.kernelType === "snell" &&
                            v.startsWith("6.") && (
                              <span className="ml-2 text-xs text-warning">
                                测试版 · 只接受 v6 客户端 · 无 armv7
                              </span>
                            )}
                        </SelectItem>
                      ))}
                    </Select>
                  ) : (
                    <>
                      {releaseItems.length > 0 && (
                        <Select
                          description="最新版出问题时可以选旧版本；预发布版不建议使用"
                          label="版本"
                          selectedKeys={[
                            customVersion
                              ? "custom"
                              : installForm.version === "latest" ||
                                  !installForm.version
                                ? "latest"
                                : installForm.version,
                          ]}
                          onSelectionChange={(keys) => {
                            const v = String(Array.from(keys)[0] ?? "latest");

                            setCustomVersion(v === "custom");
                            if (v !== "custom") {
                              setInstallForm((p) => ({ ...p, version: v }));
                            }
                          }}
                        >
                          {[
                            <SelectItem
                              key="latest"
                              textValue="最新版（latest）"
                            >
                              最新版（latest）
                            </SelectItem>,
                            ...releaseItems.map((r) => (
                              <SelectItem
                                key={r.version}
                                textValue={
                                  r.prerelease
                                    ? `${r.version}（预发布）`
                                    : r.version
                                }
                              >
                                {r.prerelease
                                  ? `${r.version}（预发布）`
                                  : r.version}
                              </SelectItem>
                            )),
                            <SelectItem key="custom" textValue="手动输入…">
                              手动输入…
                            </SelectItem>,
                          ]}
                        </Select>
                      )}
                      {(releaseItems.length === 0 || customVersion) && (
                        <Input
                          description={
                            releases?.error && releaseItems.length === 0
                              ? `${releases.error}，可手动填写版本号，latest 表示最新版`
                              : "latest 表示最新版，也可填写具体版本号"
                          }
                          label={
                            releaseItems.length > 0 ? "自定义版本" : "版本"
                          }
                          value={installForm.version}
                          variant="bordered"
                          onChange={(e) =>
                            setInstallForm((p) => ({
                              ...p,
                              version: e.target.value,
                            }))
                          }
                        />
                      )}
                    </>
                  )}
                </div>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  取消
                </Button>
                <Button
                  color="primary"
                  isLoading={installing}
                  onPress={doInstall}
                >
                  安装
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal
        classNames={{ base: modalBase }}
        isOpen={Boolean(logsFor)}
        placement="center"
        scrollBehavior="inside"
        size="4xl"
        onOpenChange={(open) => !open && setLogsFor(null)}
      >
        <ModalContent>
          {() => (
            <>
              <ModalHeader closable className="flex flex-col gap-1">
                <h2 className="text-lg font-bold">
                  {logsFor?.nodeName} · {kernelName(logsFor?.kernelType ?? "")}{" "}
                  日志
                </h2>
                {logs && (
                  <p className="text-small text-default-500">
                    {logs.running ? `运行中 PID ${logs.pid}` : "未运行"}
                    {logs.restarts > 0
                      ? ` · 已自动重启 ${logs.restarts} 次`
                      : ""}
                  </p>
                )}
              </ModalHeader>
              <ModalBody>
                <pre className="text-xs whitespace-pre-wrap break-all bg-default-50 rounded-md p-3 max-h-[60vh] overflow-auto">
                  {logsLoading
                    ? "加载中..."
                    : (logs?.logs ?? []).join("\n") || "暂无日志"}
                </pre>
              </ModalBody>
              <ModalFooter>
                <Button
                  variant="flat"
                  onPress={() => logsFor && openLogs(logsFor)}
                >
                  刷新
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal
        classNames={{ base: modalBase }}
        isOpen={Boolean(removeTarget)}
        placement="center"
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>
                <h2 className="text-lg font-bold text-danger">卸载内核</h2>
              </ModalHeader>
              <ModalBody>
                <p className="text-default-600">
                  确定从{" "}
                  <span className="font-semibold text-foreground">
                    {removeTarget?.nodeName}
                  </span>{" "}
                  卸载 {kernelName(removeTarget?.kernelType ?? "")} 吗？
                </p>
                <p className="text-small text-danger">
                  该内核下的 {removeTarget?.inboundCount ?? 0}{" "}
                  个入站会一起删除，且无法恢复。
                </p>
                {removeFailed && (
                  <p className="text-small text-warning">
                    服务器卸载失败（可能离线）。可以强制删除面板记录，服务器上线后会自动清理。
                  </p>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  取消
                </Button>
                {removeFailed && (
                  <Button
                    color="warning"
                    isLoading={busy === `${removeTarget?.id}-remove`}
                    onPress={() => doRemove(true)}
                  >
                    强制删除
                  </Button>
                )}
                <Button
                  color="danger"
                  isLoading={busy === `${removeTarget?.id}-remove`}
                  onPress={() => doRemove(false)}
                >
                  卸载
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
