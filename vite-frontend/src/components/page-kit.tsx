import type * as React from "react";

import { useLayoutEffect, useRef, useState } from "react";
import { MoreHorizontal, Search, X } from "lucide-react";

import { AnimatedPage } from "@/components/animated-page";
import { Button } from "@/shadcn-bridge/heroui/button";
import { Checkbox } from "@/shadcn-bridge/heroui/checkbox";
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
} from "@/shadcn-bridge/heroui/dropdown";

/*
 * Building blocks every page uses, so pages look alike:
 *   PageHeader   title, one line of help, one primary action
 *   PageTabs     the only tab style
 *   PageToolbar  search, filters, and secondary actions behind "更多"
 *   ListRow      one item per row; tapping opens its actions
 *   EmptyHint    what to do when a list is empty
 */

export interface PageAction {
  key: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  icon?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  extra,
  primary,
  secondary,
}: {
  title: string;
  description?: React.ReactNode;
  /** Optional inline tabs or summary metrics rendered on the same bar. */
  extra?: React.ReactNode;
  primary?: PageAction;
  /** A second, quieter action left of the primary one. */
  secondary?: PageAction;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <h1
          className="page-title shrink-0 text-[17px] font-semibold tracking-tight text-foreground"
          title={typeof description === "string" ? description : undefined}
        >
          {title}
        </h1>
        {extra && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {extra}
          </div>
        )}
      </div>
      {(primary || secondary) && (
        <div className="flex shrink-0 items-center gap-1.5">
          {secondary && (
            <Button
              className="h-8 gap-1.5 border-border bg-content1 text-foreground hover:bg-surface-subtle dark:text-foreground"
              isDisabled={secondary.disabled}
              size="sm"
              startContent={secondary.icon}
              variant="bordered"
              onPress={secondary.onPress}
            >
              {secondary.label}
            </Button>
          )}
          {primary && (
            <Button
              className="h-8"
              color="primary"
              isDisabled={primary.disabled}
              size="sm"
              onPress={primary.onPress}
            >
              {primary.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export interface PageTab<T extends string> {
  key: T;
  label: string;
  badge?: React.ReactNode;
}

export function PageTabs<T extends string>({
  value,
  tabs,
  onChange,
}: {
  value: T;
  tabs: Array<PageTab<T>>;
  onChange: (key: T) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  // The phone's sliding pill: where the selected tab is. "ready" places it
  // without a slide (first paint), "moving" slides it to a new tab.
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const lastValue = useRef(value);

  useLayoutEffect(() => {
    const list = listRef.current;

    if (!list) return;
    const place = () => {
      const tab = list.querySelector<HTMLElement>('[aria-selected="true"]');

      if (tab) setPill({ x: tab.offsetLeft, w: tab.offsetWidth });
    };

    place();
    const ro = new ResizeObserver(place);

    ro.observe(list);
    list
      .querySelectorAll<HTMLElement>('[role="tab"]')
      .forEach((t) => ro.observe(t));

    return () => ro.disconnect();
  }, [value, tabs.length]);

  // After a switch: slide the pill, fade in what is under the tabs.
  useLayoutEffect(() => {
    if (lastValue.current === value) return;
    lastValue.current = value;
    setMoving(true);
    // A mark on the parent fades whatever sits after the tabs, including a
    // loading state replaced by the content while the mark is on.
    const parent = listRef.current?.parentElement;

    if (!parent) return;
    parent.classList.remove("tabs-switched");
    void parent.offsetWidth;
    parent.classList.add("tabs-switched");
    const timer = window.setTimeout(
      () => parent.classList.remove("tabs-switched"),
      400,
    );

    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <div
      ref={listRef}
      className="page-tabs mb-3 flex gap-1.5 overflow-x-auto scrollbar-hide"
      data-indicator={pill ? (moving ? "moving" : "ready") : undefined}
      role="tablist"
    >
      {pill && (
        <span
          aria-hidden
          className="page-tabs-indicator"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
        />
      )}
      {tabs.map((t) => (
        <button
          key={t.key}
          aria-selected={value === t.key}
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs transition-all ${
            value === t.key
              ? "border-primary/45 bg-primary-100/90 font-semibold text-primary-800 shadow-[0_1px_2px_rgba(180,83,9,0.08)] dark:border-primary/45 dark:bg-primary/20 dark:text-primary"
              : "border-border bg-content1 text-default-600 hover:border-primary/35 hover:text-foreground"
          }`}
          role="tab"
          type="button"
          onClick={() => onChange(t.key)}
        >
          <span className="truncate">{t.label}</span>
          {t.badge !== undefined && t.badge !== null && (
            <span className="shrink-0 font-mono text-[11px] font-normal tabular-nums opacity-75">
              {t.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function PageToolbar({
  search,
  onSearch,
  placeholder = "搜索",
  children,
  more,
  primary,
}: {
  search?: string;
  onSearch?: (v: string) => void;
  placeholder?: string;
  /** Filters shown next to the search box. */
  children?: React.ReactNode;
  /** Secondary actions, behind a "更多" menu. */
  more?: PageAction[];
  /**
   * The main action, for a tab inside a page whose header holds no
   * action of its own.
   */
  primary?: PageAction;
}) {
  const actions = (more ?? []).filter(Boolean);

  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
      {onSearch && (
        // With a main action too, the search gets a row of its own on a
        // phone instead of shrinking to its icon.
        <label
          className={`page-search flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-input bg-content1 px-2.5 shadow-[0_1px_2px_rgba(60,42,20,0.03)] transition-colors focus-within:border-primary/60 sm:max-w-[16rem] ${primary ? "basis-full sm:basis-auto" : ""}`}
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-default-400" />
          <input
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-default-400"
            enterKeyHint="search"
            placeholder={placeholder}
            type="text"
            value={search ?? ""}
            onChange={(e) => onSearch(e.target.value)}
          />
          {search && (
            <button
              aria-label="清除搜索"
              className="text-default-400 hover:text-foreground"
              type="button"
              onClick={() => onSearch("")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      )}
      {children}
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {actions.length > 0 && (
          <Dropdown placement="bottom-end">
            <DropdownTrigger>
              <button
                aria-label="更多操作"
                className="flex h-8 items-center gap-1 rounded-lg border border-border bg-content1 px-2.5 text-xs text-default-600 transition-colors hover:border-primary/40 hover:bg-surface-subtle hover:text-foreground"
                type="button"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">更多</span>
              </button>
            </DropdownTrigger>
            <DropdownMenu aria-label="更多操作">
              {actions.map((a) => (
                <DropdownItem
                  key={a.key}
                  className={a.disabled ? "pointer-events-none opacity-50" : ""}
                  color={a.danger ? "danger" : "default"}
                  onPress={a.disabled ? undefined : a.onPress}
                >
                  {a.label}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        )}
        {primary && (
          <Button
            className="h-8 shrink-0"
            color="primary"
            isDisabled={primary.disabled}
            size="sm"
            onPress={primary.onPress}
          >
            {primary.label}
          </Button>
        )}
      </div>
    </div>
  );
}

/** A filter button for the toolbar; highlighted while a filter is on. */
export function ToolbarButton({
  active,
  children,
  onPress,
}: {
  active?: boolean;
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <button
      className={`flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs transition-all ${
        active
          ? "border-primary/50 bg-primary-100/90 font-medium text-primary-800 dark:border-primary/45 dark:bg-primary/20 dark:text-primary"
          : "border-border bg-content1 text-default-600 hover:border-primary/35 hover:bg-surface-subtle hover:text-foreground"
      }`}
      type="button"
      onClick={onPress}
    >
      {children}
    </button>
  );
}

/** Bar shown while picking items for a batch action. */
export function SelectionBar({
  count,
  allSelected,
  onToggleAll,
  actions,
  onExit,
}: {
  count: number;
  allSelected: boolean;
  onToggleAll: () => void;
  actions: PageAction[];
  onExit: () => void;
}) {
  return (
    <div className="phone-sticky-bar sticky top-0 z-10 mb-2 flex flex-wrap items-center gap-2 border-b border-divider bg-background py-2">
      <span className="text-sm text-default-600">已选 {count} 个</span>
      <div className="ml-auto flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="flat" onPress={onToggleAll}>
          {allSelected ? "取消全选" : "全选"}
        </Button>
        {actions.map((a) => (
          <Button
            key={a.key}
            color={a.danger ? "danger" : "default"}
            isDisabled={a.disabled || count === 0}
            size="sm"
            variant="flat"
            onPress={a.onPress}
          >
            {a.label}
          </Button>
        ))}
        <Button size="sm" variant="light" onPress={onExit}>
          完成
        </Button>
      </div>
    </div>
  );
}

export type RowStatus = "ok" | "warn" | "bad" | "off";

const STATUS_DOT: Record<RowStatus, string> = {
  ok: "bg-success",
  warn: "bg-warning",
  bad: "bg-danger",
  off: "bg-default-300",
};

/** One item of a list. Tapping it opens its actions. */
export function ListRow({
  status,
  statusTitle,
  title,
  badges,
  meta,
  footer,
  right,
  selectMode,
  selected,
  onSelect,
  onPress,
}: {
  status?: RowStatus;
  statusTitle?: string;
  title: React.ReactNode;
  badges?: React.ReactNode;
  meta?: React.ReactNode;
  /** Below the meta line, e.g. a usage bar. */
  footer?: React.ReactNode;
  /** Shown at the end of the row; clicks on it do not open the row. */
  right?: React.ReactNode;
  selectMode?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  onPress: () => void;
}) {
  const activate = selectMode ? onSelect : onPress;

  return (
    <div
      aria-pressed={selectMode ? selected : undefined}
      className={`list-row group flex w-full cursor-pointer items-center gap-3 border-b border-divider bg-content1 px-3 py-2.5 text-left transition-colors last:border-b-0 ${
        selected
          ? "bg-primary-50/80 dark:bg-primary/10"
          : "hover:bg-surface-subtle"
      }`}
      data-selected={selected ? "true" : undefined}
      role="button"
      tabIndex={0}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate?.();
        }
      }}
    >
      {selectMode && (
        <div
          className="flex shrink-0"
          role="presentation"
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox isSelected={selected} onValueChange={() => onSelect?.()} />
        </div>
      )}
      {status && (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[status]}`}
          title={statusTitle}
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate">{title}</span>
          {badges}
        </div>
        {meta && (
          <div className="truncate text-xs text-default-400">{meta}</div>
        )}
        {footer && <div className="mt-1.5 empty:hidden">{footer}</div>}
      </div>
      {right && !selectMode && (
        <div
          className="flex shrink-0 items-center gap-2"
          role="presentation"
          onClick={(e) => e.stopPropagation()}
        >
          {right}
        </div>
      )}
    </div>
  );
}

export function ListGroup({
  title,
  count,
  children,
}: {
  title?: React.ReactNode;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-3 overflow-hidden rounded-xl border border-border bg-content1 shadow-[0_1px_2px_rgba(60,42,20,0.04)]">
      {title && (
        <h2 className="list-group-title flex items-baseline gap-2 border-b border-border bg-surface-header px-3 py-2 text-xs font-semibold text-default-600">
          {title}
          {count !== undefined && (
            <span className="font-mono text-[11px] font-normal text-default-400">
              {count}
            </span>
          )}
        </h2>
      )}
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

export function EmptyHint({
  text,
  action,
}: {
  text: React.ReactNode;
  action?: PageAction;
}) {
  return (
    <div className="phone-card phone-card-fill flex flex-col items-center gap-3 rounded-xl border border-border bg-content1 px-4 py-10 text-center text-sm text-default-500 shadow-[0_1px_2px_rgba(60,42,20,0.04)]">
      <p>{text}</p>
      {action && (
        <Button color="primary" size="sm" onPress={action.onPress}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

const STATUS_PILL_CLASS: Record<RowStatus, string> = {
  ok: "border-success/25 bg-success-100/80 text-success-700 dark:bg-success/15 dark:text-success-400",
  warn: "border-warning/30 bg-warning-100/85 text-warning-800 dark:bg-warning/15 dark:text-warning-400",
  bad: "border-danger/25 bg-danger-100/80 text-danger-700 dark:bg-danger/15 dark:text-danger-400",
  off: "border-border bg-default-100/90 text-default-500 dark:bg-default-100 dark:text-default-400",
};

/** Compact pastel status pill matching the high-density console style. */
export function StatusPill({
  status,
  label,
  title,
}: {
  status: RowStatus;
  label: string;
  title?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap ${STATUS_PILL_CLASS[status]}`}
      title={title}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[status]}`}
      />
      {label}
    </span>
  );
}

/** Compact bordered action button for dense table rows. */
export function RowActionButton({
  children,
  danger,
  disabled,
  title,
  onPress,
}: {
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  onPress: () => void;
}) {
  return (
    <button
      className={`inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        danger
          ? "border-danger/30 bg-content1 text-danger hover:bg-danger-50 dark:hover:bg-danger/15"
          : "border-border bg-content1 text-default-700 hover:border-primary/45 hover:bg-surface-subtle hover:text-foreground"
      }`}
      disabled={disabled}
      title={title}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
    >
      {children}
    </button>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 2030-01-01; with time: 2030-01-01 08:00. Empty for no date. */
export function formatDate(ms?: number | string | null, withTime = false) {
  if (ms === undefined || ms === null || ms === "" || ms === 0) return "";
  const d = new Date(typeof ms === "string" && /^\d+$/.test(ms) ? +ms : ms);

  if (Number.isNaN(d.getTime())) return "";
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  return withTime
    ? `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    : date;
}

/**
 * A page that can also sit inside another page's tab (the 用户 page hosts
 * 分组 and 限速): embedded, it drops its own padding and header.
 */
export function PageShell({
  embedded,
  children,
}: {
  embedded?: boolean;
  children: React.ReactNode;
}) {
  return embedded ? (
    <div>{children}</div>
  ) : (
    <AnimatedPage className="px-3.5 py-3 lg:px-5 lg:py-3.5">
      {children}
    </AnimatedPage>
  );
}
