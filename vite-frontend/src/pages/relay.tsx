import type { InboundApiItem, InboundRelayApiItem } from "@/api/types";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import { getStoredValue, setStoredValue } from "@/utils/identity-storage";
import {
  markPageCached,
  pageCached,
  useCachedState,
} from "@/hooks/use-cached-state";
import { useVisiblePolling } from "@/hooks/use-visible-polling";
import { latestProbe } from "@/utils/latest-probe";
import { getInboundList, getInboundRelays, probeInboundRelays } from "@/api";
import { AnimatedPage } from "@/components/animated-page";
import { PageLoadingState } from "@/components/page-state";
import {
  EmptyHint,
  PageHeader,
  PageTabs,
  PageToolbar,
  RowActionButton,
  StatusPill,
  ToolbarButton,
} from "@/components/page-kit";
import { RelayLatencyCell } from "@/components/relay-latency";
import ForwardPage from "@/pages/forward";
import { RelayModal } from "@/pages/inbound/relay-modal";
import TunnelPage from "@/pages/tunnel";
import { TunnelMonitorView } from "@/components/lazy-charts";
import { Chip } from "@/shadcn-bridge/heroui/chip";

type RelayTab = "lines" | "tunnels" | "rules" | "quality";

const TAB_KEY = "flyx_relay_tab";

function readTab(): RelayTab {
  try {
    const v = getStoredValue(localStorage, TAB_KEY);

    if (v === "lines" || v === "tunnels" || v === "rules" || v === "quality")
      return v;
  } catch {
    // Remembering the tab is only a convenience.
  }

  return "lines";
}

const TABS: Array<{ key: RelayTab; label: string }> = [
  { key: "lines", label: "线路" },
  { key: "tunnels", label: "隧道" },
  { key: "rules", label: "规则" },
  { key: "quality", label: "质量" },
];

/**
 * A line's own part of its name: "腾讯成都-YT → TW | Seednet FH" is shown
 * under that landing, so only "腾讯成都-YT" is new.
 */
function relayLabel(l: InboundRelayApiItem): string {
  const full = l.name || l.tunnelName || "中转";
  const cut = full.lastIndexOf(" → ");

  return cut > 0 ? full.slice(0, cut) : full;
}

/** A landing's relay lines: compact horizontal pills/rows with status and latency. */
function RelayLines({
  lines,
  renderLatency,
}: {
  lines: InboundRelayApiItem[];
  renderLatency: (l: InboundRelayApiItem) => React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {lines.map((l) => {
        const entry = l.entries[0];
        const ok = l.forwardExists && l.forwardStatus === 1;

        return (
          <div
            key={l.id}
            className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
              ok
                ? "border-border bg-surface-subtle text-default-700"
                : "border-warning/35 bg-warning-50/70 text-warning-800 dark:bg-warning/15 dark:text-warning-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? "bg-success" : "bg-warning"}`}
              title={ok ? "转发正常" : "转发已暂停或被删除，不会出现在订阅中"}
            />
            <span
              className="max-w-[14rem] truncate font-medium"
              title={l.name || l.tunnelName}
            >
              {relayLabel(l)}
            </span>
            <span className="shrink-0 text-[11px]">
              {renderLatency(l) ?? (
                <span className="font-mono text-default-400">
                  {entry ? `${l.shareHost || entry.Host}:${entry.Port}` : "-"}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Tunnel latency, throughput and errors over time (was 监控 → 隧道). */
function QualityView() {
  return <TunnelMonitorView />;
}

const LINES_PAGE = "relay-lines";

/** Relay lines grouped by the landing they lead to. */
function LinesView() {
  // A revisit shows the last data at once and reloads in the background.
  const [loading, setLoading] = useState(() => !pageCached(LINES_PAGE));
  const [inbounds, setInbounds] = useCachedState<InboundApiItem[]>(
    LINES_PAGE,
    "inbounds",
    [],
  );
  const [relays, setRelays] = useCachedState<InboundRelayApiItem[]>(
    LINES_PAGE,
    "relays",
    [],
  );
  const [editing, setEditing] = useState<InboundApiItem | null>(null);
  const [relayFilter, setRelayFilter] = useState<"all" | "with" | "without">(
    "all",
  );
  const [query, setQuery] = useState("");
  const [probingIds, setProbingIds] = useState<Set<number>>(new Set());
  const loadingRef = useRef(false);
  // A reload asked for during a silent poll (after an edit) runs after it.
  const reloadRef = useRef(false);

  const load = useCallback(async (silent = false): Promise<void> => {
    if (loadingRef.current) {
      if (!silent) reloadRef.current = true;

      return;
    }
    loadingRef.current = true;
    try {
      const [inRes, relRes] = await Promise.all([
        getInboundList(),
        getInboundRelays(0),
      ]);

      if (inRes.code === 0) setInbounds(inRes.data ?? []);
      if (relRes.code === 0) {
        setRelays((prev) => {
          const previous = new Map(prev.map((r) => [r.id, r]));

          return (relRes.data ?? []).map((r) => ({
            ...r,
            latency: latestProbe(r.latency, previous.get(r.id)?.latency),
          }));
        });
      }
      if (inRes.code === 0 && relRes.code === 0) markPageCached(LINES_PAGE);
      if (!silent && (inRes.code !== 0 || relRes.code !== 0))
        toast.error(inRes.msg || relRes.msg || "加载失败");
    } catch {
      if (!silent) toast.error("加载失败");
    } finally {
      loadingRef.current = false;
      setLoading(false);
      if (reloadRef.current) {
        reloadRef.current = false;
        void load(true);
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useVisiblePolling(useCallback(() => load(true), [load]));

  /** Measures the given lines (all when empty) and merges the results. */
  const probe = useCallback(
    async (ids: number[]) => {
      const busy = ids.length > 0 ? ids : relays.map((r) => r.id);

      setProbingIds((prev) => new Set([...prev, ...busy]));
      try {
        const res = await probeInboundRelays(ids);

        if (res.code !== 0) {
          toast.error(res.msg || "检测失败");

          return;
        }
        const data = res.data ?? {};

        setRelays((prev) =>
          prev.map((r) =>
            data[String(r.id)]
              ? { ...r, latency: latestProbe(data[String(r.id)], r.latency) }
              : r,
          ),
        );
      } catch {
        toast.error("检测失败");
      } finally {
        setProbingIds((prev) => {
          const next = new Set(prev);

          busy.forEach((id) => next.delete(id));

          return next;
        });
      }
    },
    [relays],
  );

  const latencyOf = (l: InboundRelayApiItem) =>
    l.forwardExists ? (
      <RelayLatencyCell
        latency={l.latency}
        probing={probingIds.has(l.id)}
        onProbe={() => probe([l.id])}
      />
    ) : null;

  const byInbound = useMemo(() => {
    const m = new Map<number, InboundRelayApiItem[]>();

    for (const r of relays) {
      m.set(r.inboundId, [...(m.get(r.inboundId) ?? []), r]);
    }

    return m;
  }, [relays]);

  if (loading) return <PageLoadingState message="正在加载..." />;

  const q = query.trim().toLowerCase();
  const withRelayCount = inbounds.filter(
    (i) => (byInbound.get(i.id)?.length ?? 0) > 0,
  ).length;
  const withoutRelayCount = inbounds.length - withRelayCount;
  const shown = inbounds.filter((i) => {
    const count = byInbound.get(i.id)?.length ?? 0;

    if (relayFilter === "with" && count === 0) return false;
    if (relayFilter === "without" && count > 0) return false;

    return !q || i.name.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-2.5">
      <PageToolbar
        placeholder="搜索节点名称"
        search={query}
        onSearch={setQuery}
      >
        <ToolbarButton
          active={relayFilter === "all"}
          onPress={() => setRelayFilter("all")}
        >
          全部{" "}
          <span className="font-mono text-[11px] opacity-75">
            {inbounds.length}
          </span>
        </ToolbarButton>
        <ToolbarButton
          active={relayFilter === "with"}
          onPress={() => setRelayFilter("with")}
        >
          已有中转{" "}
          <span className="font-mono text-[11px] opacity-75">
            {withRelayCount}
          </span>
        </ToolbarButton>
        <ToolbarButton
          active={relayFilter === "without"}
          onPress={() => setRelayFilter("without")}
        >
          未中转{" "}
          <span className="font-mono text-[11px] opacity-75">
            {withoutRelayCount}
          </span>
        </ToolbarButton>
        {relays.length > 0 && (
          <ToolbarButton onPress={() => probe([])}>
            {probingIds.size > 0 ? "测延迟中…" : "一键测延迟"}
          </ToolbarButton>
        )}
      </PageToolbar>

      {shown.length === 0 ? (
        <EmptyHint
          text={
            inbounds.length === 0
              ? "还没有节点。先在“节点”里搭建或导入，再回来对接中转"
              : query
                ? "没有匹配的节点"
                : "没有符合条件的中转线路"
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-content1 shadow-[0_1px_2px_rgba(60,42,20,0.04)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-header text-[11px] font-semibold text-default-600">
                <th className="w-24 px-3 py-2">状态</th>
                <th className="w-64 px-3 py-2">落地节点</th>
                <th className="w-40 px-3 py-2">所属服务器 / 端口</th>
                <th className="px-3 py-2">中转线路与延迟</th>
                <th className="w-28 px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {shown.map((i) => {
                const lines = byInbound.get(i.id) ?? [];
                const broken = lines.some(
                  (l) => !(l.forwardExists && l.forwardStatus === 1),
                );
                const landing = i.external ? "导入的节点" : i.nodeName;
                const status =
                  lines.length === 0 ? "off" : broken ? "warn" : "ok";
                const statusLabel =
                  lines.length === 0
                    ? "直连"
                    : broken
                      ? "有暂停"
                      : `${lines.length} 条`;

                return (
                  <tr
                    key={i.id}
                    className={`cursor-pointer transition-colors ${
                      broken
                        ? "bg-warning-50/40 hover:bg-warning-50/70 dark:bg-warning/10"
                        : "bg-content1 hover:bg-surface-subtle"
                    }`}
                    onClick={() => setEditing(i)}
                  >
                    <td className="px-3 py-2">
                      <StatusPill label={statusLabel} status={status} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-foreground">
                          {i.name}
                        </span>
                        {i.relayOnly && (
                          <Chip className="shrink-0" size="sm" variant="flat">
                            仅中转
                          </Chip>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-default-500">
                      {landing} :{i.port}
                    </td>
                    <td
                      className="px-3 py-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {lines.length > 0 ? (
                        <RelayLines lines={lines} renderLatency={latencyOf} />
                      ) : (
                        <span className="text-[11px] text-default-400">
                          暂未配置中转，点击右侧添加
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <RowActionButton onPress={() => setEditing(i)}>
                        {lines.length > 0 ? "管理中转" : "+ 添加中转"}
                      </RowActionButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RelayModal
        item={editing}
        onChanged={() => load()}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

/** 中转: relay lines per landing, plus the tunnel and rule pages. */
export default function RelayPage() {
  const [tab, setTabState] = useState<RelayTab>(readTab);
  const setTab = (t: RelayTab) => {
    setTabState(t);
    try {
      setStoredValue(localStorage, TAB_KEY, t);
    } catch {
      // ignore
    }
  };

  return (
    <AnimatedPage className="px-3.5 py-3 lg:px-5 lg:py-3.5">
      <PageHeader
        description="让客户端先连中转再到节点：线路按节点管理，隧道和规则是底层的转发配置"
        extra={
          <div className="-mb-3">
            <PageTabs tabs={TABS} value={tab} onChange={setTab} />
          </div>
        }
        title="中转"
      />
      {tab === "lines" ? (
        <LinesView />
      ) : tab === "tunnels" ? (
        <TunnelPage embedded />
      ) : tab === "quality" ? (
        <QualityView />
      ) : (
        <ForwardPage embedded />
      )}
    </AnimatedPage>
  );
}
