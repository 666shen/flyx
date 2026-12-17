import { Fragment, memo, type ReactNode } from "react";
import { GripVertical } from "lucide-react";

import { Checkbox } from "@/shadcn-bridge/heroui/checkbox";
import { Chip } from "@/shadcn-bridge/heroui/chip";
import { LatencyCell, probePoints } from "@/components/latency-cell";
import {
  ListRow,
  RowActionButton,
  StatusPill,
  type RowStatus,
} from "@/components/page-kit";
import { getConnectionStatusMeta } from "@/pages/node/display";
import { Node } from "@/pages/node/types";
import { getNodeExpiryMeta, SortableItem } from "@/pages/node/helpers";
import { NodeLiveStats } from "@/pages/node/node-live-stats";
import { formatFlow, formatSpeed, formatUptime } from "@/pages/node/format";
import { nodeRegionFlag } from "@/pages/node/region";

export type NodeViewMode = "table" | "card";

export interface NodeRowActions {
  toggleSelect: (id: number) => void;
  probeNode: (id: number) => Promise<void>;
  setTargetNodes: (nodes: Node[]) => void;
  setSheetNodeId: (id: number) => void;
  setRouteNode: (node: Node) => void;
  setTrendNode: (node: Node) => void;
  onOpenMonitor?: (id: number) => void;
  onOpenInstall?: (node: Node) => void;
  onOpenEdit?: (node: Node) => void;
}
interface NodeRowProps {
  node: Node;
  progress?: { stage: string; percent: number; message: string };
  month?: [number, number];
  selected: boolean;
  probing: boolean;
  selectMode: boolean;
  isDisplayFiltered: boolean;
  wide: boolean;
  viewMode: NodeViewMode;
  actions: NodeRowActions;
}

/** Shared column template for the desktop high-density server table. */
export const NODE_TABLE_GRID =
  "lg:grid lg:grid-cols-[84px_minmax(220px,1.5fr)_minmax(190px,1.15fr)_minmax(130px,0.8fr)_minmax(120px,0.75fr)_minmax(165px,0.9fr)_168px] lg:items-center lg:gap-2";

export const NodeRow = memo(function NodeRow(props: NodeRowProps) {
  return (
    <SortableItem id={props.node.id}>
      {(listeners) => <NodeRowContent {...props} listeners={listeners} />}
    </SortableItem>
  );
});

function MiniMeter({
  label,
  value,
  hint,
}: {
  label: string;
  value?: number;
  hint?: string;
}) {
  const pct = value === undefined ? null : Math.min(100, Math.max(0, value));
  const tone =
    pct === null
      ? "bg-default-200"
      : pct >= 85
        ? "bg-danger"
        : pct >= 60
          ? "bg-warning"
          : "bg-success";
  const textTone =
    pct === null
      ? "text-default-400"
      : pct >= 85
        ? "text-danger font-semibold"
        : pct >= 60
          ? "text-warning-700 dark:text-warning-400 font-medium"
          : "text-foreground";

  return (
    <div className="min-w-0 flex-1" title={hint || undefined}>
      <div className="flex items-baseline justify-between gap-1 text-[11px] leading-tight">
        <span className="text-default-400">{label}</span>
        <span className={`font-mono tabular-nums ${textTone}`}>
          {pct === null ? "—" : `${Math.round(pct)}%`}
        </span>
      </div>
      <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-default-100">
        <div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${pct ?? 0}%` }}
        />
      </div>
    </div>
  );
}

const NodeRowContent = memo(function NodeRowContent({
  node,
  progress,
  month,
  selected,
  probing,
  selectMode,
  isDisplayFiltered,
  wide,
  viewMode,
  actions,
  listeners,
}: NodeRowProps & { listeners: any }) {
  const {
    toggleSelect,
    probeNode,
    setTargetNodes,
    setSheetNodeId,
    setRouteNode,
    setTrendNode,
    onOpenMonitor,
    onOpenInstall,
    onOpenEdit,
  } = actions;

  const renderLatency = (node: Node) =>
    node.isRemote !== 1 && node.connectionStatus === "online" ? (
      node.latencyTargets?.points.length === 0 ? (
        <button
          className="rounded-full border border-border bg-default-50 px-2 py-0.5 text-[11px] text-default-500 hover:border-primary/40 hover:text-foreground"
          title="这台服务器没选测试点，点此设置"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setTargetNodes([node]);
          }}
        >
          不测延迟
        </button>
      ) : probePoints(node.latency).length === 0 ? (
        <span className="text-[11px] text-default-400">—</span>
      ) : (
        <LatencyCell
          probe={node.latency}
          probing={probing}
          onEditTargets={() => setTargetNodes([node])}
          onProbe={() => probeNode(node.id)}
          onShowRoute={() => setRouteNode(node)}
          onShowTrend={() => setTrendNode(node)}
        />
      )
    ) : (
      <span className="text-[11px] text-default-400">—</span>
    );

  const isRemoteNode = node.isRemote === 1;
  const online = node.connectionStatus === "online";
  const expiryMeta = getNodeExpiryMeta(node.expiryTime, node.renewalCycle);
  const showExpiry = Boolean(
    node.expiryTime &&
      node.expiryTime > 0 &&
      node.renewalCycle &&
      !node.expiryReminderDismissed &&
      expiryMeta.isHighlighted,
  );

  const upgrading = Boolean(progress && progress.percent < 100);
  const quota = quotaUsage(node, month);
  const address =
    node.serverIpV4?.trim() || node.serverIpV6?.trim() || node.serverIp.trim();
  const host = isRemoteNode ? null : hostSummary(node);
  const info = online ? (node.systemInfo ?? null) : null;
  const upSpeed = info ? (info.netOutSpeed ?? info.uploadSpeed) : undefined;
  const downSpeed = info ? (info.netInSpeed ?? info.downloadSpeed) : undefined;
  const monthTotal = month ? formatFlow(month[0] + month[1]) : "—";
  const rowStatus: RowStatus = upgrading ? "warn" : online ? "ok" : "bad";
  const statusLabel = upgrading
    ? `${progress!.percent}%`
    : online
      ? "在线"
      : "离线";

  const activate = () =>
    selectMode ? toggleSelect(node.id) : setSheetNodeId(node.id);

  // Compact auto-fill card view (mirrors Image 2's top node cards)
  if (viewMode === "card") {
    return (
      <div
        aria-pressed={selectMode ? selected : undefined}
        className={`group flex h-full cursor-pointer flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(60,42,20,0.04)] transition-all ${
          selected
            ? "border-primary/60 bg-primary-50/75 dark:bg-primary/15"
            : !online
              ? "border-danger/30 bg-danger-50/45 hover:border-danger/50 dark:bg-danger-900/10"
              : "border-border bg-content1 hover:border-primary/45 hover:bg-surface-subtle"
        }`}
        role="button"
        tabIndex={0}
        onClick={activate}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activate();
          }
        }}
      >
        <div className="space-y-1.5">
          {/* Header line */}
          <div className="flex items-center gap-1.5">
            {selectMode && (
              <div
                className="flex shrink-0"
                role="presentation"
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox
                  isSelected={selected}
                  onValueChange={() => toggleSelect(node.id)}
                />
              </div>
            )}
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">
              {withRegionFlag(node)}
            </span>
            {!isDisplayFiltered && !selectMode && (
              <span
                className="cursor-grab touch-none text-default-300 opacity-0 transition-opacity hover:text-default-600 group-hover:opacity-100 active:cursor-grabbing"
                title="拖动排序"
                {...listeners}
              >
                <GripVertical className="h-3.5 w-3.5" />
              </span>
            )}
            <StatusPill
              label={statusLabel}
              status={rowStatus}
              title={getConnectionStatusMeta(node.connectionStatus).text}
            />
          </div>

          {/* Address + version + uptime */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-default-500">
            <span className="truncate">{address}</span>
            {!isRemoteNode && node.version && (
              <>
                <span className="opacity-40">·</span>
                <span className="text-secondary-700 dark:text-secondary-500">
                  {node.version}
                </span>
              </>
            )}
            {online && info && (
              <>
                <span className="opacity-40">·</span>
                <span>{formatUptime(info.uptime)}</span>
              </>
            )}
          </div>

          {/* Compact 3-meter resource strip */}
          {!isRemoteNode && (
            <div className="flex items-center gap-2.5 pt-0.5">
              <MiniMeter
                hint={info?.cpuCores ? `${info.cpuCores} 核` : undefined}
                label="CPU"
                value={info?.cpuUsage}
              />
              <MiniMeter label="内存" value={info?.memoryUsage} />
              <MiniMeter label="磁盘" value={info?.diskUsage} />
            </div>
          )}

          {/* Speed & traffic line */}
          {!isRemoteNode && (
            <div className="flex items-center justify-between gap-2 border-t border-divider/70 pt-1.5 font-mono text-[11px] tabular-nums text-default-500">
              <span className="truncate">
                {quota
                  ? `配额 ${quota.used}/${quota.total}`
                  : `本月 ${monthTotal}`}
              </span>
              <span className="shrink-0">
                {upSpeed !== undefined || downSpeed !== undefined
                  ? `↑${formatSpeed(upSpeed ?? 0)} ↓${formatSpeed(downSpeed ?? 0)}`
                  : online
                    ? "—"
                    : "离线"}
              </span>
            </div>
          )}
        </div>

        {/* Footer badges + quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1">
            {isRemoteNode && (
              <Chip size="sm" variant="flat">
                远程
              </Chip>
            )}
            {node.group?.trim() && (
              <span className="rounded bg-default-100 px-1.5 py-0.5 text-[10px] font-medium text-default-600">
                {node.group.trim()}
              </span>
            )}
            {showExpiry && (
              <Chip color={expiryMeta.tone} size="sm" variant="flat">
                {expiryMeta.label}
              </Chip>
            )}
          </div>
          {!selectMode && !isRemoteNode && (
            <div
              className="ml-auto flex items-center gap-1"
              role="presentation"
              onClick={(e) => e.stopPropagation()}
            >
              {onOpenMonitor && (
                <RowActionButton onPress={() => onOpenMonitor(node.id)}>
                  监控
                </RowActionButton>
              )}
              {onOpenEdit && (
                <RowActionButton onPress={() => onOpenEdit(node)}>
                  编辑
                </RowActionButton>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Mobile / narrow fallback uses compact ListRow
  if (!wide) {
    const meta = isRemoteNode
      ? [address, node.syncError ? "同步失败" : ""]
      : [
          address,
          upgrading
            ? `升级中 ${progress!.percent}%`
            : node.version || "未连接过",
          online && info ? `已运行 ${formatUptime(info.uptime)}` : "",
        ];
    const metaParts: ReactNode[] = meta.filter(Boolean);

    if (host) {
      metaParts.splice(
        Math.min(2, metaParts.length),
        0,
        <span key="host" title={host.full}>
          {host.short}
        </span>,
      );
    }

    return (
      <ListRow
        badges={
          <>
            {isRemoteNode && (
              <Chip className="shrink-0" size="sm" variant="flat">
                远程
              </Chip>
            )}
            {showExpiry && (
              <Chip
                className="shrink-0"
                color={expiryMeta.tone}
                size="sm"
                variant="flat"
              >
                {expiryMeta.label}
              </Chip>
            )}
            {quota && (
              <Chip
                className="shrink-0"
                color={
                  quota.pct >= 100
                    ? "danger"
                    : quota.pct >= 90
                      ? "warning"
                      : "default"
                }
                size="sm"
                variant="flat"
              >
                {quota.used} / {quota.total}
              </Chip>
            )}
          </>
        }
        footer={
          !isRemoteNode ? (
            <NodeLiveStats info={info} month={month} variant="footer" />
          ) : undefined
        }
        meta={metaParts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 && " · "}
            {part}
          </Fragment>
        ))}
        right={renderLatency(node)}
        selectMode={selectMode}
        selected={selected}
        status={rowStatus}
        statusTitle={getConnectionStatusMeta(node.connectionStatus).text}
        title={withRegionFlag(node)}
        onPress={() => setSheetNodeId(node.id)}
        onSelect={() => toggleSelect(node.id)}
      />
    );
  }

  // Desktop High-Density Full-Width Table Row (mirrors Image 2's structured table)
  return (
    <div
      aria-pressed={selectMode ? selected : undefined}
      className={`group border-b border-divider px-3 py-2 text-xs transition-colors last:border-b-0 ${NODE_TABLE_GRID} ${
        selected
          ? "bg-primary-50/80 dark:bg-primary/15"
          : !online
            ? "bg-danger-50/45 hover:bg-danger-50/75 dark:bg-danger-900/10"
            : "bg-content1 hover:bg-surface-subtle"
      } cursor-pointer`}
      data-selected={selected ? "true" : undefined}
      role="button"
      tabIndex={0}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
    >
      {/* Col 1: Status / Checkbox */}
      <div className="flex items-center gap-1.5">
        {selectMode ? (
          <div
            className="flex shrink-0"
            role="presentation"
            onClick={(e) => e.stopPropagation()}
          >
            <Checkbox
              isSelected={selected}
              onValueChange={() => toggleSelect(node.id)}
            />
          </div>
        ) : (
          !isDisplayFiltered && (
            <span
              className="cursor-grab touch-none text-default-300 opacity-0 transition-opacity hover:text-default-600 group-hover:opacity-100 active:cursor-grabbing"
              title="拖动排序"
              {...listeners}
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
          )
        )}
        <StatusPill
          label={statusLabel}
          status={rowStatus}
          title={getConnectionStatusMeta(node.connectionStatus).text}
        />
      </div>

      {/* Col 2: Server Name, IP, Version, OS/Uptime & Badges */}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold text-foreground">
            {withRegionFlag(node)}
          </span>
          {isRemoteNode && (
            <Chip className="shrink-0" size="sm" variant="flat">
              远程
            </Chip>
          )}
          {node.group?.trim() && (
            <span className="shrink-0 rounded border border-secondary/20 bg-secondary-100/80 px-1.5 py-0 text-[10px] font-medium text-secondary-700 dark:bg-secondary/20 dark:text-secondary-600">
              {node.group.trim()}
            </span>
          )}
          {showExpiry && (
            <Chip
              className="shrink-0"
              color={expiryMeta.tone}
              size="sm"
              variant="flat"
            >
              {expiryMeta.label}
            </Chip>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-default-400">
          <span className="truncate">{address}</span>
          {!isRemoteNode && node.version && (
            <>
              <span className="opacity-50">·</span>
              <span className="shrink-0 text-default-500">{node.version}</span>
            </>
          )}
          {host && (
            <>
              <span className="opacity-50">·</span>
              <span className="truncate" title={host.full}>
                {host.short}
              </span>
            </>
          )}
          {online && info && (
            <>
              <span className="opacity-50">·</span>
              <span className="shrink-0">{formatUptime(info.uptime)}</span>
            </>
          )}
        </div>
      </div>

      {/* Col 3: CPU / MEM / DISK micro bars */}
      <div className="min-w-0">
        {isRemoteNode ? (
          <span className="text-[11px] text-default-400">
            {node.syncError ? "同步失败" : "远程共享节点"}
          </span>
        ) : (
          <div className="flex items-center gap-2.5">
            <MiniMeter
              hint={info?.cpuCores ? `${info.cpuCores} 核` : undefined}
              label="CPU"
              value={info?.cpuUsage}
            />
            <MiniMeter label="内存" value={info?.memoryUsage} />
            <MiniMeter label="磁盘" value={info?.diskUsage} />
          </div>
        )}
      </div>

      {/* Col 4: Live Speed */}
      <div className="font-mono text-[11px] tabular-nums text-default-600">
        {!isRemoteNode && (upSpeed !== undefined || downSpeed !== undefined) ? (
          <div className="leading-tight">
            <div className="truncate">↑ {formatSpeed(upSpeed ?? 0)}</div>
            <div className="truncate text-default-400">
              ↓ {formatSpeed(downSpeed ?? 0)}
            </div>
          </div>
        ) : (
          <span className="text-default-400">—</span>
        )}
      </div>

      {/* Col 5: Monthly Traffic / Quota */}
      <div className="min-w-0 font-mono text-[11px] tabular-nums">
        {isRemoteNode ? (
          <span className="text-default-400">—</span>
        ) : quota ? (
          <div title={`本期已用 ${quota.used} / 每月额度 ${quota.total}`}>
            <div className="flex items-baseline justify-between gap-1">
              <span className="truncate font-medium text-foreground">
                {quota.used}
              </span>
              <span className="shrink-0 text-[10px] text-default-400">
                /{quota.total}
              </span>
            </div>
            <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-default-100">
              <div
                className={`h-full rounded-full ${
                  quota.pct >= 100
                    ? "bg-danger"
                    : quota.pct >= 85
                      ? "bg-warning"
                      : "bg-primary"
                }`}
                style={{ width: `${Math.min(100, quota.pct)}%` }}
              />
            </div>
          </div>
        ) : (
          <span className="font-medium text-foreground">{monthTotal}</span>
        )}
      </div>

      {/* Col 6: Latency */}
      <div
        className="flex items-center justify-end"
        role="presentation"
        onClick={(e) => e.stopPropagation()}
      >
        {renderLatency(node)}
      </div>

      {/* Col 7: Inline Quick Actions */}
      <div
        className="flex items-center justify-end gap-1"
        role="presentation"
        onClick={(e) => e.stopPropagation()}
      >
        {!selectMode && !isRemoteNode && (
          <>
            {onOpenMonitor && (
              <RowActionButton onPress={() => onOpenMonitor(node.id)}>
                监控
              </RowActionButton>
            )}
            {onOpenInstall && (
              <RowActionButton onPress={() => onOpenInstall(node)}>
                安装
              </RowActionButton>
            )}
            {onOpenEdit && (
              <RowActionButton onPress={() => onOpenEdit(node)}>
                编辑
              </RowActionButton>
            )}
          </>
        )}
        {!selectMode && (
          <RowActionButton onPress={() => setSheetNodeId(node.id)}>
            更多
          </RowActionButton>
        )}
      </div>
    </div>
  );
});

/** The name with the node's country flag in front (admin's choice, else detected). */
function withRegionFlag(node: Node): string {
  const flag = nodeRegionFlag(node.region || node.regionDetected || "");

  // Names that already start with a flag ("🇭🇰 香港") keep their own.
  if (!flag || /^\s*[\u{1F1E6}-\u{1F1FF}]/u.test(node.name)) return node.name;

  return `${flag} ${node.name}`;
}

/** "Debian 12 · kvm" for the row, every fact for its tooltip. */
function hostSummary(node: Node): { short: string; full: string } | null {
  const os = node.hostOs?.trim() ?? "";
  const virt = node.hostVirtualization?.trim() ?? "";

  if (!os && !virt) return null;
  const shortOs = os
    .replace(/\s*\(.*\)\s*$/, "")
    .replace(/\s*GNU\/Linux/, "")
    .replace(/\s+LTS$/, "");
  const short = [shortOs, virt && virt !== "none" ? virt : ""]
    .filter(Boolean)
    .join(" · ");
  const full = [
    os && `系统：${os}`,
    node.hostKernel && `内核：${node.hostKernel}`,
    node.hostArch && `架构：${node.hostArch}`,
    node.hostCpuName && `CPU：${node.hostCpuName}`,
    virt && `虚拟化：${virt === "none" ? "无（物理机）" : virt}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { short: short || os, full };
}

const gbText = (bytes: number) => {
  const gb = bytes / 2 ** 30;

  if (gb >= 1024) return `${(gb / 1024).toFixed(gb >= 10240 ? 0 : 1)} TB`;

  return `${gb >= 100 ? Math.round(gb) : gb.toFixed(1)} GB`;
};

/** This period's traffic against the monthly quota, as the node counts it. */
function quotaUsage(
  node: Node,
  month?: [number, number],
): { used: string; total: string; pct: number } | null {
  if (!node.trafficQuotaGb || !month) return null;
  const [down, up] = month;
  const used =
    node.trafficCalc === "max"
      ? Math.max(up, down)
      : node.trafficCalc === "up"
        ? up
        : node.trafficCalc === "down"
          ? down
          : up + down;
  const total = node.trafficQuotaGb * 2 ** 30;

  return {
    used: gbText(used),
    total: gbText(total),
    pct: (used / total) * 100,
  };
}
