import { useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle,
  Circle,
  Clock,
  BookOpen,
  Target,
  ArrowRight,
} from 'lucide-react';
import { usePlanStore } from '@/stores/planStore';
import { useUserStore } from '@/stores/userStore';
import Button from '@/components/common/Button';
import type { Chapter, DailyTask } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** 任务状态循环：not_started → in_progress → completed → not_started */
const nextStatus: Record<DailyTask['status'], DailyTask['status']> = {
  not_started: 'in_progress',
  in_progress: 'completed',
  completed: 'not_started',
};

const statusConfig: Record<
  DailyTask['status'],
  { icon: typeof CheckCircle; className: string; label: string }
> = {
  not_started: {
    icon: Circle,
    className: 'text-ctp-overlay0',
    label: '未开始',
  },
  in_progress: {
    icon: Circle,
    className: 'text-ctp-blue',
    label: '进行中',
  },
  completed: {
    icon: CheckCircle,
    className: 'text-ctp-green',
    label: '已完成',
  },
};

/** 章节状态相关配置 */
const chapterIcon = (status: Chapter['status']) =>
  status === 'completed' ? CheckCircle : Circle;

const chapterIconColor = (status: Chapter['status']) =>
  status === 'completed'
    ? 'text-ctp-green'
    : status === 'in_progress'
      ? 'text-ctp-blue'
      : 'text-ctp-overlay0';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlanPage() {
  const navigate = useNavigate();
  const { activeUser } = useUserStore();
  const {
    plans,
    activePlan,
    chapters,
    currentChapter,
    dailyTasks,
    fetchPlans,
    updateTaskStatus,
    setCurrentChapter,
  } = usePlanStore();

  // --------------- 数据加载 ---------------

  useEffect(() => {
    if (activeUser) {
      fetchPlans(activeUser.id);
    }
  }, [activeUser, fetchPlans]);

  // --------------- 派生数据 ---------------

  /** 今天的章节（第一个进行中或未开始的章节） */
  const todayChapter = useMemo(
    () =>
      chapters.find(
        (ch) => ch.status === 'in_progress' || ch.status === 'not_started',
      ) ?? null,
    [chapters],
  );

  /** 总进度百分比 */
  const totalProgress = useMemo(() => {
    const allTasks = chapters.flatMap((ch) => ch.dailyTasks);
    if (allTasks.length === 0) return 0;
    const completed = allTasks.filter((t) => t.status === 'completed').length;
    return Math.round((completed / allTasks.length) * 100);
  }, [chapters]);

  /** 当前章节中第一个待完成的任务 */
  const currentTaskId = useMemo(() => {
    if (!currentChapter) return null;
    const task =
      currentChapter.dailyTasks.find((t) => t.status === 'in_progress') ??
      currentChapter.dailyTasks.find((t) => t.status === 'not_started') ??
      null;
    return task?.id ?? null;
  }, [currentChapter]);

  // --------------- 副作用 ---------------

  /** 自动选中第一个章节 */
  useEffect(() => {
    if (!currentChapter && chapters.length > 0) {
      setCurrentChapter(todayChapter || chapters[0]);
    }
  }, [chapters, currentChapter, todayChapter, setCurrentChapter]);

  // --------------- 事件处理 ---------------

  const handleChapterClick = useCallback(
    (chapter: Chapter) => {
      setCurrentChapter(chapter);
    },
    [setCurrentChapter],
  );

  const handleTaskStatusToggle = useCallback(
    async (task: DailyTask) => {
      await updateTaskStatus(task.id, nextStatus[task.status]);
    },
    [updateTaskStatus],
  );

  // --------------- 渲染 ---------------

  // ---- 加载状态 ----
  if (!activePlan && plans.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <BookOpen className="mx-auto mb-4 h-12 w-12 animate-pulse text-ctp-overlay0" />
          <p className="text-sm text-ctp-subtext0">正在加载学习计划...</p>
        </div>
      </div>
    );
  }

  // ---- 空状态 ----
  if (!activePlan) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <BookOpen className="mx-auto mb-4 h-12 w-12 text-ctp-overlay0" />
          <h2 className="mb-2 text-lg font-semibold text-ctp-text">
            暂无学习计划
          </h2>
          <p className="text-sm text-ctp-subtext0">
            请先完成建档并生成学习计划
          </p>
        </div>
      </div>
    );
  }

  // ---- 正常内容 ----
  return (
    <div className="flex h-full">
      {/* ========== 左侧边栏：章节列表 ========== */}
      <aside className="w-[280px] flex-shrink-0 overflow-y-auto border-r border-ctp-surface0">
        {/* 计划头部信息 */}
        <div className="border-b border-ctp-surface0 p-4">
          <h2 className="mb-1 text-base font-bold text-ctp-text">学习计划</h2>
          <p className="text-sm text-ctp-subtext1">{activePlan.subject}</p>
          <p className="mt-1 line-clamp-2 text-xs text-ctp-subtext0">
            {activePlan.goal}
          </p>

          {/* 总进度条 */}
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-xs text-ctp-subtext0">
              <span>总进度</span>
              <span>{totalProgress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ctp-surface0">
              <div
                className="h-full rounded-full bg-ctp-blue transition-all duration-500"
                style={{ width: `${totalProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* 章节列表 */}
        <div className="py-2">
          {chapters.map((chapter) => {
            const isActive = currentChapter?.id === chapter.id;
            const isToday = todayChapter?.id === chapter.id;
            const completedCount = chapter.dailyTasks.filter(
              (t) => t.status === 'completed',
            ).length;
            const totalCount = chapter.dailyTasks.length;
            const StatusIcon = chapterIcon(chapter.status);
            const iconColor = chapterIconColor(chapter.status);

            return (
              <button
                key={chapter.id}
                onClick={() => handleChapterClick(chapter)}
                className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-ctp-surface0 ${
                  isActive
                    ? 'border-l-2 border-ctp-blue bg-ctp-surface0/50'
                    : 'border-l-2 border-transparent'
                } ${isToday ? 'bg-ctp-blue/5' : ''}`}
              >
                <StatusIcon
                  className={`mt-0.5 h-4 w-4 flex-shrink-0 ${iconColor}`}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-sm font-medium ${
                      isActive ? 'text-ctp-text' : 'text-ctp-subtext1'
                    }`}
                  >
                    {chapter.title}
                  </div>
                  <div className="mt-0.5 text-xs text-ctp-subtext0">
                    {completedCount}/{totalCount} 任务
                    {isToday && (
                      <span className="ml-2 text-ctp-blue">· 今日</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ========== 右侧主内容：章节详情 ========== */}
      <div className="flex-1 overflow-y-auto">
        {currentChapter ? (
          <div className="max-w-3xl p-6">
            {/* 章节标题与目标 */}
            <div className="mb-6">
              <div className="mb-2 flex items-center gap-2">
                <Target className="h-5 w-5 text-ctp-blue" />
                <h1 className="text-xl font-bold text-ctp-text">
                  {currentChapter.title}
                </h1>
              </div>
              <p className="text-sm text-ctp-subtext0">
                {currentChapter.goal}
              </p>
            </div>

            {/* 每日任务列表 */}
            <div className="space-y-3">
              {(currentChapter.dailyTasks.length > 0
                ? currentChapter.dailyTasks
                : dailyTasks
              ).map((task) => {
                const { icon: TaskStatusIcon, className: statusClass, label: statusLabel } =
                  statusConfig[task.status];
                const isCurrentTask =
                  todayChapter?.id === currentChapter.id &&
                  task.id === currentTaskId;

                return (
                  <div
                    key={task.id}
                    className="rounded-lg border border-ctp-surface1 bg-ctp-surface0 p-4 transition-colors hover:border-ctp-overlay0"
                  >
                    <div className="flex items-start justify-between gap-4">
                      {/* 左侧：任务信息 */}
                      <div className="flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <span className="rounded bg-ctp-surface1 px-2 py-0.5 text-xs font-medium text-ctp-subtext0">
                            第 {task.dayNumber} 天
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-ctp-text">
                          {task.title}
                        </h3>
                        <p className="mt-1 text-xs text-ctp-subtext0">
                          {task.description}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <span className="inline-flex items-center gap-1 text-xs text-ctp-subtext0">
                            <Clock className="h-3 w-3" />
                            {task.estimatedMinutes} 分钟
                          </span>
                        </div>
                      </div>

                      {/* 右侧：状态 + 操作 */}
                      <div className="flex flex-col items-end gap-2">
                        {/* 状态标签（可点击切换） */}
                        <button
                          onClick={() => handleTaskStatusToggle(task)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs transition-colors hover:opacity-80 ${
                            task.status === 'completed'
                              ? 'border-ctp-green/30 bg-ctp-green/10 text-ctp-green'
                              : task.status === 'in_progress'
                                ? 'border-ctp-blue/30 bg-ctp-blue/10 text-ctp-blue'
                                : 'border-ctp-overlay0/30 bg-transparent text-ctp-overlay0'
                          }`}
                        >
                          <TaskStatusIcon className={`h-3 w-3 ${statusClass}`} />
                          {statusLabel}
                        </button>

                        {/* 当前任务的「开始学习」按钮 */}
                        {isCurrentTask && (
                          <Button
                            size="sm"
                            onClick={() => navigate('/learn')}
                          >
                            开始学习
                            <ArrowRight className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 章节无任务时的提示 */}
              {currentChapter.dailyTasks.length === 0 &&
                dailyTasks.length === 0 && (
                  <div className="py-12 text-center">
                    <BookOpen className="mx-auto mb-2 h-8 w-8 text-ctp-overlay0" />
                    <p className="text-sm text-ctp-subtext0">
                      该章节暂无任务
                    </p>
                  </div>
                )}
            </div>
          </div>
        ) : (
          // 未选中章节时的占位
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <BookOpen className="mx-auto mb-4 h-12 w-12 text-ctp-overlay0" />
              <p className="text-sm text-ctp-subtext0">请选择一个章节</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
