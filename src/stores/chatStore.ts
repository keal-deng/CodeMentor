// ============================================================
// 聊天状态管理
// ============================================================

import { create } from 'zustand';
import type { ChatMessage, Session, MessageType } from '@/types';
import { tauriAI, tauriSession, onStreamToken, onStreamEnd, onStreamError } from '@/lib/tauri';
import type { UnlistenFn } from '@tauri-apps/api/event';

/** 输入模式：普通文本 / 代码 / 选择题 / 开放题 */
type InputMode = 'text' | 'code' | 'quiz_choice' | 'quiz_open';

interface ChatState {
  messages: ChatMessage[];
  currentSession: Session | null;
  isStreaming: boolean;
  inputMode: InputMode;

  /** 发送消息并触发 AI 流式回复 */
  sendMessage: (content: string, type?: MessageType) => Promise<void>;
  /** 追加流式 token 到最后一条 assistant 消息 */
  appendStreamChunk: (chunk: string) => void;
  /** 切换输入模式 */
  setInputMode: (mode: InputMode) => void;
  /** 清空消息 */
  clearMessages: () => void;
  /** 加载已有会话 */
  loadSession: (session: Session) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  currentSession: null,
  isStreaming: false,
  inputMode: 'text',

  sendMessage: async (content, type = 'text') => {
    const { currentSession } = get();
    if (!currentSession) return;

    // 构造用户消息并追加到本地
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      type,
      content,
      timestamp: new Date().toISOString(),
    };
    set((state) => ({ messages: [...state.messages, userMessage] }));

    // 持久化用户消息
    await tauriSession.appendMessage(currentSession.id, {
      role: userMessage.role,
      type: userMessage.type,
      content: userMessage.content,
    });

    // 预创建 assistant 消息占位，用于流式拼接
    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      type: 'text',
      content: '',
      timestamp: new Date().toISOString(),
    };
    set((state) => ({
      messages: [...state.messages, assistantMessage],
      isStreaming: true,
    }));

    // 注册流式事件监听
    const unlisteners: UnlistenFn[] = [];
    const sessionId = currentSession.id;

    const cleanup = () => {
      unlisteners.forEach((fn) => fn());
      set({ isStreaming: false });
    };

    try {
      unlisteners.push(
        await onStreamToken(sessionId, (token) => {
          get().appendStreamChunk(token);
        }),
      );
      unlisteners.push(
        await onStreamEnd(sessionId, async () => {
          // 流结束后持久化完整的 assistant 消息
          const { messages } = get();
          const lastMsg = messages[messages.length - 1];
          if (lastMsg && lastMsg.role === 'assistant') {
            await tauriSession.appendMessage(sessionId, {
              role: lastMsg.role,
              type: lastMsg.type,
              content: lastMsg.content,
            });
          }
          cleanup();
        }),
      );
      unlisteners.push(
        await onStreamError(sessionId, () => {
          cleanup();
        }),
      );

      // 触发 Rust 侧流式调用
      await tauriAI.chatStream(sessionId, content);
    } catch {
      cleanup();
    }
  },

  appendStreamChunk: (chunk) => {
    set((state) => {
      const messages = [...state.messages];
      const last = messages[messages.length - 1];
      if (last && last.role === 'assistant') {
        messages[messages.length - 1] = { ...last, content: last.content + chunk };
      }
      return { messages };
    });
  },

  setInputMode: (mode) => {
    set({ inputMode: mode });
  },

  clearMessages: () => {
    set({ messages: [], currentSession: null, isStreaming: false });
  },

  loadSession: (session) => {
    set({
      currentSession: session,
      messages: session.messages,
      isStreaming: false,
    });
  },
}));
