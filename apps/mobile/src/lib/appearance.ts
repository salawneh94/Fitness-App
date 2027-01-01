import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_THEME, type ThemeName } from '@fittrack/shared';

/**
 * The look chosen in Profile → Appearance. Device-local, like a phone's own dark-mode setting:
 * someone may want a calmer look on one device than another, and it isn't account data.
 */
export const useAppearance = create<{ theme: ThemeName; setTheme: (t: ThemeName) => void }>()(
  persist((set) => ({ theme: DEFAULT_THEME, setTheme: (theme) => set({ theme }) }), {
    name: 'appearance',
    storage: createJSONStorage(() => AsyncStorage),
  })
);
