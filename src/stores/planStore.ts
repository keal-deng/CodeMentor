// ============================================================
// 学习计划状态管理
// ============================================================

import { create } from 'zustand';
import type { LearningPlan, Chapter, DailyTask } from '@/types';
import { tauriPlan, tauriSession, tauriNote, tauriAI, onStreamToken, onStreamEnd } from '@/lib/tauri';

interface PlanState {
  plans: LearningPlan[];
  activePlan: LearningPlan | null;
  chapters: Chapter[];
  currentChapter: Chapter | null;
  dailyTasks: DailyTask[];

  fetchPlans: (userId: string) => Promise<void>;
  savePlan: (plan: Omit<LearningPlan, 'id' | 'createdAt'>) => Promise<void>;
  updateTaskStatus: (taskId: string, status: DailyTask['status']) => Promise<void>;
  /** 检查指定章节是否所有任务完成 */
  checkChapterCompletion: (chapterId: string) => Promise<boolean>;
  /** 设置当前章节（同时更新 dailyTasks） */
  setCurrentChapter: (chapter: Chapter | null) => void;
}

/**
 * 生成并保存笔记
 */
async function generateNoteForChapter(
  chapterId: string,
  chapterTitle: string,
  chapterGoal: string,
): Promise<void> {
  try {
    const session = await tauriSession.createSession({ chapter_id: chapterId });

    let markdown = '';

    const unlistenToken = await onStreamToken(session.id, (token: string) => {
      markdown += token;
    });

    const unlistenEnd = await onStreamEnd(session.id, async () => {
      unlistenToken();
      unlistenEnd();
      if (markdown.trim()) {
        await tauriNote.saveNote({
          chapterId,
          markdownContent: markdown,
        });
      }
    });

    // 触发 AI 笔记生成
    await tauriAI.chatStream(
      session.id,
      `请根据以下章节信息生成学习笔记。\n\n章节标题：${chapterTitle}\n章节目标：${chapterGoal}\n\n请用 markdown 格式输出结构化的学习笔记，包含核心概念、代码示例、易错点和总结。`,
      'note_writer',
    );
  } catch (err) {
    console.error('笔记生成失败:', err);
  }
}

export const usePlanStore = create<PlanState>((set, get) => ({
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
    await tauriPlan.updateTaskStatus({ task_id: taskId, status });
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

    // 如果状态变更为 completed，自动检查章节是否全部完成
    if (status === 'completed') {
      const state = get();
      const chapter = state.currentChapter;
      if (chapter) {
        const allCompleted = await tauriPlan.checkChapterCompletion(chapter.id);
        if (allCompleted) {
          // 章节全部完成，自动生成笔记
          await generateNoteForChapter(chapter.id, chapter.title, chapter.goal);
        }
      }
    }
  },

  checkChapterCompletion: async (chapterId: string) => {
    return tauriPlan.checkChapterCompletion(chapterId);
  },

  setCurrentChapter: (chapter) => {
    set({
      currentChapter: chapter,
      dailyTasks: chapter?.dailyTasks ?? [],
    });
  },
}));
