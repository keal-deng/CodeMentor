import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Trash2, ArrowRightLeft, Pencil, X } from 'lucide-react';
import { useUserStore } from '@/stores/userStore';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { InputField, SelectField, TextAreaField } from '@/components/common/Input';
import type { User } from '@/types';

/** 基础程度选项 */
const proficiencyOptions = [
  { value: 'zero', label: '零基础' },
  { value: 'basic', label: '有一些基础' },
  { value: 'read_books', label: '读过相关书籍' },
];

/** 基础程度显示映射 */
const proficiencyLabel: Record<User['proficiency'], string> = {
  zero: '零基础',
  basic: '有一些基础',
  read_books: '读过相关书籍',
};

/** 新建/编辑用户表单数据 */
interface UserFormData {
  name: string;
  background: string;
  occupation: string;
  proficiency: User['proficiency'];
  targetLevel: string;
  weeklyHours: number;
}

const emptyForm: UserFormData = {
  name: '',
  background: '',
  occupation: '',
  proficiency: 'zero',
  targetLevel: '',
  weeklyHours: 10,
};

export default function ProfilePage() {
  const { users, activeUser, isLoading, fetchUsers, fetchActiveUser, createUser, updateUser, deleteUser, switchUser } =
    useUserStore();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [form, setForm] = useState<UserFormData>(emptyForm);
  const [errors, setErrors] = useState<Partial<Record<keyof UserFormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  // 初始化加载数据
  useEffect(() => {
    fetchUsers();
    fetchActiveUser();
  }, [fetchUsers, fetchActiveUser]);

  /** 更新表单字段 */
  const updateField = useCallback(<K extends keyof UserFormData>(key: K, value: UserFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  /** 表单校验 */
  const validate = useCallback((): boolean => {
    const newErrors: Partial<Record<keyof UserFormData, string>> = {};
    if (!form.name.trim()) newErrors.name = '用户名不能为空';
    if (form.weeklyHours < 1) newErrors.weeklyHours = '每周至少学习 1 小时';
    if (form.weeklyHours > 168) newErrors.weeklyHours = '每周最多 168 小时';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [form]);

  /** 打开新建用户模态框 */
  const openCreate = useCallback(() => {
    setForm(emptyForm);
    setErrors({});
    setEditingUserId(null);
    setShowCreateModal(true);
  }, []);

  /** 进入编辑模式 */
  const openEdit = useCallback((user: User) => {
    setForm({
      name: user.name,
      background: user.background,
      occupation: user.occupation,
      proficiency: user.proficiency,
      targetLevel: user.targetLevel,
      weeklyHours: user.weeklyHours,
    });
    setErrors({});
    setEditingUserId(user.id);
  }, []);

  /** 取消编辑 */
  const cancelEdit = useCallback(() => {
    setEditingUserId(null);
    setForm(emptyForm);
    setErrors({});
  }, []);

  /** 提交表单（新建或更新） */
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (editingUserId) {
        const existing = users.find((u) => u.id === editingUserId);
        if (!existing) return;
        await updateUser({
          ...existing,
          name: form.name.trim(),
          background: form.background.trim(),
          occupation: form.occupation.trim(),
          proficiency: form.proficiency,
          targetLevel: form.targetLevel.trim(),
          weeklyHours: form.weeklyHours,
        });
        setEditingUserId(null);
      } else {
        await createUser({
          name: form.name.trim(),
          background: form.background.trim(),
          occupation: form.occupation.trim(),
          initialInterest: '',
          proficiency: form.proficiency,
          targetLevel: form.targetLevel.trim(),
          weeklyHours: form.weeklyHours,
        });
        setShowCreateModal(false);
      }
      setForm(emptyForm);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, validate, editingUserId, form, users, createUser, updateUser]);

  /** 删除用户 */
  const handleDelete = useCallback(async (userId: string) => {
    await deleteUser(userId);
  }, [deleteUser]);

  /** 切换活跃用户 */
  const handleSwitch = useCallback(async (userId: string) => {
    await switchUser(userId);
  }, [switchUser]);

  /** 渲染表单内容（新建模态框和编辑模式共用） */
  const renderForm = () => (
    <form onSubmit={handleSubmit} className="space-y-4">
      <InputField
        id="form-name"
        label="用户名 *"
        placeholder="输入昵称"
        value={form.name}
        onChange={(e) => updateField('name', e.target.value)}
        error={errors.name}
      />
      <InputField
        id="form-background"
        label="专业背景"
        placeholder="如：计算机科学、金融、设计等"
        value={form.background}
        onChange={(e) => updateField('background', e.target.value)}
      />
      <InputField
        id="form-occupation"
        label="当前职业"
        placeholder="如：前端工程师、学生等"
        value={form.occupation}
        onChange={(e) => updateField('occupation', e.target.value)}
      />
      <SelectField
        id="form-proficiency"
        label="基础程度"
        options={proficiencyOptions}
        value={form.proficiency}
        onChange={(e) => updateField('proficiency', e.target.value as User['proficiency'])}
      />
      <TextAreaField
        id="form-targetLevel"
        label="学习目标"
        placeholder="描述你的学习目标"
        value={form.targetLevel}
        onChange={(e) => updateField('targetLevel', e.target.value)}
      />
      <InputField
        id="form-weeklyHours"
        label="每周学习时间（小时）"
        type="number"
        min={1}
        max={168}
        value={form.weeklyHours}
        onChange={(e) => updateField('weeklyHours', Number(e.target.value))}
        error={errors.weeklyHours}
      />
      <div className="flex justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={editingUserId ? cancelEdit : () => setShowCreateModal(false)}
        >
          取消
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? '保存中...' : editingUserId ? '更新' : '创建'}
        </Button>
      </div>
    </form>
  );

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-ctp-subtext0">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-6">
      {/* 页头 */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-ctp-text">用户档案</h1>
        <Button size="sm" onClick={openCreate}>
          <UserPlus size={16} />
          新建用户
        </Button>
      </div>

      {/* 用户卡片列表 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((user) => {
          const isActive = activeUser?.id === user.id;
          const isEditing = editingUserId === user.id;

          return (
            <div
              key={user.id}
              className={`rounded-xl border-2 bg-ctp-surface0 p-5 transition-colors ${
                isActive ? 'border-ctp-blue' : 'border-transparent'
              }`}
            >
              {isEditing ? (
                /* 编辑模式 */
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-medium text-ctp-blue">编辑档案</span>
                    <button
                      onClick={cancelEdit}
                      className="rounded p-1 text-ctp-overlay0 hover:text-ctp-text"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {renderForm()}
                </>
              ) : (
                /* 展示模式 */
                <>
                  <div className="mb-4 flex items-start gap-3">
                    {/* 头像占位 */}
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-ctp-surface1 text-lg font-medium text-ctp-text">
                      {user.name.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-base font-semibold text-ctp-text">
                          {user.name}
                        </span>
                        {isActive && (
                          <span className="rounded-full bg-ctp-blue/20 px-2 py-0.5 text-[10px] font-medium text-ctp-blue">
                            当前
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {user.background && (
                          <span className="rounded-md bg-ctp-surface1 px-1.5 py-0.5 text-[11px] text-ctp-subtext0">
                            {user.background}
                          </span>
                        )}
                        {user.occupation && (
                          <span className="rounded-md bg-ctp-surface1 px-1.5 py-0.5 text-[11px] text-ctp-subtext0">
                            {user.occupation}
                          </span>
                        )}
                        <span className="rounded-md bg-ctp-surface1 px-1.5 py-0.5 text-[11px] text-ctp-subtext0">
                          {proficiencyLabel[user.proficiency]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex items-center gap-2 border-t border-ctp-surface1 pt-3">
                    {!isActive && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSwitch(user.id)}
                      >
                        <ArrowRightLeft size={14} />
                        切换
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(user)}
                    >
                      <Pencil size={14} />
                      编辑
                    </Button>
                    {!isActive && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDelete(user.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* 空状态 */}
      {users.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-ctp-overlay0">
          <UserPlus size={40} />
          <p>还没有用户档案，点击上方按钮创建</p>
        </div>
      )}

      {/* 新建用户模态框 */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="创建新用户"
      >
        {renderForm()}
      </Modal>
    </div>
  );
}
