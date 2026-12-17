import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronsLeft,
  ChevronsRight,
  Globe,
  LayoutGrid,
  Link2,
  LogOut,
  Menu,
  Moon,
  Rss,
  Server,
  Settings,
  Share2,
  Sun,
  UserRound,
} from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { VersionFooter } from "@/components/version-footer";
import { safeLogout } from "@/utils/logout";
import { siteConfig } from "@/config/site";
import { useMobileBreakpoint } from "@/hooks/useMobileBreakpoint";
import { useThemeContext } from "@/themes/context";

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  // Menu heading shown above this item.
  section?: string;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { effectiveMode, setMode } = useThemeContext();
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem("sidebar_collapsed") === "true",
  );
  const isMobile = useMobileBreakpoint();

  // 菜单项按 线路 / 分发 / 系统 分组；规则和隧道在 中转 里，监控在 节点 和 中转 里
  const menuItems: MenuItem[] = [
    {
      path: "/dashboard",
      label: "概览",
      icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/node",
      section: "线路",
      label: "服务器",
      icon: <Server className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/inbound",
      label: "节点",
      icon: <Globe className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/relay",
      label: "中转",
      icon: <Link2 className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/subscription",
      section: "分发",
      label: "订阅",
      icon: <Rss className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/panel-sharing",
      section: "系统",
      label: "共享",
      icon: <Share2 className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      path: "/config",
      label: "设置",
      icon: <Settings className="h-4 w-4" strokeWidth={1.85} />,
    },
  ];

  useEffect(() => {
    if (!isMobile) {
      setMobileMenuVisible(false);
    }
  }, [isMobile]);

  // The layout now stays mounted across pages: start each page at the top
  // and with the mobile menu closed, as a fresh layout did.
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    setMobileMenuVisible(false);
  }, [location.pathname]);

  // 退出登录
  const handleLogout = () => {
    safeLogout();
  };

  // 切换移动端菜单
  const toggleMobileMenu = () => {
    setMobileMenuVisible(!mobileMenuVisible);
  };

  // 隐藏移动端菜单
  const hideMobileMenu = () => {
    setMobileMenuVisible(false);
  };

  // 切换折叠状态
  const toggleCollapse = () => {
    const newCollapsed = !isCollapsed;

    setIsCollapsed(newCollapsed);
    localStorage.setItem("sidebar_collapsed", newCollapsed.toString());
  };

  const toggleThemeMode = () => {
    setMode(effectiveMode === "dark" ? "light" : "dark");
  };

  // 菜单点击处理
  const handleMenuClick = (path: string) => {
    navigate(path);
    if (isMobile) {
      hideMobileMenu();
    }
  };

  return (
    <div
      className={`flex bg-background ${isMobile ? "min-h-screen" : "h-screen overflow-hidden"}`}
    >
      {/* 移动端遮罩层 */}
      {isMobile && mobileMenuVisible && (
        <button
          aria-label="关闭菜单"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          type="button"
          onClick={hideMobileMenu}
        />
      )}

      {/* 左侧紧凑导航栏：暖米灰护眼底色，高空间利用率 */}
      <aside
        className={`
        ${isMobile ? "fixed top-0 left-0 h-screen" : "relative h-full"}
        ${isMobile && !mobileMenuVisible ? "-translate-x-full" : "translate-x-0"}
        ${isMobile ? "w-52" : isCollapsed ? "w-14" : "w-44"}
        z-50 flex flex-shrink-0 flex-col border-r border-border bg-surface-sidebar
        transition-[width,transform] duration-200`}
      >
        {/* Logo 区域 */}
        <div
          className={`flex h-12 items-center overflow-hidden whitespace-nowrap border-b border-divider/80 ${isCollapsed ? "justify-center px-0" : "px-3.5"}`}
        >
          <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border border-border/80 bg-content1 shadow-[0_1px_2px_rgba(60,42,20,0.06)]">
            <BrandLogo className="h-4.5 w-4.5 flex-shrink-0" size={18} />
          </div>
          {!isCollapsed && (
            <span className="ml-2 truncate text-[14px] font-semibold tracking-tight text-foreground">
              {siteConfig.name}
            </span>
          )}
        </div>

        {/* 菜单导航 */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 scrollbar-hide">
          <ul className="space-y-0.5">
            {menuItems.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (item.path === "/relay" &&
                  ["/tunnel", "/forward"].includes(location.pathname));

              return (
                <li key={item.path}>
                  {item.section &&
                    (isCollapsed ? (
                      <div className="mx-1.5 my-2 border-t border-divider" />
                    ) : (
                      <div className="px-2 pb-1 pt-3 text-[11px] font-medium tracking-wider text-default-400">
                        {item.section}
                      </div>
                    ))}
                  <button
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex h-8 w-full items-center rounded-lg text-left text-[13px] transition-all ${isCollapsed ? "justify-center px-0" : "gap-2 px-2.5"} ${
                      isActive
                        ? "border border-primary/35 bg-content1 font-semibold text-primary-700 shadow-[0_1px_2px_rgba(60,42,20,0.06)] dark:border-primary/40 dark:text-primary"
                        : "border border-transparent text-default-600 hover:bg-content1/60 hover:text-foreground"
                    }`}
                    title={isCollapsed ? item.label : undefined}
                    type="button"
                    onClick={() => handleMenuClick(item.path)}
                  >
                    {isActive && !isCollapsed && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary"
                      />
                    )}
                    <span
                      className={`flex h-4 w-4 flex-shrink-0 items-center justify-center ${
                        isActive ? "text-primary" : "text-default-500"
                      }`}
                    >
                      {item.icon}
                    </span>
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* 底部：账号、退出、主题切换、版本和折叠 */}
        <div className="mt-auto flex flex-shrink-0 flex-col gap-0.5 overflow-hidden whitespace-nowrap border-t border-divider/80 px-2 py-2">
          {!isMobile &&
            [
              {
                key: "account",
                label: "账户与登录",
                icon: UserRound,
                onPress: () => navigate("/profile"),
              },
              {
                key: "logout",
                label: "退出登录",
                icon: LogOut,
                onPress: handleLogout,
              },
            ].map((a) => (
              <button
                key={a.key}
                className={`flex h-7 items-center rounded-md text-xs text-default-600 transition-colors hover:bg-content1/70 hover:text-foreground ${isCollapsed ? "justify-center" : "gap-2 px-2"}`}
                title={a.label}
                type="button"
                onClick={a.onPress}
              >
                <a.icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                {!isCollapsed && <span>{a.label}</span>}
              </button>
            ))}
          <div
            className={`mt-1 flex items-center ${isCollapsed ? "flex-col gap-1" : "justify-between gap-1 px-1.5 pt-1"}`}
          >
            {!isCollapsed && (
              <VersionFooter
                containerClassName="min-w-0"
                poweredClassName="hidden"
                updateBadgeClassName="ml-1 text-primary font-medium"
                version={siteConfig.version}
                versionClassName="truncate text-[11px] font-mono text-default-400"
              />
            )}
            <div className="flex items-center gap-0.5">
              <button
                aria-label={
                  effectiveMode === "dark" ? "切换到亮色模式" : "切换到暗色模式"
                }
                className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-default-500 transition-colors hover:bg-content1/80 hover:text-foreground"
                title={effectiveMode === "dark" ? "亮色护眼模式" : "暗色模式"}
                type="button"
                onClick={toggleThemeMode}
              >
                {effectiveMode === "dark" ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
              {!isMobile && (
                <button
                  aria-label={isCollapsed ? "展开菜单" : "收起菜单"}
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-default-500 transition-colors hover:bg-content1/80 hover:text-foreground"
                  title={isCollapsed ? "展开侧栏" : "收起侧栏"}
                  type="button"
                  onClick={toggleCollapse}
                >
                  {isCollapsed ? (
                    <ChevronsRight className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronsLeft className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* 主内容区域：流式全宽铺满，消除左右大面积空白 */}
      <div
        className={`relative flex min-w-0 flex-1 flex-col bg-background ${isMobile ? "min-h-0" : "h-full overflow-hidden"}`}
      >
        {isMobile && (
          <header className="flex h-11 items-center gap-2 border-b border-border bg-surface-sidebar px-3">
            <button
              aria-label="打开菜单"
              className="flex h-8 w-8 items-center justify-center rounded-md text-foreground hover:bg-content1/70"
              type="button"
              onClick={toggleMobileMenu}
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <BrandLogo className="h-5 w-5" size={20} />
            <span className="text-sm font-semibold">{siteConfig.name}</span>
            <button
              aria-label={
                effectiveMode === "dark" ? "切换到亮色模式" : "切换到暗色模式"
              }
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-default-600 hover:bg-content1/70"
              type="button"
              onClick={toggleThemeMode}
            >
              {effectiveMode === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </header>
        )}

        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <div className="h-full w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
