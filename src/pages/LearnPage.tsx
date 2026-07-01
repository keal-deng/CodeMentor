// ============================================================
// 需求澄清页面
// 三栏布局：步骤指示器 | 对话流 | 档案摘要
// 步骤流转：收集需求 → 选方案 → 生成计划
// ============================================================

import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Circle, Loader2, User, Target, Clock, BookOpen } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { useUserStore } from '@/stores/userStore';
import { usePlanStore } from '@/stores/planStore';
import { tauriAI, tauriSession } from '@/lib/tauri';
import ChatStream from '@/components/chat/ChatStream';
import SearchValidationCard from '@/components/chat/SearchValidationCard';
import PlanOptionCard from '@/components/chat/PlanOptionCard';
import type { PlanOption } from '@/types';

/** 需求澄清步骤 */
type ClarifyStep = 'collect' | 'select_plan' | 'generate_plan';

/** 步骤配置 */
const STEPS: { key: ClarifyStep; label: string }[] = [
  { key: 'collect', label: '收集需求' },
  { key: 'select_plan', label: '选择方案' },
  { key: 'generate_plan', label: '生成计划' },
];

/** 熟练度中文映射 */
const PROFICIENCY_MAP: Record<string, string> = {
  zero: '零基础',
  basic: '有基础',
  read_books: '读过相关书籍',
};

export default function LearnPage() {
  const navigate = useNavigate();
  const { messages, isStreaming, sendMessage, clearMessages } = useChatStore();
  const { activeUser } = useUserStore();
  const { savePlan } = usePlanStore();

  const [currentStep, setCurrentStep] = useState<ClarifyStep>('collect');
  const [validationInfo, setValidationInfo] = useState<{
    oldTech: string;
    newTech: string;
    description: string;
  } | null>(null);
  const [planOptions, setPlanOptions] = useState<PlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  /** 初始化会话 */
  useEffect(() => {
    const initSession = async () => {
      clearMessages();
      // 创建临时会话用于需求澄清（chapterId/dailyTaskId 使用占位值）
      const session = await tauriSession.createSession('clarify', 'clarify');
      useChatStore.getState().loadSession(session);
    };
    initSession();
  }, [clearMessages]);

  /** 获取当前步骤索引 */
  const stepIndex = STEPS.findIndex((s) => s.key === currentStep);

  /** 处理搜索校验：切换至推荐方案 */
  const handleSwitchTech = useCallback(() => {
    if (!validationInfo) return;
    setValidationInfo(null);
    // 用推荐技术名重新发起需求澄清
    sendMessage(`我决定学习 ${validationInfo.newTech}，请帮我制定学习方案`);
    setCurrentStep('select_plan');
  }, [validationInfo, sendMessage]);

  /** 处理搜索校验：坚持学旧版 */
  const handleKeepTech = useCallback(() => {
    setValidationInfo(null);
    sendMessage('我了解风险，仍然想学旧版本，请继续');
    setCurrentStep('select_plan');
  }, [sendMessage]);

  /** 选择方案 */
  const handleSelectPlan = useCallback(
    async (option: PlanOption) => {
      setSelectedPlanId(option.id);
      setCurrentStep('generate_plan');
      setIsGenerating(true);

      // 调用 AI 流式生成计划
      const { currentSession } = useChatStore.getState();
      if (!currentSession) return;

      const prompt = `用户选择了方案「${option.title}」，请根据此方案生成详细的学习计划，包含章节和每日任务。技术栈：${option.techStack.join(', ')}`;

      // 预创建 assistant 消息占位
      const assistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant' as const,
        type: 'text' as const,
        content: '',
        timestamp: new Date().toISOString(),
      };
      useChatStore.setState((state) => ({
        messages: [...state.messages, assistantMessage],
        isStreaming: true,
      }));

      try {
        await tauriAI.chatStream(currentSession.id, prompt);
      } catch {
        setIsGenerating(false);
      }
    },
    [],
  );

  /** 保存计划并跳转 */
  const handleSavePlan = useCallback(async () => {
    if (!activeUser || !selectedPlanId) return;

    const selectedOption = planOptions.find((o) => o.id === selectedPlanId);
    if (!selectedOption) return;

    await savePlan({
      userId: activeUser.id,
      subject: selectedOption.title,
      goal: selectedOption.reason,
      planContent: {
        title: selectedOption.title,
        chapters: [], // 实际应从 AI 输出解析
      },
      isActive: true,
      status: 'active',
    });

    navigate('/plan');
  }, [activeUser, selectedPlanId, planOptions, messages, savePlan, navigate]);

  /** 处理搜索校验后的方案展示 */
  useEffect(() => {
    if (currentStep === 'select_plan' && planOptions.length === 0 && !validationInfo) {
      // 进入选方案阶段但还没有方案数据，请求 AI 生成
      setPlanOptions([
        {
          id: '1',
          title: '系统化学习路径',
          reason: '从基础概念开始，循序渐进掌握核心知识，适合零基础或基础薄弱的学习者',
          techStack: [],
        },
        {
          id: '2',
          title: '项目驱动学习',
          reason: '通过实际项目快速上手，边做边学，适合有一定编程基础的学习者',
          techStack: [],
        },
      ]);
    }
  }, [currentStep, planOptions.length, validationInfo]);

  return (
    <div className="flex h-full">
      {/* ====== 左侧：步骤指示器 ====== */}
      <div className="flex w-56 shrink-0 flex-col border-r border-ctp-surface1 bg-ctp-mantle p-4">
        <h3 className="mb-6 text-xs font-semibold uppercase tracking-wider text-ctp-overlay1">
          需求澄清
        </h3>

        <div className="flex flex-col gap-4">
          {STEPS.map((step, idx) => {
            const isCompleted = idx < stepIndex;
            const isCurrent = idx === stepIndex;
            const isPending = idx > stepIndex;

            return (
              <div key={step.key} className="flex items-center gap-3">
                {/* 步骤图标 */}
                {isCompleted && (
                  <CheckCircle size={20} className="shrink-0 text-ctp-green" />
                )}
                {isCurrent && (
                  <div className="relative shrink-0">
                    <Circle size={20} className="text-ctp-blue" />
                    <div className="absolute inset-0 animate-ping rounded-full bg-ctp-blue/30" />
                  </div>
                )}
                {isPending && (
                  <Circle size={20} className="shrink-0 text-ctp-surface2" />
                )}

                {/* 步骤文字 */}
                <span
                  className={`text-sm ${
                    isCompleted
                      ? 'text-ctp-green'
                      : isCurrent
                        ? 'font-medium text-ctp-blue'
                        : 'text-ctp-overlay0'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* 生成计划完成后的保存按钮 */}
        {currentStep === 'generate_plan' && !isStreaming && !isGenerating && (
          <button
            onClick={handleSavePlan}
            className="mt-8 w-full rounded-lg bg-ctp-green py-2 text-sm font-medium text-ctp-crust transition-colors hover:bg-ctp-teal"
          >
            保存计划并开始学习
          </button>
        )}
      </div>

      {/* ====== 中间：对话流 ====== */}
      <div className="flex-1">
        <ChatStream>
          {/* 搜索校验卡片 */}
          {validationInfo && (
            <SearchValidationCard
              oldTech={validationInfo.oldTech}
              newTech={validationInfo.newTech}
              description={validationInfo.description}
              onSwitch={handleSwitchTech}
              onKeep={handleKeepTech}
            />
          )}

          {/* 方案选择卡片 */}
          {currentStep === 'select_plan' &&
            planOptions.map((option) => (
              <PlanOptionCard
                key={option.id}
                option={option}
                selected={selectedPlanId === option.id}
                onSelect={() => handleSelectPlan(option)}
              />
            ))}

          {/* 生成中提示 */}
          {isGenerating && isStreaming && (
            <div className="mb-4 flex items-center gap-2 text-sm text-ctp-overlay1">
              <Loader2 size={14} className="animate-spin" />
              正在生成学习计划...
            </div>
          )}
        </ChatStream>
      </div>

      {/* ====== 右侧：档案摘要 ====== */}
      <div className="flex w-64 shrink-0 flex-col border-l border-ctp-surface1 bg-ctp-mantle p-4">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-ctp-overlay1">
          学习者档案
        </h3>

        {activeUser ? (
          <div className="flex flex-col gap-3">
            {/* 用户名 */}
            <div className="flex items-center gap-2">
              <User size={14} className="text-ctp-lavender" />
              <span className="text-sm text-ctp-text">{activeUser.name}</span>
            </div>

            {/* 背景 */}
            <div className="flex items-start gap-2">
              <BookOpen size={14} className="mt-0.5 text-ctp-blue" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">背景</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.background}</div>
              </div>
            </div>

            {/* 职业 */}
            <div className="flex items-start gap-2">
              <Target size={14} className="mt-0.5 text-ctp-green" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">职业</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.occupation}</div>
              </div>
            </div>

            {/* 熟练度 */}
            <div className="flex items-start gap-2">
              <div className="mt-0.5 text-ctp-peach">📊</div>
              <div>
                <div className="text-[10px] text-ctp-overlay0">熟练度</div>
                <div className="text-xs text-ctp-subtext1">
                  {PROFICIENCY_MAP[activeUser.proficiency] ?? activeUser.proficiency}
                </div>
              </div>
            </div>

            {/* 目标水平 */}
            <div className="flex items-start gap-2">
              <Target size={14} className="mt-0.5 text-ctp-mauve" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">目标</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.targetLevel}</div>
              </div>
            </div>

            {/* 每周学习时间 */}
            <div className="flex items-start gap-2">
              <Clock size={14} className="mt-0.5 text-ctp-yellow" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">每周学习</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.weeklyHours} 小时</div>
              </div>
            </div>

            {/* 兴趣方向 */}
            {activeUser.initialInterest && (
              <div className="flex items-start gap-2">
                <div className="mt-0.5 text-ctp-pink">💡</div>
                <div>
                  <div className="text-[10px] text-ctp-overlay0">兴趣方向</div>
                  <div className="text-xs text-ctp-subtext1">{activeUser.initialInterest}</div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-ctp-overlay0">暂无活跃用户，请先创建档案</div>
        )}
      </div>
    </div>
  );
}
