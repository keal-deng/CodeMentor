// ============================================================
// 对话流容器组件
// 消息列表 + 底部输入区 + 自动滚动 + 流式渲染 + 加载动画
// ============================================================

import { useEffect, useRef, type ReactNode } from 'react';
import { useChatStore } from '@/stores/chatStore';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';

interface ChatStreamProps {
  /** 可选的额外内容插槽，用于嵌入搜索校验卡片、方案选择卡片等 */
  children?: ReactNode;
}

/** AI 思考中动画点 */
function ThinkingDots() {
  return (
    <div className="flex gap-3 mb-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ctp-mauve text-sm">
        🤖
      </div>
      <div className="flex items-center gap-1 rounded-[12px_12px_12px_4px] bg-ctp-surface0 px-4 py-2.5">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ctp-lavender [animation-delay:0ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ctp-lavender [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ctp-lavender [animation-delay:300ms]" />
      </div>
    </div>
  );
}

export default function ChatStream({ children }: ChatStreamProps) {
  const { messages, isStreaming } = useChatStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  // 消息更新或流式渲染时自动滚动到底部
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  // 判断最后一条是否为正在流式渲染的 AI 消息
  const lastMessage = messages[messages.length - 1];
  const isLastStreaming = isStreaming && lastMessage?.role === 'assistant';

  return (
    <div className="flex h-full flex-col">
      {/* 消息列表区域 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && !isStreaming && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-ctp-overlay0">
            <div className="text-4xl">💬</div>
            <p className="text-sm">开始你的学习之旅，输入你想学的内容</p>
          </div>
        )}

        {messages.map((msg, idx) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isStreaming={idx === messages.length - 1 && isLastStreaming}
          />
        ))}

        {/* AI 思考中：流式渲染已开始但最后一条消息内容仍为空 */}
        {isStreaming && lastMessage?.content === '' && <ThinkingDots />}

        {/* 额外内容插槽（搜索校验卡片、方案选择卡片等） */}
        {children}
      </div>

      {/* 底部输入区 */}
      <ChatInput />
    </div>
  );
}
