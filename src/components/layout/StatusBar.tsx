/** 连接状态指示点 */
function StatusDot({ connected }: { connected: boolean }) {
  return (
    <span
      className={[
        "inline-block h-1.5 w-1.5 rounded-full",
        connected ? "bg-ctp-green" : "bg-ctp-red",
      ].join(" ")}
    />
  );
}

export default function StatusBar() {
  return (
    <div className="flex h-6 items-center justify-between border-t border-ctp-surface0 bg-ctp-mantle px-4 text-[11px] text-ctp-overlay0">
      {/* 左侧：学习进度 */}
      <div className="flex items-center gap-2">
        <span>学习进度</span>
        <span className="text-ctp-subtext1">3 / 12 章节</span>
      </div>

      {/* 中间：连接状态 */}
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <StatusDot connected={true} />
          AI API
        </span>
        <span className="flex items-center gap-1.5">
          <StatusDot connected={true} />
          Judge0
        </span>
      </div>

      {/* 右侧：API 用量 */}
      <div className="flex items-center gap-1.5">
        <span>API 用量</span>
        <span className="text-ctp-yellow">128 / 500</span>
      </div>
    </div>
  );
}
