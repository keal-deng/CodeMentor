// ============================================================
// 聊天状态管理
// ============================================================

import { create } from 'zustand';
import type { ChatMessage, Session, MessageType, ExecutionResult } from '@/types';
import { tauriAI, tauriSession, onStreamToken, onStreamEnd, onStreamError } from '@/lib/tauri';
import type { UnlistenFn } from '@tauri-apps/api/event';

/** 输入模式：普通文本 / 代码 / 选择题 / 开放题 */
type InputMode = 'text' | 'code' | 'quiz_choice' | 'quiz_open';

/** 尝试将 AI 响应内容解析为 JSON 格式，提取 type 和 content */
function tryParseJsonResponse(content: string): { type: MessageType; content: string } | null {
  // 尝试解析整个内容为 JSON
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === 'object' && parsed.type && typeof parsed.content === 'string') {
      const validTypes: MessageType[] = ['text', 'code_exercise', 'code_result', 'quiz_choice', 'quiz_open'];
      const msgType = validTypes.includes(parsed.type) ? parsed.type : 'text';
      return { type: msgType, content: parsed.content };
    }
  } catch {
    // 不是 JSON 格式，忽略
  }

  // 尝试查找内容中是否包含 JSON 块：```json\n{...}\n```
  const jsonBlockRegex = /```json\n([\s\S]*?)```/;
  const match = content.match(jsonBlockRegex);
  if (match) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed && typeof parsed === 'object' && parsed.type && typeof parsed.content === 'string') {
        const validTypes: MessageType[] = ['text', 'code_exercise', 'code_result', 'quiz_choice', 'quiz_open'];
        const msgType = validTypes.includes(parsed.type) ? parsed.type : 'text';
        return { type: msgType, content: parsed.content };
      }
    } catch {
      // 忽略
    }
  }

  return null;
}

/** JSON 类型到输入模式的映射 */
function typeToInputMode(type: MessageType): InputMode {
  switch (type) {
    case 'code_exercise':
      return 'code';
    case 'quiz_choice':
      return 'quiz_choice';
    case 'quiz_open':
      return 'quiz_open';
    default:
      return 'text';
  }
}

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
  /** 发送代码执行结果给 AI（作为上下文） */
  sendCodeResult: (executionResult: ExecutionResult) => Promise<void>;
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
    await tauriSession.appendMessage({
      session_id: currentSession.id,
      message: {
        role: userMessage.role,
        type: userMessage.type,
        content: userMessage.content,
      },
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
            // 尝试解析 AI 响应的 JSON 格式
            const parsed = tryParseJsonResponse(lastMsg.content);
            if (parsed) {
              // 更新消息的 type 和 content（去除 JSON 包装）
              const updatedMessages = [...messages];
              updatedMessages[updatedMessages.length - 1] = {
                ...lastMsg,
                type: parsed.type,
                content: parsed.content,
              };
              set((state) => ({ ...state, messages: updatedMessages, inputMode: typeToInputMode(parsed.type) }));

              await tauriSession.appendMessage({
                session_id: sessionId,
                message: {
                  role: lastMsg.role,
                  type: parsed.type,
                  content: parsed.content,
                },
              });
            } else {
              // 尝试通过文本标记检测消息类型
              const detectedType = detectMessageType(lastMsg.content);
              if (detectedType !== 'text') {
                const updatedMessages = [...messages];
                updatedMessages[updatedMessages.length - 1] = {
                  ...lastMsg,
                  type: detectedType,
                };
                set((state) => ({ ...state, messages: updatedMessages, inputMode: typeToInputMode(detectedType) }));
              }

              await tauriSession.appendMessage({
                session_id: sessionId,
                message: {
                  role: lastMsg.role,
                  type: lastMsg.type,
                  content: lastMsg.content,
                },
              });
            }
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
    } catch (err) {
      // 向用户发送错误通知消息
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        type: 'text',
        content: `抱歉，AI 服务响应异常：${err instanceof Error ? err.message : '未知错误'}。请检查网络连接和 API 配置后重试。`,
        timestamp: new Date().toISOString(),
      };
      set((state) => ({ messages: [...state.messages, errorMessage] }));
      cleanup();
    }
  },

  appendStreamChunk: (chunk) => {
    set((state) => {
      const messages = [...state.messages];
      const last = messages[messages.length - 1];
      if (last && last.role === 'assistant') {
        const newContent = last.content + chunk;
        const updated = { ...last, content: newContent };

        // 尝试解析 JSON 格式
        const parsed = tryParseJsonResponse(newContent);
        if (parsed) {
          updated.type = parsed.type;
          updated.content = parsed.content;
          // 同时切换输入模式
          setTimeout(() => {
            get().setInputMode(typeToInputMode(parsed.type));
          }, 0);
        } else {
          // 尝试通过文本标记检测
          const detectedType = detectMessageType(newContent);
          if (detectedType !== 'text') {
            updated.type = detectedType;
            setTimeout(() => {
              get().setInputMode(typeToInputMode(detectedType));
            }, 0);
          }
        }

        messages[messages.length - 1] = updated;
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

  sendCodeResult: async (executionResult) => {
    const { currentSession } = get();
    if (!currentSession) return;

    // 将执行结果格式化为文本，作为 user 消息发给 AI
    const resultContent = `代码执行结果:\nstdout: ${executionResult.stdout}\nstderr: ${executionResult.stderr}\nexit_code: ${executionResult.exitCode}`;

    // sendMessage 会自动创建用户消息、持久化并触发 AI 调用
    const { sendMessage: send } = get();
    await send(resultContent, 'code_result');
  },
}));

/** 通过文本标记检测消息类型 */
function detectMessageType(content: string): MessageType {
  if (content.startsWith('[QUIZ_CHOICE]')) return 'quiz_choice';
  if (content.startsWith('[QUIZ_OPEN]')) return 'quiz_open';
  if (content.startsWith('[EXERCISE]')) return 'code_exercise';
  return 'text';
}
