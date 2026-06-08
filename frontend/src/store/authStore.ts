import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  email: string;
  full_name: string;
}

interface AuthState {
  user: User | null;
  roles: string[];
  isAuthenticated: boolean;
  login: (user: User, roles: string[]) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      roles: [],
      isAuthenticated: false,
      login: (user, roles) => set({ user, roles, isAuthenticated: true }),
      logout: () => set({ user: null, roles: [], isAuthenticated: false }),
    }),
    {
      name: 'auth-storage', // Tên key trong localStorage
    }
  )
);
