// ============================================================
// 聊天输入区组件
// 支持普通文本模式和代码模式，Enter 发送 / Shift+Enter 换行
// 代码模式使用 Monaco Editor，支持运行和提交
// ============================================================

import { useState, useRef, useCallback } from 'react';
import { Send, Play, CheckCircle2 } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { tauriSandbox } from '@/lib/tauri';
import CodeEditor from '@/components/editor/CodeEditor';

/** 节流钩子：在指定时间间隔内只允许执行一次操作 */
function useThrottle(ms: number): { canCall: () => boolean; markCalled: () => void } {
  const lastCall = useRef(0);
  const canCall = useCallback(() => {
    return Date.now() - lastCall.current >= ms;
  }, [ms]);
  const markCalled = useCallback(() => {
    lastCall.current = Date.now();
  }, []);
  return { canCall, markCalled };
}

export default function ChatInput() {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { inputMode, isStreaming, sendMessage, sendCodeResult, setInputMode } = useChatStore();

  // 发送/提交按钮独立节流（1秒）
  const sendThrottle = useThrottle(1000);
  // 代码运行按钮独立节流（1秒）
  const runThrottle = useThrottle(1000);

  const isCodeMode = inputMode === 'code';

  /** 发送消息 */
  const handleSend = useCallback(async () => {
    const content = isCodeMode ? code.trim() : text.trim();
    if (!content || isStreaming) return;
    if (!sendThrottle.canCall()) return;

    sendThrottle.markCalled();
    await sendMessage(content, isCodeMode ? 'code_exercise' : 'text');

    if (isCodeMode) {
      setCode('');
    } else {
      setText('');
    }
    // 重新聚焦输入框
    textareaRef.current?.focus();
  }, [text, code, isCodeMode, isStreaming, sendMessage, sendThrottle]);

  /** 运行代码：调用沙箱执行（带独立节流） */
  const handleRun = useCallback(async () => {
    const content = code.trim();
    if (!content || isStreaming || isRunning) return;
    if (!runThrottle.canCall()) return;

    runThrottle.markCalled();
    setIsRunning(true);
    try {
      const result = await tauriSandbox.executeCode('python', content);
      // 自动将执行结果发给 AI
      await sendCodeResult(result);
    } catch (err) {
      console.error('代码执行失败:', err);
    } finally {
      setIsRunning(false);
    }
  }, [code, isStreaming, isRunning, sendCodeResult, runThrottle]);

  /** 提交代码：发给 AI 批改 */
  const handleSubmit = useCallback(async () => {
    const content = code.trim();
    if (!content || isStreaming) return;
    if (!sendThrottle.canCall()) return;

    sendThrottle.markCalled();
    await sendMessage(content, 'code_exercise');
    setCode('');
  }, [code, isStreaming, sendMessage, sendThrottle]);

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
        /* 代码模式：Monaco Editor + 运行/提交按钮 */
        <div className="flex flex-col gap-2">
          <CodeEditor
            value={code}
            onChange={(v) => setCode(v)}
            language="python"
            disabled={isStreaming || isRunning}
          />
          <div className="flex items-center justify-between">
            <button
              onClick={() => setInputMode('text')}
              className="rounded-lg px-3 py-1.5 text-xs text-ctp-overlay1 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
            >
              切换文本模式
            </button>
            <div className="flex gap-2">
              <button
                onClick={handleRun}
                disabled={isStreaming || isRunning || !code.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ctp-green px-4 py-1.5 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-teal disabled:bg-ctp-surface1 disabled:text-ctp-overlay0"
              >
                {isRunning ? (
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-ctp-crust border-t-transparent" />
                ) : (
                  <Play size={14} />
                )}
                运行
              </button>
              <button
                onClick={handleSubmit}
                disabled={isStreaming || isRunning || !code.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ctp-blue px-4 py-1.5 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-sapphire disabled:bg-ctp-surface1 disabled:text-ctp-overlay0"
              >
                <CheckCircle2 size={14} />
                提交
              </button>
            </div>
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
