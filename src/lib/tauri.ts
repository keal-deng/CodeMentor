// ============================================================
// Tauri 命令调用封装
// 提供类型安全的 API，统一管理所有 invoke 调用和事件监听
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
// 通用 invoke 封装，统一错误处理
// -----------------------------------------------------------

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return invoke<T>(command, args);
}

// -----------------------------------------------------------
// 用户档案
// -----------------------------------------------------------

export const tauriUser = {
  /** 获取所有用户 */
  getUsers: () => call<User[]>('get_users'),

  /** 创建用户 */
  createUser: (user: Omit<User, 'id' | 'isActive' | 'createdAt' | 'updatedAt'>) =>
    call<User>('create_user', { user }),

  /** 更新用户 */
  updateUser: (user: User) => call<void>('update_user', { user }),

  /** 删除用户 */
  deleteUser: (userId: string) => call<void>('delete_user', { userId }),

  /** 切换活跃用户 */
  switchActiveUser: (userId: string) => call<void>('switch_active_user', { userId }),

  /** 获取当前活跃用户 */
  getActiveUser: () => call<User | null>('get_active_user'),
};

// -----------------------------------------------------------
// 学习计划
// -----------------------------------------------------------

export const tauriPlan = {
  /** 获取用户的学习计划列表 */
  getPlans: (userId: string) => call<LearningPlan[]>('get_plans', { userId }),

  /** 保存/更新学习计划 */
  savePlan: (plan: Omit<LearningPlan, 'id' | 'createdAt'>) =>
    call<LearningPlan>('save_plan', { plan }),

  /** 更新任务状态 */
  updateTaskStatus: (taskId: string, status: DailyTask['status']) =>
    call<void>('update_task_status', { taskId, status }),
};

// -----------------------------------------------------------
// 会话与消息
// -----------------------------------------------------------

export const tauriSession = {
  /** 创建新会话 */
  createSession: (chapterId: string, dailyTaskId: string) =>
    call<Session>('create_session', { chapterId, dailyTaskId }),

  /** 获取会话列表 */
  getSessions: (chapterId?: string) =>
    call<Session[]>('get_sessions', { chapterId }),

  /** 追加消息到会话 */
  appendMessage: (sessionId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>) =>
    call<ChatMessage>('append_message', { sessionId, message }),
};

// -----------------------------------------------------------
// AI 对话
// -----------------------------------------------------------

export const tauriAI = {
  /** 流式聊天（通过事件推送 token） */
  chatStream: (sessionId: string, userMessage: string) =>
    call<void>('chat_stream', { sessionId, userMessage }),

  /** 带搜索的聊天 */
  chatWithSearch: (sessionId: string, userMessage: string) =>
    call<SearchResult[]>('chat_with_search', { sessionId, userMessage }),
};

// -----------------------------------------------------------
// 搜索
// -----------------------------------------------------------

export const tauriSearch = {
  /** 网页搜索 */
  searchWeb: (query: string) => call<SearchResult[]>('search_web', { query }),
};

// -----------------------------------------------------------
// 代码沙箱
// -----------------------------------------------------------

export const tauriSandbox = {
  /** 执行代码 */
  executeCode: (language: string, sourceCode: string) =>
    call<ExecutionResult>('execute_code', { language, sourceCode }),
};

// -----------------------------------------------------------
// 笔记
// -----------------------------------------------------------

export const tauriNote = {
  /** 保存笔记 */
  saveNote: (note: Omit<Note, 'id' | 'createdAt'>) => call<Note>('save_note', { note }),

  /** 获取章节笔记 */
  getNotes: (chapterId: string) => call<Note[]>('get_notes', { chapterId }),

  /** 导出笔记为 .md 文件 */
  exportNote: (noteId: string) => call<void>('export_note', { noteId }),
};

// -----------------------------------------------------------
// 间隔重复
// -----------------------------------------------------------

export const tauriReview = {
  /** 获取待复习概念 */
  getReviewConcepts: (userId: string) =>
    call<ConceptReview[]>('get_review_concepts', { userId }),

  /** 更新复习状态 */
  updateReviewStatus: (conceptId: string, masteryLevel: number) =>
    call<void>('update_review_status', { conceptId, masteryLevel }),
};

// -----------------------------------------------------------
// 配置
// -----------------------------------------------------------

export const tauriConfig = {
  /** 获取应用配置 */
  getConfig: () => call<AppConfig>('get_config'),

  /** 保存应用配置 */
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
