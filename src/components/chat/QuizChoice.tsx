// ============================================================
// 选择题组件
// 展示单选题，支持选项选中、正确/错误反馈、AI 评语展示
// Catppuccin Mocha 主题
// ============================================================

interface QuizChoiceProps {
  /** 题目文本 */
  question: string;
  /** 选项列表 */
  options: string[];
  /** 当前选中的答案 */
  selectedAnswer?: string;
  /** 选中回调 */
  onAnswer: (answer: string) => void;
  /** 是否正确（提交后生效） */
  isCorrect?: boolean;
  /** AI 评语（提交后显示） */
  feedback?: string;
}

export default function QuizChoice({
  question,
  options,
  selectedAnswer,
  onAnswer,
  isCorrect,
  feedback,
}: QuizChoiceProps) {
  const isSubmitted = isCorrect !== undefined;

  return (
    <div className="mb-4 rounded-xl border border-ctp-surface1 bg-ctp-surface0/50 p-4">
      {/* 题目 */}
      <h4 className="mb-3 text-sm font-semibold text-ctp-text">{question}</h4>

      {/* 选项列表 */}
      <div className="space-y-2">
        {options.map((option) => {
          const isSelected = selectedAnswer === option;

          let borderStyle = 'border border-ctp-surface1 bg-ctp-surface0 hover:border-ctp-surface2';
          if (isSelected && isSubmitted) {
            borderStyle = isCorrect
              ? 'border-2 border-ctp-green bg-ctp-green/10'
              : 'border-2 border-ctp-red bg-ctp-red/10';
          } else if (isSelected) {
            borderStyle = 'border-2 border-ctp-blue bg-ctp-blue/10';
          }

          return (
            <button
              key={option}
              onClick={() => onAnswer(option)}
              disabled={isSubmitted}
              className={`w-full rounded-lg p-3 text-left text-sm transition-all ${borderStyle}`}
            >
              <div className="flex items-center gap-3">
                {/* 单选圆圈指示器 */}
                <div
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected ? 'border-ctp-blue bg-ctp-blue' : 'border-ctp-overlay0'
                  }`}
                >
                  {isSelected && <div className="h-2 w-2 rounded-full bg-ctp-base" />}
                </div>
                <span className="text-ctp-text">{option}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 反馈区 */}
      {feedback && (
        <div
          className={`mt-3 rounded-lg p-3 text-sm ${
            isCorrect ? 'bg-ctp-green/10 text-ctp-green' : 'bg-ctp-red/10 text-ctp-red'
          }`}
        >
          {feedback}
        </div>
      )}
    </div>
  );
}
