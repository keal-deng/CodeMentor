import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useUserStore } from '@/stores/userStore';
import Button from '@/components/common/Button';
import { InputField, TextAreaField, SelectField } from '@/components/common/Input';
import type { User } from '@/types';

/** 基础程度选项 */
const proficiencyOptions = [
  { value: 'zero', label: '零基础' },
  { value: 'basic', label: '有一些基础' },
  { value: 'read_books', label: '读过相关书籍' },
];

/** 表单数据类型 */
interface FormData {
  name: string;
  background: string;
  occupation: string;
  proficiency: User['proficiency'];
  targetLevel: string;
  weeklyHours: number;
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { activeUser, fetchActiveUser, createUser, isLoading } = useUserStore();

  const [form, setForm] = useState<FormData>({
    name: '',
    background: '',
    occupation: '',
    proficiency: 'zero',
    targetLevel: '',
    weeklyHours: 10,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  // 检测已有活跃用户则直接跳转首页
  useEffect(() => {
    fetchActiveUser();
  }, [fetchActiveUser]);

  useEffect(() => {
    if (activeUser) {
      navigate('/', { replace: true });
    }
  }, [activeUser, navigate]);

  /** 更新表单字段 */
  const updateField = useCallback(<K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    // 清除对应错误
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  /** 表单校验 */
  const validate = useCallback((): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};
    if (!form.name.trim()) newErrors.name = '用户名不能为空';
    if (form.weeklyHours < 1) newErrors.weeklyHours = '每周至少学习 1 小时';
    if (form.weeklyHours > 168) newErrors.weeklyHours = '每周最多 168 小时';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [form]);

  /** 提交表单：创建用户并跳转 */
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return; // 防抖
    if (!validate()) return;

    setSubmitting(true);
    try {
      await createUser({
        name: form.name.trim(),
        background: form.background.trim(),
        occupation: form.occupation.trim(),
        initialInterest: '',
        proficiency: form.proficiency,
        targetLevel: form.targetLevel.trim(),
        weeklyHours: form.weeklyHours,
      });
      navigate('/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  }, [submitting, form, validate, createUser, navigate]);

  // 加载中或已有活跃用户时显示加载状态
  if (isLoading && !activeUser) {
    return (
      <div className="flex h-screen items-center justify-center bg-ctp-base">
        <div className="text-ctp-subtext0">加载中...</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen items-center justify-center bg-ctp-base p-4">
      <div className="w-full max-w-lg rounded-2xl bg-ctp-surface0 p-8 shadow-2xl">
        {/* 标题区 */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ctp-blue/20 text-ctp-blue">
            <GraduationCap size={28} />
          </div>
          <h1 className="text-2xl font-bold text-ctp-text">欢迎使用 AI 导师</h1>
          <p className="text-sm text-ctp-subtext0">创建你的学习档案，开始个性化学习之旅</p>
        </div>

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <InputField
            id="name"
            label="用户名 *"
            placeholder="输入你的昵称"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            error={errors.name}
          />

          <InputField
            id="background"
            label="专业背景"
            placeholder="如：计算机科学、金融、设计等"
            value={form.background}
            onChange={(e) => updateField('background', e.target.value)}
          />

          <InputField
            id="occupation"
            label="当前职业"
            placeholder="如：前端工程师、产品经理、学生等"
            value={form.occupation}
            onChange={(e) => updateField('occupation', e.target.value)}
          />

          <SelectField
            id="proficiency"
            label="基础程度"
            options={proficiencyOptions}
            value={form.proficiency}
            onChange={(e) => updateField('proficiency', e.target.value as User['proficiency'])}
          />

          <TextAreaField
            id="targetLevel"
            label="学习目标"
            placeholder="描述你希望达到的学习目标，如：掌握 Python 基础并能编写简单脚本"
            value={form.targetLevel}
            onChange={(e) => updateField('targetLevel', e.target.value)}
          />

          <InputField
            id="weeklyHours"
            label="每周学习时间（小时）"
            type="number"
            min={1}
            max={168}
            value={form.weeklyHours}
            onChange={(e) => updateField('weeklyHours', Number(e.target.value))}
            error={errors.weeklyHours}
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? '创建中...' : '开始学习'}
          </Button>
        </form>
      </div>
    </div>
  );
}
