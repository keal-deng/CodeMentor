import { useState, useEffect, useCallback } from 'react';
import { Save, Brain, Search, Code, Database } from 'lucide-react';
import { useConfigStore } from '@/stores/configStore';
import Button from '@/components/common/Button';
import { InputField, PasswordField } from '@/components/common/Input';
import type { AppConfig } from '@/types';

/** 配置表单数据 */
interface ConfigForm {
  aiApiKey: string;
  aiApiUrl: string;
  aiModel: string;
  tavilyApiKey: string;
  judge0ApiUrl: string;
  judge0ApiKey: string;
  dataPath: string;
}

const emptyConfig: ConfigForm = {
  aiApiKey: '',
  aiApiUrl: '',
  aiModel: '',
  tavilyApiKey: '',
  judge0ApiUrl: '',
  judge0ApiKey: '',
  dataPath: '',
};

export default function SettingsPage() {
  const { config, isLoading, fetchConfig, saveConfig } = useConfigStore();
  const [form, setForm] = useState<ConfigForm>(emptyConfig);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // 初始化加载配置
  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // 配置加载后回填表单
  useEffect(() => {
    if (config) {
      setForm({
        aiApiKey: config.aiApiKey ?? '',
        aiApiUrl: config.aiApiUrl ?? '',
        aiModel: config.aiModel ?? '',
        tavilyApiKey: config.tavilyApiKey ?? '',
        judge0ApiUrl: config.judge0ApiUrl ?? '',
        judge0ApiKey: config.judge0ApiKey ?? '',
        dataPath: config.dataPath ?? '',
      });
    }
  }, [config]);

  /** 更新表单字段 */
  const updateField = useCallback(<K extends keyof ConfigForm>(key: K, value: ConfigForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }, []);

  /** 保存配置 */
  const handleSave = useCallback(async () => {
    if (saving) return; // 防抖
    setSaving(true);
    try {
      const newConfig: AppConfig = { ...form };
      await saveConfig(newConfig);
      setSaved(true);
      // 2 秒后清除保存提示
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }, [saving, form, saveConfig]);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-ctp-subtext0">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-2xl">
        {/* 页头 */}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-bold text-ctp-text">设置</h1>
          <div className="flex items-center gap-3">
            {saved && (
              <span className="text-sm text-ctp-green">已保存</span>
            )}
            <Button onClick={handleSave} disabled={saving}>
              <Save size={16} />
              {saving ? '保存中...' : '保存设置'}
            </Button>
          </div>
        </div>

        <div className="space-y-8">
          {/* AI API 配置 */}
          <section className="rounded-xl bg-ctp-surface0 p-6">
            <div className="mb-4 flex items-center gap-2">
              <Brain size={18} className="text-ctp-mauve" />
              <h2 className="text-base font-semibold text-ctp-text">AI API 配置</h2>
            </div>
            <div className="space-y-4">
              <PasswordField
                id="aiApiKey"
                label="API Key"
                placeholder="输入你的 AI API Key"
                value={form.aiApiKey}
                onChange={(e) => updateField('aiApiKey', e.target.value)}
              />
              <InputField
                id="aiApiUrl"
                label="API 地址"
                placeholder="如：https://api.openai.com/v1"
                value={form.aiApiUrl}
                onChange={(e) => updateField('aiApiUrl', e.target.value)}
              />
              <InputField
                id="aiModel"
                label="模型名称"
                placeholder="如：gpt-4o、deepseek-chat 等"
                value={form.aiModel}
                onChange={(e) => updateField('aiModel', e.target.value)}
              />
            </div>
          </section>

          {/* 搜索 API 配置 */}
          <section className="rounded-xl bg-ctp-surface0 p-6">
            <div className="mb-4 flex items-center gap-2">
              <Search size={18} className="text-ctp-sapphire" />
              <h2 className="text-base font-semibold text-ctp-text">搜索 API 配置</h2>
            </div>
            <div className="space-y-4">
              <PasswordField
                id="tavilyApiKey"
                label="Tavily API Key"
                placeholder="输入 Tavily API Key"
                value={form.tavilyApiKey}
                onChange={(e) => updateField('tavilyApiKey', e.target.value)}
              />
            </div>
          </section>

          {/* Judge0 配置 */}
          <section className="rounded-xl bg-ctp-surface0 p-6">
            <div className="mb-4 flex items-center gap-2">
              <Code size={18} className="text-ctp-teal" />
              <h2 className="text-base font-semibold text-ctp-text">Judge0 代码执行配置</h2>
            </div>
            <div className="space-y-4">
              <InputField
                id="judge0ApiUrl"
                label="API URL"
                placeholder="如：https://judge0-ce.p.rapidapi.com"
                value={form.judge0ApiUrl}
                onChange={(e) => updateField('judge0ApiUrl', e.target.value)}
              />
              <PasswordField
                id="judge0ApiKey"
                label="API Key"
                placeholder="输入 Judge0 API Key"
                value={form.judge0ApiKey}
                onChange={(e) => updateField('judge0ApiKey', e.target.value)}
              />
            </div>
          </section>

          {/* 数据存储路径 */}
          <section className="rounded-xl bg-ctp-surface0 p-6">
            <div className="mb-4 flex items-center gap-2">
              <Database size={18} className="text-ctp-peach" />
              <h2 className="text-base font-semibold text-ctp-text">数据存储</h2>
            </div>
            <InputField
              id="dataPath"
              label="数据存储路径"
              value={form.dataPath}
              readOnly
              className="opacity-70"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
