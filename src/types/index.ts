// ============================================================
// 数据类型定义
// ============================================================

// 用户档案
export interface User {
  id: string;
  name: string;
  avatar?: string;
  background: string;
  occupation: string;
  initialInterest: string;
  proficiency: 'zero' | 'basic' | 'read_books';
  targetLevel: string;
  weeklyHours: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// 学习计划
export interface LearningPlan {
  id: string;
  userId: string;
  subject: string;
  goal: string;
  planContent: PlanContent;
  isActive: boolean;
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
}

export interface PlanContent {
  title: string;
  chapters: Chapter[];
}

export interface Chapter {
  id: string;
  planId: string;
  title: string;
  orderIndex: number;
  status: 'not_started' | 'in_progress' | 'completed';
  completedAt?: string;
  dailyTasks: DailyTask[];
  concepts: string[];
  goal: string;
  acceptance: string;
}

export interface DailyTask {
  id: string;
  chapterId: string;
  dayNumber: number;
  title: string;
  description: string;
  estimatedMinutes: number;
  status: 'not_started' | 'in_progress' | 'completed';
  completedAt?: string;
}

// 会话
export interface Session {
  id: string;
  chapterId: string;
  dailyTaskId: string;
  messages: ChatMessage[];
  startedAt: string;
  endedAt?: string;
}

// 聊天消息
export type MessageType =
  | 'text'
  | 'code_exercise'
  | 'code_result'
  | 'quiz_choice'
  | 'quiz_open'
  | 'search_validation'
  | 'plan_option'
  | 'note';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  type: MessageType;
  content: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// 代码提交
export interface CodeSubmission {
  id: string;
  sessionId: string;
  language: string;
  sourceCode: string;
  stdout: string;
  stderr: string;
  isCorrect: boolean;
  aiFeedback: string;
  createdAt: string;
}

// 笔记
export interface Note {
  id: string;
  chapterId: string;
  markdownContent: string;
  createdAt: string;
}

// 间隔重复
export interface ConceptReview {
  id: string;
  userId: string;
  conceptName: string;
  chapterId: string;
  masteryLevel: number;
  reviewIntervalDays: number;
  lastReviewedAt: string;
  nextReviewAt: string;
}

// 应用配置
export interface AppConfig {
  aiApiKey: string;
  aiApiUrl: string;
  aiModel: string;
  tavilyApiKey: string;
  judge0ApiUrl: string;
  judge0ApiKey: string;
  dataPath: string;
}

// 搜索结果
export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

// 方案选项
export interface PlanOption {
  id: string;
  title: string;
  reason: string;
  techStack: string[];
}

// 代码执行结果
export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  status: string;
}
