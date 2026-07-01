import { NavLink } from "react-router-dom";
import {
  Home,
  ClipboardList,
  GraduationCap,
  FileText,
  User,
  Settings,
} from "lucide-react";

/** 导航菜单项定义 */
const navItems = [
  { to: "/", icon: Home, label: "首页" },
  { to: "/plan", icon: ClipboardList, label: "计划" },
  { to: "/learn", icon: GraduationCap, label: "学习" },
  { to: "/notes", icon: FileText, label: "笔记" },
  { to: "/profile", icon: User, label: "档案" },
] as const;

/** 课程表时间轴任务（简化版，显示最近3个） */
const scheduleItems = [
  { name: "变量与类型", status: "done" as const },
  { name: "函数基础", status: "today" as const },
  { name: "数组操作", status: "pending" as const },
];

/** 任务状态对应的图标 */
const statusIcons: Record<string, string> = {
  done: "✅",
  today: "🔵",
  pending: "⬜",
};

export default function Sidebar() {
  return (
    <div className="flex h-full flex-col bg-ctp-mantle">
      {/* 顶部：用户信息 */}
      <div className="px-4 py-5">
        <div className="flex items-center gap-3">
          {/* 用户头像 */}
          <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-ctp-surface0 text-sm text-ctp-text">
            学
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-ctp-text">
              学习者
            </div>
            <span className="inline-block rounded-[6px] bg-ctp-surface0 px-1.5 py-0.5 text-[10px] text-ctp-subtext0">
              入门阶段
            </span>
          </div>
        </div>
      </div>

      {/* 导航菜单 */}
      <nav className="mt-1 flex-1 space-y-0.5 px-2">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              [
                "flex items-center gap-3 rounded-[6px] px-3 py-2 text-sm transition-colors",
                isActive
                  ? "border-l-2 border-ctp-blue bg-ctp-surface0/50 text-ctp-blue"
                  : "border-l-2 border-transparent text-ctp-subtext1 hover:bg-ctp-surface0 hover:text-ctp-text",
              ].join(" ")
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* 分隔线 */}
      <div className="mx-4 border-t border-ctp-surface0" />

      {/* 课程表时间轴 */}
      <div className="px-4 py-3">
        <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ctp-overlay0">
          今日课程
        </div>
        <div className="space-y-2">
          {scheduleItems.map((item) => (
            <div
              key={item.name}
              className="flex items-center gap-2 text-xs text-ctp-subtext1"
            >
              <span className="w-4 text-center">{statusIcons[item.status]}</span>
              <span className="truncate">{item.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 底部：设置入口 */}
      <div className="border-t border-ctp-surface0 px-2 py-2">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            [
              "flex items-center gap-3 rounded-[6px] px-3 py-2 text-sm transition-colors",
              isActive
                ? "border-l-2 border-ctp-blue bg-ctp-surface0/50 text-ctp-blue"
                : "border-l-2 border-transparent text-ctp-subtext1 hover:bg-ctp-surface0 hover:text-ctp-text",
            ].join(" ")
          }
        >
          <Settings size={18} />
          <span>设置</span>
        </NavLink>
      </div>
    </div>
  );
}
