// ============================================================
// 方案选择卡片
// 展示 AI 推荐的学习方案，支持选中状态和选择操作
// ============================================================

import type { PlanOption } from '@/types';

interface PlanOptionCardProps {
  /** 方案数据 */
  option: PlanOption;
  /** 是否已选中 */
  selected: boolean;
  /** 选中回调 */
  onSelect: () => void;
}

/** 技术栈标签颜色映射，循环使用 */
const TECH_COLORS = [
  'bg-ctp-blue/20 text-ctp-blue',
  'bg-ctp-green/20 text-ctp-green',
  'bg-ctp-mauve/20 text-ctp-mauve',
  'bg-ctp-peach/20 text-ctp-peach',
  'bg-ctp-teal/20 text-ctp-teal',
  'bg-ctp-yellow/20 text-ctp-yellow',
  'bg-ctp-pink/20 text-ctp-pink',
  'bg-ctp-sapphire/20 text-ctp-sapphire',
];

function getTechColor(index: number): string {
  return TECH_COLORS[index % TECH_COLORS.length];
}

export default function PlanOptionCard({ option, selected, onSelect }: PlanOptionCardProps) {
  return (
    <div
      className={`mb-3 rounded-xl p-4 transition-all ${
        selected
          ? 'border-2 border-ctp-blue bg-ctp-surface0 shadow-md shadow-ctp-blue/10'
          : 'border border-ctp-surface1 bg-ctp-surface0/50 hover:border-ctp-surface2'
      }`}
    >
      {/* 标题 */}
      <h4 className="mb-1.5 text-sm font-semibold text-ctp-text">{option.title}</h4>

      {/* 推荐理由 */}
      <p className="mb-3 text-xs leading-relaxed text-ctp-subtext0">{option.reason}</p>

      {/* 技术栈标签 */}
      {option.techStack.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {option.techStack.map((tech, idx) => (
            <span
              key={tech}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${getTechColor(idx)}`}
            >
              {tech}
            </span>
          ))}
        </div>
      )}

      {/* 选择按钮 */}
      <button
        onClick={onSelect}
        disabled={selected}
        className={`w-full rounded-lg py-2 text-sm font-medium transition-colors ${
          selected
            ? 'bg-ctp-blue/20 text-ctp-blue cursor-default'
            : 'bg-ctp-surface1 text-ctp-text hover:bg-ctp-surface2'
        }`}
      >
        {selected ? '✓ 已选择此方案' : '选择此方案'}
      </button>
    </div>
  );
}
