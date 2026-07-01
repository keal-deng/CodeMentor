import { useState } from "react";
import { PanelRightOpen, PanelRightClose } from "lucide-react";

/** Tab 类型定义 */
type TabKey = "output" | "knowledge";

/** 知识卡片数据（占位） */
const knowledgeCards = [
  {
    name: "变量声明",
    summary: "使用 let/const 声明变量，const 用于不可变绑定",
    tags: ["基础", "语法"],
  },
];

export default function RightPanel() {
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("output");

  return (
    <div className="flex h-full flex-shrink-0">
      {/* 折叠态：竖条 + 展开按钮 */}
      {!expanded && (
        <div className="flex w-8 flex-col items-center border-l border-ctp-surface0 bg-ctp-mantle py-3">
          <button
            onClick={() => setExpanded(true)}
            className="rounded-[6px] p-1 text-ctp-subtext0 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
            title="展开面板"
          >
            <PanelRightOpen size={16} />
          </button>
        </div>
      )}

      {/* 展开态 */}
      {expanded && (
        <div className="flex w-[260px] flex-col border-l border-ctp-surface0 bg-ctp-mantle">
          {/* 头部：Tab 切换 + 折叠按钮 */}
          <div className="flex items-center border-b border-ctp-surface0 px-1">
            {(["output", "knowledge"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={[
                  "px-3 py-2 text-xs transition-colors",
                  activeTab === tab
                    ? "border-b-2 border-ctp-blue text-ctp-blue"
                    : "text-ctp-subtext0 hover:text-ctp-text",
                ].join(" ")}
              >
                {tab === "output" ? "运行结果" : "知识卡片"}
              </button>
            ))}
            <button
              onClick={() => setExpanded(false)}
              className="ml-auto rounded-[6px] p-1 text-ctp-subtext0 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
              title="折叠面板"
            >
              <PanelRightClose size={16} />
            </button>
          </div>

          {/* Tab 内容区 */}
          <div className="flex-1 overflow-auto">
            {activeTab === "output" ? <OutputPanel /> : <KnowledgePanel />}
          </div>
        </div>
      )}
    </div>
  );
}

/** 运行结果面板：黑底 + 绿字 */
function OutputPanel() {
  // 占位示例输出
  const stdout = "// 代码运行结果将在此显示\n> console.log('Hello, World!')\nHello, World!";

  return (
    <pre className="whitespace-pre-wrap break-words bg-ctp-crust p-3 font-mono text-xs leading-relaxed text-ctp-green">
      {stdout}
    </pre>
  );
}

/** 知识卡片面板 */
function KnowledgePanel() {
  return (
    <div className="space-y-3 p-3">
      {knowledgeCards.map((card) => (
        <div
          key={card.name}
          className="rounded-[8px] border border-ctp-surface0 bg-ctp-base p-3"
        >
          <div className="mb-1 text-sm font-medium text-ctp-text">
            {card.name}
          </div>
          <div className="mb-2 text-xs leading-relaxed text-ctp-subtext1">
            {card.summary}
          </div>
          <div className="flex gap-1.5">
            {card.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-[6px] bg-ctp-surface0 px-1.5 py-0.5 text-[10px] text-ctp-overlay1"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
