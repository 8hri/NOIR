import { Home, GraduationCap, FolderKanban, Timer } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from '@/components/Icon';
import { useFocusMeta } from '@/features/focus/focusStore';
import classes from './BottomNav.module.css';

export type TabId = 'home' | 'university' | 'projects' | 'focus';

export const TABS: ReadonlyArray<{
  id: TabId;
  label: string;
  english: string;
  icon: LucideIcon;
}> = [
  { id: 'home', label: 'خانه', english: 'Home', icon: Home },
  { id: 'university', label: 'دانشگاه', english: 'University', icon: GraduationCap },
  { id: 'projects', label: 'پروژه‌ها', english: 'Projects', icon: FolderKanban },
  { id: 'focus', label: 'تمرکز', english: 'Focus', icon: Timer },
];

export interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export function BottomNav({ active, onChange }: BottomNavProps) {
  const focus = useFocusMeta();

  return (
    <nav className={classes.nav} aria-label="ناوبری اصلی">
      <ul className={classes.list}>
        {TABS.map(({ id, label, english, icon }) => {
          const isActive = id === active;
          const showPulse = id === 'focus' && focus.running;
          return (
            <li key={id} className={classes.item}>
              <button
                type="button"
                className={`${classes.button} ${isActive ? classes.active : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChange(id)}
              >
                <span className={classes.iconWrap}>
                  <Icon icon={icon} size={22} className={classes.icon} />
                  {showPulse ? (
                    <span className={classes.pulse} aria-hidden="true" />
                  ) : null}
                </span>
                <span className={classes.text}>{label}</span>
                <span className={`${classes.english} lat`}>{english}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
