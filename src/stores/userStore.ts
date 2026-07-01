// ============================================================
// 用户状态管理
// ============================================================

import { create } from 'zustand';
import type { User } from '@/types';
import { tauriUser } from '@/lib/tauri';

interface UserState {
  users: User[];
  activeUser: User | null;
  isLoading: boolean;

  fetchUsers: () => Promise<void>;
  fetchActiveUser: () => Promise<void>;
  createUser: (user: Omit<User, 'id' | 'isActive' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateUser: (user: User) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  switchUser: (userId: string) => Promise<void>;
}

export const useUserStore = create<UserState>((set, get) => ({
  users: [],
  activeUser: null,
  isLoading: false,

  fetchUsers: async () => {
    set({ isLoading: true });
    try {
      const users = await tauriUser.getUsers();
      set({ users });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchActiveUser: async () => {
    set({ isLoading: true });
    try {
      const activeUser = await tauriUser.getActiveUser();
      set({ activeUser });
    } finally {
      set({ isLoading: false });
    }
  },

  createUser: async (userData) => {
    const newUser = await tauriUser.createUser(userData);
    set((state) => ({ users: [...state.users, newUser] }));
  },

  updateUser: async (user) => {
    await tauriUser.updateUser(user);
    set((state) => ({
      users: state.users.map((u) => (u.id === user.id ? user : u)),
      // 若更新的是当前活跃用户，同步更新 activeUser
      activeUser: state.activeUser?.id === user.id ? user : state.activeUser,
    }));
  },

  deleteUser: async (userId) => {
    await tauriUser.deleteUser(userId);
    set((state) => ({
      users: state.users.filter((u) => u.id !== userId),
      activeUser: state.activeUser?.id === userId ? null : state.activeUser,
    }));
  },

  switchUser: async (userId) => {
    await tauriUser.switchActiveUser(userId);
    // 切换后重新获取活跃用户和用户列表
    await get().fetchActiveUser();
  },
}));
