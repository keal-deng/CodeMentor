// ============================================================
// Tauri 命令调用封装
// 提供类型安全的 API，统一管理所有 invoke 调用和事件监听
// 注意：参数名使用蛇形命名（snake_case）以匹配 Rust 后端
// ============================================================

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  User,
  LearningPlan,
  DailyTask,
  Session,
  ChatMessage,
  Note,
  ConceptReview,
  AppConfig,
  SearchResult,
  ExecutionResult,
} from '@/types';

// -----------------------------------------------------------
// 通用 invoke 封装
// -----------------------------------------------------------

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return invoke<T>(command, args);
}

// -----------------------------------------------------------
// 用户档案
// -----------------------------------------------------------

export const tauriUser = {
  getUsers: () => call<User[]>('get_users'),

  createUser: (input: Omit<User, 'id' | 'isActive' | 'createdAt' | 'updatedAt'>) =>
    call<User>('create_user', { input }),

  updateUser: (input: User) => call<void>('update_user', { input }),

  deleteUser: (user_id: string) => call<void>('delete_user', { user_id }),

  switchActiveUser: (user_id: string) => call<void>('switch_active_user', { user_id }),

  getActiveUser: () => call<User | null>('get_active_user'),
};

// -----------------------------------------------------------
// 学习计划
// -----------------------------------------------------------

export const tauriPlan = {
  getPlans: (user_id: string) => call<LearningPlan[]>('get_plans', { user_id }),

  savePlan: (input: Omit<LearningPlan, 'id' | 'createdAt'>) =>
    call<LearningPlan>('save_plan', { input }),

  updateTaskStatus: (input: { task_id: string; status: DailyTask['status'] }) =>
    call<void>('update_task_status', { input }),

  checkChapterCompletion: (chapter_id: string) =>
    call<boolean>('check_chapter_completion', { chapter_id }),
};

// -----------------------------------------------------------
// 会话与消息
// -----------------------------------------------------------

export const tauriSession = {
  createSession: (input: { chapter_id: string; daily_task_id?: string }) =>
    call<Session>('create_session', { input }),

  getSessions: (chapter_id: string) =>
    call<Session[]>('get_sessions', { chapter_id }),

  appendMessage: (input: { session_id: string; message: Omit<ChatMessage, 'id' | 'timestamp'> }) =>
    call<void>('append_message', { input }),
};

// -----------------------------------------------------------
// AI 对话
// -----------------------------------------------------------

export const tauriAI = {
  chatStream: (session_id: string, user_message: string, skill_type?: string) =>
    call<void>('chat_stream', { session_id, user_message, skill_type: skill_type ?? null }),

  chatWithSearch: (session_id: string, user_message: string) =>
    call<SearchResult[]>('chat_with_search', { session_id, user_message }),
};

// -----------------------------------------------------------
// 搜索
// -----------------------------------------------------------

export const tauriSearch = {
  searchWeb: (query: string) => call<SearchResult[]>('search_web', { query }),
};

// -----------------------------------------------------------
// 代码沙箱
// -----------------------------------------------------------

export const tauriSandbox = {
  executeCode: (language: string, source_code: string) =>
    call<ExecutionResult>('execute_code', { language, source_code }),
};

// -----------------------------------------------------------
// 笔记
// -----------------------------------------------------------

export const tauriNote = {
  saveNote: (input: Omit<Note, 'id' | 'createdAt'>) => call<Note>('save_note', { input }),

  getNotes: (chapter_id: string) => call<Note[]>('get_notes', { chapter_id }),

  exportNote: (note_id: string) => call<string>('export_note', { note_id }),
};

// -----------------------------------------------------------
// 间隔重复
// -----------------------------------------------------------

export const tauriReview = {
  getReviewConcepts: (user_id: string) =>
    call<ConceptReview[]>('get_review_concepts', { user_id }),

  saveConceptReview: (concept_name: string, user_id: string, chapter_id: string) =>
    call<ConceptReview>('save_concept_review', { concept_name, user_id, chapter_id }),

  updateReviewStatus: (input: { id: string; mastery_level?: number; review_interval_days?: number }) =>
    call<void>('update_review_status', { input }),
};

// -----------------------------------------------------------
// 配置
// -----------------------------------------------------------

export const tauriConfig = {
  getConfig: () => call<AppConfig>('get_config'),

  saveConfig: (config: AppConfig) => call<void>('save_config', { config }),
};

// -----------------------------------------------------------
// 事件监听封装（用于流式响应等场景）
// -----------------------------------------------------------

/** 监听 AI 流式 token 事件 */
export function onStreamToken(
  sessionId: string,
  handler: (token: string) => void,
): Promise<UnlistenFn> {
  return listen<string>(`stream-token-${sessionId}`, (event) => {
    handler(event.payload);
  });
}

/** 监听 AI 流式完成事件 */
export function onStreamEnd(
  sessionId: string,
  handler: () => void,
): Promise<UnlistenFn> {
  return listen<void>(`stream-end-${sessionId}`, () => {
    handler();
  });
}

/** 监听 AI 流式错误事件 */
export function onStreamError(
  sessionId: string,
  handler: (error: string) => void,
): Promise<UnlistenFn> {
  return listen<string>(`stream-error-${sessionId}`, (event) => {
    handler(event.payload);
  });
}
