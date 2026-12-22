'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle light or dark mode"
      className="w-9 h-9 rounded-full flex items-center justify-center bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] transition-colors"
    >
      {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
    </button>
  );
}
