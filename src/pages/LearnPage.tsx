// ============================================================
// 学习页面
// 支持两种模式：
// 1. 需求澄清模式：三栏布局，步骤指示器 | 对话流 | 档案摘要
// 2. 课堂模式：顶部任务栏 + 进度条 + 对话流
// ============================================================

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle,
  Circle,
  Loader2,
  User,
  Target,
  Clock,
  BookOpen,
  ArrowLeft,
  BarChart3,
} from 'lucide-react';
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
  const { messages, isStreaming, sendMessage, clearMessages, loadSession } = useChatStore();
  const { activeUser } = useUserStore();
  const { currentChapter, dailyTasks, savePlan, fetchPlans, activePlan } = usePlanStore();

  // 判断是否为课堂模式（有计划中的当前章节）
  const isClassroom = !!currentChapter && currentChapter.id !== 'clarify';

  // 需求澄清状态
  const [currentStep, setCurrentStep] = useState<ClarifyStep>('collect');
  const [validationInfo, setValidationInfo] = useState<{
    oldTech: string;
    newTech: string;
    description: string;
  } | null>(null);
  const [planOptions, setPlanOptions] = useState<PlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [sessionInitialized, setSessionInitialized] = useState(false);

  /** 初始化会话——根据模式决定创建何种会话 */
  useEffect(() => {
    const initSession = async () => {
      if (sessionInitialized) return;

      clearMessages();
      const chapterId = currentChapter?.id || 'clarify';
      const dailyTaskId = currentChapter?.dailyTasks[0]?.id || 'clarify';
      const session = await tauriSession.createSession({ chapter_id: chapterId, daily_task_id: dailyTaskId });
      loadSession(session);
      setSessionInitialized(true);
    };
    initSession();
  }, [currentChapter, clearMessages, loadSession, sessionInitialized]);

  // 课堂模式：加载计划数据以获取最新进度
  useEffect(() => {
    if (isClassroom && activeUser && activePlan) {
      // 从 planStore 重新获取章节数据，以确保进度是最新的
      fetchPlans(activeUser.id);
    }
  }, [isClassroom, activeUser, activePlan, fetchPlans]);

  /** 计算当前章节完成百分比 */
  const chapterProgress = useMemo(() => {
    if (!currentChapter || !currentChapter.dailyTasks.length) return 0;
    const completed = currentChapter.dailyTasks.filter((t) => t.status === 'completed').length;
    return Math.round((completed / currentChapter.dailyTasks.length) * 100);
  }, [currentChapter]);

  /** 获取当前任务名（第一个未完成的任务） */
  const currentTaskName = useMemo(() => {
    if (!dailyTasks.length) return null;
    const current =
      dailyTasks.find((t) => t.status === 'in_progress') ??
      dailyTasks.find((t) => t.status === 'not_started');
    return current?.title ?? null;
  }, [dailyTasks]);

  /** 获取当前步骤索引 */
  const stepIndex = STEPS.findIndex((s) => s.key === currentStep);

  /** 处理搜索校验：切换至推荐方案 */
  const handleSwitchTech = useCallback(() => {
    if (!validationInfo) return;
    setValidationInfo(null);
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

      const { currentSession } = useChatStore.getState();
      if (!currentSession) return;

      const prompt = `用户选择了方案「${option.title}」，请根据此方案生成详细的学习计划，包含章节和每日任务。技术栈：${option.techStack.join(', ')}`;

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
        chapters: [],
      },
      isActive: true,
      status: 'active',
    });

    navigate('/plan');
  }, [activeUser, selectedPlanId, planOptions, messages, savePlan, navigate]);

  /** 处理搜索校验后的方案展示 */
  useEffect(() => {
    if (currentStep === 'select_plan' && planOptions.length === 0 && !validationInfo) {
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

  // ========================================================================
  // 课堂模式渲染
  // ========================================================================
  if (isClassroom) {
    // 有活跃章节但还没有初始化会话，显示加载
    if (!sessionInitialized) {
      return (
        <div className="flex h-full items-center justify-center bg-ctp-base">
          <div className="text-center">
            <Loader2 size={24} className="mx-auto mb-3 animate-spin text-ctp-blue" />
            <p className="text-sm text-ctp-subtext0">正在准备学习环境...</p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col bg-ctp-base">
        {/* ====== 顶部任务栏 ====== */}
        <div className="border-b border-ctp-surface1 bg-ctp-mantle px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* 返回计划页 */}
              <button
                onClick={() => navigate('/plan')}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ctp-overlay1 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
              >
                <ArrowLeft size={18} />
              </button>

              {/* 章节信息 */}
              <div>
                <h2 className="text-sm font-semibold text-ctp-text">
                  {currentChapter?.title || '课堂学习'}
                </h2>
                {currentTaskName && (
                  <p className="text-xs text-ctp-subtext0">
                    当前任务：{currentTaskName}
                  </p>
                )}
              </div>
            </div>

            {/* 进度信息 */}
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 sm:flex">
                <BarChart3 size={14} className="text-ctp-blue" />
                <span className="text-xs text-ctp-subtext0">章节进度</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-32 overflow-hidden rounded-full bg-ctp-surface0">
                  <div
                    className="h-full rounded-full bg-ctp-blue transition-all duration-500"
                    style={{ width: `${chapterProgress}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-ctp-subtext1">
                  {chapterProgress}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ====== 对话流 ====== */}
        <div className="flex-1 overflow-hidden">
          <ChatStream />
        </div>
      </div>
    );
  }

  // ========================================================================
  // 需求澄清模式渲染（原有实现）
  // ========================================================================
  return (
    <div className="flex h-full">
      {/* ====== 左侧：步骤指示器 ====== */}
      <div className="flex w-56 shrink-0 flex-col border-r border-ctp-surface1 bg-ctp-mantle p-4">
        <h3 className="mb-6 text-xs font-semibold uppercase tracking-wider text-ctp-overlay1">
          需求澄清
        </h3>

        <div className="flex flex-col gap-4">
          {STEPS.map((step, idx) => {
            const isCompletedStep = idx < stepIndex;
            const isCurrentStep = idx === stepIndex;
            const isPendingStep = idx > stepIndex;

            return (
              <div key={step.key} className="flex items-center gap-3">
                {isCompletedStep && (
                  <CheckCircle size={20} className="shrink-0 text-ctp-green" />
                )}
                {isCurrentStep && (
                  <div className="relative shrink-0">
                    <Circle size={20} className="text-ctp-blue" />
                    <div className="absolute inset-0 animate-ping rounded-full bg-ctp-blue/30" />
                  </div>
                )}
                {isPendingStep && (
                  <Circle size={20} className="shrink-0 text-ctp-surface2" />
                )}
                <span
                  className={`text-sm ${
                    isCompletedStep
                      ? 'text-ctp-green'
                      : isCurrentStep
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
          {validationInfo && (
            <SearchValidationCard
              oldTech={validationInfo.oldTech}
              newTech={validationInfo.newTech}
              description={validationInfo.description}
              onSwitch={handleSwitchTech}
              onKeep={handleKeepTech}
            />
          )}

          {currentStep === 'select_plan' &&
            planOptions.map((option) => (
              <PlanOptionCard
                key={option.id}
                option={option}
                selected={selectedPlanId === option.id}
                onSelect={() => handleSelectPlan(option)}
              />
            ))}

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
            <div className="flex items-center gap-2">
              <User size={14} className="text-ctp-lavender" />
              <span className="text-sm text-ctp-text">{activeUser.name}</span>
            </div>

            <div className="flex items-start gap-2">
              <BookOpen size={14} className="mt-0.5 text-ctp-blue" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">背景</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.background}</div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Target size={14} className="mt-0.5 text-ctp-green" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">职业</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.occupation}</div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="mt-0.5 text-ctp-peach">📊</div>
              <div>
                <div className="text-[10px] text-ctp-overlay0">熟练度</div>
                <div className="text-xs text-ctp-subtext1">
                  {PROFICIENCY_MAP[activeUser.proficiency] ?? activeUser.proficiency}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Target size={14} className="mt-0.5 text-ctp-mauve" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">目标</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.targetLevel}</div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock size={14} className="mt-0.5 text-ctp-yellow" />
              <div>
                <div className="text-[10px] text-ctp-overlay0">每周学习</div>
                <div className="text-xs text-ctp-subtext1">{activeUser.weeklyHours} 小时</div>
              </div>
            </div>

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
