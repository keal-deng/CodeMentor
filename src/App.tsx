import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './pages/DashboardPage';
import PlanPage from './pages/PlanPage';
import LearnPage from './pages/LearnPage';
import NotesPage from './pages/NotesPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import OnboardingPage from './pages/OnboardingPage';
import { useUserStore } from './stores/userStore';

/** 主布局路由守卫：无活跃用户时重定向到建档页 */
function ProtectedLayout() {
  const { activeUser, fetchActiveUser, isLoading } = useUserStore();

  useEffect(() => {
    fetchActiveUser();
  }, [fetchActiveUser]);

  // 加载中不跳转，避免闪烁
  if (isLoading && activeUser === null) {
    return (
      <div className="flex h-screen items-center justify-center bg-ctp-base">
        <div className="text-ctp-subtext0">加载中...</div>
      </div>
    );
  }

  // 没有活跃用户，跳转建档页
  if (!activeUser) {
    return <Navigate to="/onboarding" replace />;
  }

  return <AppLayout />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 首次启动建档 */}
        <Route path="/onboarding" element={<OnboardingPage />} />
        {/* 主布局（含守卫） */}
        <Route path="/" element={<ProtectedLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="learn" element={<LearnPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        {/* 兜底重定向 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
