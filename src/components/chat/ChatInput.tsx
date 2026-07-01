// ============================================================
// 聊天输入区组件
// 支持普通文本模式和代码模式，Enter 发送 / Shift+Enter 换行
// ============================================================

import { useState, useRef, useCallback } from 'react';
import { Send, Play } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';

/** 防抖：避免短时间内重复触发发送 */
function useDebounce(ms: number): { ready: boolean; trigger: () => void } {
  const lastCall = useRef(0);
  const trigger = useCallback(() => {
    lastCall.current = Date.now();
  }, []);
  const ready = Date.now() - lastCall.current >= ms;
  return { ready, trigger };
}

export default function ChatInput() {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);

  const { inputMode, isStreaming, sendMessage, setInputMode } = useChatStore();
  const debounce = useDebounce(1000);

  const isCodeMode = inputMode === 'code';

  /** 发送消息 */
  const handleSend = useCallback(async () => {
    const content = isCodeMode ? code.trim() : text.trim();
    if (!content || isStreaming) return;
    if (!debounce.ready) return;

    debounce.trigger();
    await sendMessage(content, isCodeMode ? 'code_exercise' : 'text');

    if (isCodeMode) {
      setCode('');
    } else {
      setText('');
    }
    // 重新聚焦输入框
    textareaRef.current?.focus();
  }, [text, code, isCodeMode, isStreaming, sendMessage, debounce]);

  /** 键盘事件：Enter 发送，Shift+Enter 换行 */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  /** 自动调整 textarea 高度 */
  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setText(target.value);
    // 重置高度后再根据内容设置，实现自动增高
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
  }, []);

  return (
    <div className="border-t border-ctp-surface1 bg-ctp-base px-4 py-3">
      {isCodeMode ? (
        /* 代码模式：textarea + 运行按钮 */
        <div className="flex flex-col gap-2">
          <textarea
            ref={codeRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入代码..."
            className="min-h-[120px] w-full resize-none rounded-lg border border-ctp-surface1 bg-ctp-crust px-3 py-2 font-mono text-sm text-ctp-text placeholder:text-ctp-overlay0 focus:outline-none focus:ring-2 focus:ring-ctp-blue/50"
            disabled={isStreaming}
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setInputMode('text')}
              className="rounded-lg px-3 py-1.5 text-xs text-ctp-overlay1 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
            >
              切换文本模式
            </button>
            <button
              onClick={handleSend}
              disabled={isStreaming || !code.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ctp-green px-4 py-1.5 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-teal disabled:bg-ctp-surface1 disabled:text-ctp-overlay0"
            >
              <Play size={14} />
              运行
            </button>
          </div>
        </div>
      ) : (
        /* 普通文本模式：单行输入 + 发送按钮 */
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="输入你的问题..."
            rows={1}
            className="max-h-[120px] min-h-[40px] flex-1 resize-none rounded-xl border border-ctp-surface1 bg-ctp-surface0 px-4 py-2.5 text-sm text-ctp-text placeholder:text-ctp-overlay0 focus:outline-none focus:ring-2 focus:ring-ctp-blue/50"
            disabled={isStreaming}
          />
          <button
            onClick={handleSend}
            disabled={isStreaming || !text.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ctp-blue text-ctp-crust transition-colors hover:bg-ctp-sapphire disabled:bg-ctp-surface1 disabled:text-ctp-overlay0"
          >
            <Send size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
