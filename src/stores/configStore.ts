// ============================================================
// 配置状态管理
// ============================================================

import { create } from 'zustand';
import type { AppConfig } from '@/types';
import { tauriConfig } from '@/lib/tauri';

interface ConfigState {
  config: AppConfig | null;
  isLoading: boolean;

  fetchConfig: () => Promise<void>;
  saveConfig: (config: AppConfig) => Promise<void>;
}

export const useConfigStore = create<ConfigState>((set) => ({
  config: null,
  isLoading: false,

  fetchConfig: async () => {
    set({ isLoading: true });
    try {
      const config = await tauriConfig.getConfig();
      set({ config });
    } finally {
      set({ isLoading: false });
    }
  },

  saveConfig: async (config) => {
    await tauriConfig.saveConfig(config);
    set({ config });
  },
}));
