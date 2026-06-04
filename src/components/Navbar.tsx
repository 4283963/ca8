import { NavLink, useLocation } from 'react-router-dom';
import { ScrollText, FolderOpen, PenTool, FileText, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/projects', label: '项目管理', icon: FolderOpen },
  { to: '/workspace', label: '工作台', icon: PenTool },
  { to: '/extraction', label: '文字提取', icon: FileText },
];

export default function Navbar() {
  const { toggleTheme, isDark } = useTheme();
  const location = useLocation();

  return (
    <nav className="flex h-12 items-center justify-between border-b border-silk-yellow/40 bg-ink px-6">
      <div className="flex items-center gap-2">
        <ScrollText className="h-6 w-6 text-cinnabar" />
        <span className="font-serif text-lg font-bold text-xuan-paper">
          古籍残卷修补平台
        </span>
      </div>

      <div className="flex items-center gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.to === '/projects'
              ? location.pathname === '/' || location.pathname.startsWith('/projects')
              : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to === '/workspace' ? '/projects' : item.to === '/extraction' ? '/projects' : item.to}
              className={cn(
                'flex items-center gap-1.5 rounded px-3 py-1.5 text-sm transition-colors',
                isActive
                  ? 'bg-cinnabar/20 text-cinnabar'
                  : 'text-xuan-paper/70 hover:text-xuan-paper'
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="font-wenkai">{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      <button
        onClick={toggleTheme}
        className="rounded p-1.5 text-xuan-paper/70 transition-colors hover:text-xuan-paper"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    </nav>
  );
}
