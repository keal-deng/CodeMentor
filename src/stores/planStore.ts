// ============================================================
// 学习计划状态管理
// ============================================================

import { create } from 'zustand';
import type { LearningPlan, Chapter, DailyTask } from '@/types';
import { tauriPlan } from '@/lib/tauri';

interface PlanState {
  plans: LearningPlan[];
  activePlan: LearningPlan | null;
  chapters: Chapter[];
  currentChapter: Chapter | null;
  dailyTasks: DailyTask[];

  fetchPlans: (userId: string) => Promise<void>;
  savePlan: (plan: Omit<LearningPlan, 'id' | 'createdAt'>) => Promise<void>;
  updateTaskStatus: (taskId: string, status: DailyTask['status']) => Promise<void>;
  /** 设置当前章节（同时更新 dailyTasks） */
  setCurrentChapter: (chapter: Chapter | null) => void;
}

export const usePlanStore = create<PlanState>((set) => ({
  plans: [],
  activePlan: null,
  chapters: [],
  currentChapter: null,
  dailyTasks: [],

  fetchPlans: async (userId) => {
    const plans = await tauriPlan.getPlans(userId);
    const activePlan = plans.find((p) => p.isActive && p.status === 'active') ?? null;
    const chapters = activePlan?.planContent.chapters ?? [];
    set({ plans, activePlan, chapters });
  },

  savePlan: async (planData) => {
    const saved = await tauriPlan.savePlan(planData);
    set((state) => ({ plans: [...state.plans, saved] }));
  },

  updateTaskStatus: async (taskId, status) => {
    await tauriPlan.updateTaskStatus(taskId, status);
    // 更新本地 chapters 和 dailyTasks 中的任务状态
    const updateTaskInList = (tasks: DailyTask[]) =>
      tasks.map((t) => (t.id === taskId ? { ...t, status } : t));

    set((state) => {
      const chapters = state.chapters.map((ch) => ({
        ...ch,
        dailyTasks: updateTaskInList(ch.dailyTasks),
      }));
      const currentChapter = state.currentChapter
        ? chapters.find((ch) => ch.id === state.currentChapter!.id) ?? state.currentChapter
        : null;
      const dailyTasks = currentChapter?.dailyTasks ?? state.dailyTasks;

      return { chapters, currentChapter, dailyTasks };
    });
  },

  setCurrentChapter: (chapter) => {
    set({
      currentChapter: chapter,
      dailyTasks: chapter?.dailyTasks ?? [],
    });
  },
}));
