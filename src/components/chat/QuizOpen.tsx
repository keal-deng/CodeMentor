// ============================================================
// 开放式问答组件
// 展示主观题，提供文本框输入和提交功能，支持 AI 评语展示
// Catppuccin Mocha 主题
// ============================================================

import { useState } from 'react';

interface QuizOpenProps {
  /** 题目文本 */
  question: string;
  /** 提交答案回调 */
  onAnswer: (answer: string) => void;
  /** AI 评语（提交后显示） */
  feedback?: string;
}

export default function QuizOpen({ question, onAnswer, feedback }: QuizOpenProps) {
  const [answer, setAnswer] = useState('');
  const isSubmitted = feedback !== undefined;

  const handleSubmit = () => {
    if (answer.trim()) {
      onAnswer(answer.trim());
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-ctp-surface1 bg-ctp-surface0/50 p-4">
      {/* 题目 */}
      <h4 className="mb-3 text-sm font-semibold text-ctp-text">{question}</h4>

      {/* 文本框 */}
      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        disabled={isSubmitted}
        placeholder="请输入你的回答..."
        rows={4}
        className="w-full resize-none rounded-lg border border-ctp-surface1 bg-ctp-base p-3 text-sm text-ctp-text placeholder-ctp-overlay0 outline-none transition-all focus:border-ctp-blue disabled:opacity-60"
      />

      {/* 提交按钮（仅未提交时显示） */}
      {!isSubmitted && (
        <button
          onClick={handleSubmit}
          disabled={!answer.trim()}
          className="mt-2 w-full rounded-lg bg-ctp-blue py-2 text-sm font-medium text-white transition-colors hover:bg-ctp-blue/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          提交答案
        </button>
      )}

      {/* 反馈区 */}
      {feedback && (
        <div className="mt-3 rounded-lg bg-ctp-mauve/10 p-3 text-sm text-ctp-mauve">
          {feedback}
        </div>
      )}
    </div>
  );
}
