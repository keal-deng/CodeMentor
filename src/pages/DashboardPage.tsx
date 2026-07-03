// ============================================================
// 首页仪表盘
// 展示今日任务、学习统计、最近学习记录
// ============================================================

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Target,
  TrendingUp,
  Brain,
  RefreshCw,
} from 'lucide-react';
import { useUserStore } from '@/stores/userStore';
import { usePlanStore } from '@/stores/planStore';
import { tauriReview } from '@/lib/tauri';
import type { Chapter, DailyTask, ConceptReview } from '@/types';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { activeUser } = useUserStore();
  const { activePlan, chapters, fetchPlans } = usePlanStore();
  const [isLoading, setIsLoading] = useState(true);
  const [reviewConcepts, setReviewConcepts] = useState<ConceptReview[]>([]);

  /** 首次加载时获取学习计划数据和待复习概念 */
  useEffect(() => {
    const load = async () => {
      if (!activeUser) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        await Promise.all([
          fetchPlans(activeUser.id),
          tauriReview.getReviewConcepts(activeUser.id).then(setReviewConcepts).catch(() => {}),
        ]);
      } catch {
        // 静默处理，页面显示空状态
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [activeUser, fetchPlans]);

  // ========================
  // 今日任务：取第一个进行中或未开始的任务
  // ========================
  const todayTask = useMemo<{ chapter: Chapter; task: DailyTask } | null>(() => {
    if (!chapters.length) return null;

    // 优先找进行中的任务
    for (const ch of chapters) {
      const found = ch.dailyTasks.find((t) => t.status === 'in_progress');
      if (found) return { chapter: ch, task: found };
    }
    // 再找第一个未开始的任务
    for (const ch of chapters) {
      const found = ch.dailyTasks.find((t) => t.status === 'not_started');
      if (found) return { chapter: ch, task: found };
    }
    return null;
  }, [chapters]);

  // ========================
  // 学习统计
  // ========================
  const stats = useMemo(() => {
    const completedChapters = chapters.filter((c) => c.status === 'completed').length;
    const totalChapters = chapters.length;

    // 统计完成了哪些天（从已完成任务的 dayNumber 去重）
    const completedDayNumbers = new Set<number>();
    for (const ch of chapters) {
      for (const t of ch.dailyTasks) {
        if (t.status === 'completed') {
          completedDayNumbers.add(t.dayNumber);
        }
      }
    }

    return {
      completedChapters,
      totalChapters,
      studyDays: completedDayNumbers.size,
      completionRate: totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0,
    };
  }, [chapters]);

  // ========================
  // 最近学习记录（最近完成的 3 个任务）
  // ========================
  const recentTasks = useMemo<{ chapter: Chapter; task: DailyTask }[]>(() => {
    const completed: { chapter: Chapter; task: DailyTask }[] = [];
    for (const ch of chapters) {
      for (const t of ch.dailyTasks) {
        if (t.status === 'completed' && t.completedAt) {
          completed.push({ chapter: ch, task: t });
        }
      }
    }
    completed.sort(
      (a, b) => new Date(b.task.completedAt!).getTime() - new Date(a.task.completedAt!).getTime(),
    );
    return completed.slice(0, 3);
  }, [chapters]);

  /** 导航至学习页 */
  const handleNavigateToLearn = useCallback(() => {
    navigate('/learn');
  }, [navigate]);

  // ========================
  // 加载状态
  // ========================
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center gap-2 text-ctp-subtext0">
          <Loader2 size={20} className="animate-spin" />
          <span>加载中...</span>
        </div>
      </div>
    );
  }

  // ========================
  // 无活跃用户
  // ========================
  if (!activeUser) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <UserIcon className="h-12 w-12 text-ctp-overlay0" />
        <p className="text-ctp-subtext0">请先创建学习档案</p>
        <button
          onClick={() => navigate('/onboarding')}
          className="rounded-lg bg-ctp-blue px-6 py-2 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-sapphire"
        >
          创建档案
        </button>
      </div>
    );
  }

  // ========================
  // 无学习计划
  // ========================
  if (!activePlan && !isLoading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <BookOpen className="h-12 w-12 text-ctp-overlay0" />
        <p className="text-ctp-subtext0">暂无学习计划</p>
        <button
          onClick={handleNavigateToLearn}
          className="rounded-lg bg-ctp-blue px-6 py-2 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-sapphire"
        >
          开始制定计划
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-6 overflow-auto p-6">
      {/* ====== 顶部：今日任务 ====== */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ctp-text">
          <Calendar size={20} className="text-ctp-blue" />
          今日任务
        </h2>

        <div className="rounded-xl border-2 border-ctp-blue/40 bg-ctp-mantle p-5 shadow-sm shadow-ctp-blue/10">
          {todayTask ? (
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded-md bg-ctp-blue/10 px-2 py-0.5 text-xs font-medium text-ctp-blue">
                    {todayTask.chapter.title}
                  </span>
                  {todayTask.task.status === 'in_progress' && (
                    <span className="flex items-center gap-1 rounded-md bg-ctp-yellow/10 px-2 py-0.5 text-xs text-ctp-yellow">
                      <Clock size={12} />
                      进行中
                    </span>
                  )}
                </div>
                <h3 className="text-base font-medium text-ctp-text">
                  {todayTask.task.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-ctp-subtext0">
                  {todayTask.task.description}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-ctp-overlay1">
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    预计 {todayTask.task.estimatedMinutes} 分钟
                  </span>
                </div>
              </div>

              <button
                onClick={handleNavigateToLearn}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-ctp-blue px-5 py-2.5 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-sapphire"
              >
                {todayTask.task.status === 'not_started' ? '开始今日学习' : '继续学习'}
                <ChevronRight size={16} />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle size={32} className="text-ctp-green" />
              <p className="text-sm text-ctp-subtext0">所有任务已完成！</p>
              <button
                onClick={handleNavigateToLearn}
                className="flex items-center gap-1.5 rounded-lg bg-ctp-blue px-5 py-2 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-sapphire"
              >
                开始新学习
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ====== 间隔重复：今日待复习概念 ====== */}
      {reviewConcepts.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ctp-text">
            <Brain size={20} className="text-ctp-mauve" />
            今日待复习
          </h2>

          <div className="rounded-xl border border-ctp-mauve/30 bg-ctp-mantle p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm text-ctp-subtext0">
                你有 <span className="font-semibold text-ctp-mauve">{reviewConcepts.length}</span> 个概念需要复习
              </p>
              <button
                onClick={handleNavigateToLearn}
                className="flex items-center gap-1 rounded-lg bg-ctp-mauve/10 px-3 py-1.5 text-xs font-medium text-ctp-mauve transition-colors hover:bg-ctp-mauve/20"
              >
                <RefreshCw size={12} />
                开始复习
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {reviewConcepts.slice(0, 6).map((concept) => (
                <span
                  key={concept.id}
                  className="rounded-full border border-ctp-mauve/20 bg-ctp-mauve/5 px-3 py-1 text-xs text-ctp-mauve"
                >
                  {concept.conceptName}
                </span>
              ))}
              {reviewConcepts.length > 6 && (
                <span className="rounded-full border border-ctp-surface2 px-3 py-1 text-xs text-ctp-overlay0">
                  +{reviewConcepts.length - 6} 更多
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ====== 中间：学习统计 ====== */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ctp-text">
          <TrendingUp size={20} className="text-ctp-green" />
          学习统计
        </h2>

        <div className="grid grid-cols-3 gap-4">
          {/* 已完成章节 */}
          <div className="rounded-xl border border-ctp-surface1 bg-ctp-mantle p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-ctp-subtext0">
              <BookOpen size={16} className="text-ctp-blue" />
              已完成章节
            </div>
            <div className="text-2xl font-bold text-ctp-text">
              {stats.completedChapters}
              <span className="ml-1 text-base font-normal text-ctp-overlay1">
                / {stats.totalChapters}
              </span>
            </div>
          </div>

          {/* 学习天数 */}
          <div className="rounded-xl border border-ctp-surface1 bg-ctp-mantle p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-ctp-subtext0">
              <Calendar size={16} className="text-ctp-green" />
              学习天数
            </div>
            <div className="text-2xl font-bold text-ctp-text">
              {stats.studyDays}
              <span className="ml-1 text-base font-normal text-ctp-overlay1">天</span>
            </div>
          </div>

          {/* 完成率 */}
          <div className="rounded-xl border border-ctp-surface1 bg-ctp-mantle p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-ctp-subtext0">
              <Target size={16} className="text-ctp-yellow" />
              完成率
            </div>
            <div className="text-2xl font-bold text-ctp-text">
              {stats.completionRate}
              <span className="ml-1 text-base font-normal text-ctp-overlay1">%</span>
            </div>
            {/* 进度条 */}
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ctp-surface0">
              <div
                className="h-full rounded-full bg-ctp-green transition-all duration-500"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ====== 底部：最近学习记录 ====== */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ctp-text">
          <FileText size={20} className="text-ctp-mauve" />
          最近学习记录
        </h2>

        {recentTasks.length > 0 ? (
          <div className="space-y-2">
            {recentTasks.map(({ chapter, task }) => (
              <div
                key={task.id}
                className="flex items-center justify-between rounded-xl border border-ctp-surface1 bg-ctp-mantle px-4 py-3 transition-colors hover:border-ctp-surface2"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle size={18} className="shrink-0 text-ctp-green" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ctp-text">
                      {task.title}
                    </div>
                    <div className="text-xs text-ctp-overlay1">
                      {chapter.title}
                      {task.completedAt && (
                        <>
                          <span className="mx-1.5">·</span>
                          {new Date(task.completedAt).toLocaleDateString('zh-CN', {
                            month: 'long',
                            day: 'numeric',
                          })}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-ctp-subtext0">
                  {task.estimatedMinutes} 分钟
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ctp-surface2 bg-ctp-mantle py-8">
            <FileText size={28} className="text-ctp-overlay0" />
            <p className="text-sm text-ctp-subtext0">暂无学习记录</p>
          </div>
        )}

        {/* 开始新学习按钮 */}
        <div className="mt-4 flex justify-center">
          <button
            onClick={handleNavigateToLearn}
            className="flex items-center gap-2 rounded-lg border border-ctp-surface2 bg-ctp-mantle px-6 py-2.5 text-sm font-medium text-ctp-text transition-colors hover:bg-ctp-surface0 hover:text-ctp-blue"
          >
            <BookOpen size={16} />
            开始新学习
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}

// ============================================================
// 内联 SVG 图标（避免 lucide 中未导出的图标）
// ============================================================

function UserIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
