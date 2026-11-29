import { Moon, Monitor, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/useTheme';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-1 rounded-full border border-border/70 bg-card/70 p-1">
      <Button aria-label="Use light theme" className="h-8 w-8 rounded-full px-0" onClick={() => void setTheme('light')} variant={theme === 'light' ? 'primary' : 'ghost'}>
        <Sun className="h-4 w-4" />
      </Button>
      <Button aria-label="Use system theme" className="h-8 w-8 rounded-full px-0" onClick={() => void setTheme('system')} variant={theme === 'system' ? 'primary' : 'ghost'}>
        <Monitor className="h-4 w-4" />
      </Button>
      <Button aria-label="Use dark theme" className="h-8 w-8 rounded-full px-0" onClick={() => void setTheme('dark')} variant={theme === 'dark' ? 'primary' : 'ghost'}>
        <Moon className="h-4 w-4" />
      </Button>
    </div>
  );
}