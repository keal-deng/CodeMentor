import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import RightPanel from "./RightPanel";
import StatusBar from "./StatusBar";

/** 三栏布局：左侧 200px 固定导航 + 中间弹性内容 + 右侧 260px 可折叠面板 + 底部状态栏 */
export default function AppLayout() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ctp-base">
      {/* 主体区域：三栏 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左侧导航 */}
        <aside className="w-[200px] flex-shrink-0 border-r border-ctp-surface0">
          <Sidebar />
        </aside>

        {/* 中间主内容 */}
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>

        {/* 右侧面板（可折叠，默认折叠） */}
        <RightPanel />
      </div>

      {/* 底部状态栏 */}
      <StatusBar />
    </div>
  );
}
