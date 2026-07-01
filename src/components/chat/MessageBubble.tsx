// ============================================================
// 消息气泡组件
// 支持 AI/用户消息、代码块语法高亮、流式渲染、时间戳
// ============================================================

import { useMemo } from 'react';
import type { ChatMessage } from '@/types';

interface MessageBubbleProps {
  message: ChatMessage;
  /** 是否为流式渲染中的最后一条 AI 消息 */
  isStreaming?: boolean;
}

/** 简易语法高亮：对常见关键字/字符串/注释着色 */
function highlightCode(code: string): string {
  // 转义 HTML 特殊字符
  const escaped = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 依次替换：注释 → 字符串 → 关键字 → 数字
  return escaped
    // 单行注释
    .replace(/(\/\/.*$)/gm, '<span class="text-ctp-overlay1">$1</span>')
    // 字符串（双引号和单引号）
    .replace(/(&quot;.*?&quot;|".*?"|'.*?')/g, '<span class="text-ctp-green">$1</span>')
    // 关键字
    .replace(
      /\b(function|const|let|var|return|if|else|for|while|class|import|export|from|default|async|await|try|catch|throw|new|this|typeof|instanceof|interface|type|enum|extends|implements|public|private|protected|static|void|null|undefined|true|false|fn|mut|pub|impl|use|struct|match|loop|self|def|print|lambda|yield|with|as|in|not|or|and|is)\b/g,
      '<span class="text-ctp-mauve">$1</span>',
    )
    // 数字
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="text-ctp-peach">$1</span>');
}

/** 将消息内容解析为文本段和代码块段 */
function parseContent(content: string): Array<{ type: 'text' | 'code'; value: string; lang?: string }> {
  const segments: Array<{ type: 'text' | 'code'; value: string; lang?: string }> = [];
  // 匹配 ```lang\n...``` 代码块
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    // 代码块前的文本
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', value: match[2], lang: match[1] || undefined });
    lastIndex = match.index + match[0].length;
  }

  // 剩余文本
  if (lastIndex < content.length) {
    segments.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return segments;
}

/** 格式化时间戳 */
function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export default function MessageBubble({ message, isStreaming = false }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  const segments = useMemo(() => parseContent(message.content), [message.content]);

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} mb-4`}>
      {/* 头像 */}
      {isAssistant && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ctp-mauve text-sm">
          🤖
        </div>
      )}

      {/* 气泡区域 */}
      <div className={`max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? 'rounded-[12px_12px_4px_12px] bg-ctp-blue text-ctp-crust'
              : 'rounded-[12px_12px_12px_4px] bg-ctp-surface0 text-ctp-text'
          }`}
        >
          {segments.map((seg, idx) =>
            seg.type === 'code' ? (
              <div key={idx} className="my-2 overflow-hidden rounded-lg bg-ctp-crust">
                {/* 代码块头部：语言标签 */}
                {seg.lang && (
                  <div className="flex items-center justify-between border-b border-ctp-surface0 px-3 py-1">
                    <span className="text-xs text-ctp-overlay1">{seg.lang}</span>
                  </div>
                )}
                <pre className="overflow-x-auto p-3 font-mono text-xs text-ctp-text">
                  <code dangerouslySetInnerHTML={{ __html: highlightCode(seg.value) }} />
                </pre>
              </div>
            ) : (
              <span key={idx} className="whitespace-pre-wrap">
                {seg.value}
              </span>
            ),
          )}

          {/* 流式渲染光标 */}
          {isStreaming && isAssistant && (
            <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-ctp-lavender align-text-bottom" />
          )}
        </div>

        {/* 时间戳 */}
        <div className={`mt-1 text-[10px] text-ctp-overlay0 ${isUser ? 'text-right' : 'text-left'}`}>
          {formatTime(message.timestamp)}
        </div>
      </div>
    </div>
  );
}
