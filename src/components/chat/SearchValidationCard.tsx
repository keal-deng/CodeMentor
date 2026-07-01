// ============================================================
// 搜索校验卡片
// 当检测到用户想学的技术有更新版本时，展示新旧版本对比
// ============================================================

import { AlertTriangle } from 'lucide-react';

interface SearchValidationCardProps {
  /** 旧版技术名称 */
  oldTech: string;
  /** 推荐的新版技术名称 */
  newTech: string;
  /** 版本差异说明 */
  description: string;
  /** 切换至推荐方案的回调 */
  onSwitch: () => void;
  /** 坚持学旧版的回调 */
  onKeep: () => void;
}

export default function SearchValidationCard({
  oldTech,
  newTech,
  description,
  onSwitch,
  onKeep,
}: SearchValidationCardProps) {
  return (
    <div className="mb-4 rounded-xl border-2 border-ctp-yellow bg-ctp-surface0/50 p-4">
      {/* 标题栏 */}
      <div className="mb-3 flex items-center gap-2">
        <AlertTriangle size={18} className="text-ctp-yellow" />
        <span className="text-sm font-medium text-ctp-yellow">检测到技术版本更新</span>
      </div>

      {/* 新旧版本对比 */}
      <div className="mb-3 flex gap-3">
        {/* 旧版 */}
        <div className="flex-1 rounded-lg border border-ctp-red bg-ctp-crust/30 p-3">
          <div className="mb-1 text-xs font-medium text-ctp-red">旧版</div>
          <div className="text-sm text-ctp-text">{oldTech}</div>
        </div>
        {/* 推荐版 */}
        <div className="flex-1 rounded-lg border border-ctp-green bg-ctp-crust/30 p-3">
          <div className="mb-1 text-xs font-medium text-ctp-green">推荐</div>
          <div className="text-sm text-ctp-text">{newTech}</div>
        </div>
      </div>

      {/* 说明文字 */}
      <p className="mb-3 text-xs leading-relaxed text-ctp-subtext0">{description}</p>

      {/* 操作按钮 */}
      <div className="flex gap-2">
        <button
          onClick={onSwitch}
          className="flex-1 rounded-lg bg-ctp-green px-3 py-2 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-teal"
        >
          切换至推荐方案
        </button>
        <button
          onClick={onKeep}
          className="flex-1 rounded-lg bg-ctp-surface1 px-3 py-2 text-sm font-medium text-ctp-text transition-colors hover:bg-ctp-surface2"
        >
          坚持学旧版
        </button>
      </div>
    </div>
  );
}
