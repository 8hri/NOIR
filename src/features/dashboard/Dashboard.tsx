import { memo, useMemo, type ReactNode } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  CalendarClock,
  Sparkles,
} from 'lucide-react';
import type { AppData, ID } from '@/lib/models';
import {
  attachRefs,
  completedTasks,
  dueToday,
  sortTasksWithRefs,
  upcomingDeadlines,
  type TaskWithRefs,
} from '@/lib/tasks/taskLogic';
import {
  formatJalaliDate,
  isOverdue,
  relativeDeadlineLabel,
  todayValue,
} from '@/lib/dates';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { TaskRow } from '@/components/TaskRow';
import classes from './Dashboard.module.css';

export interface DashboardProps {
  data: AppData;
  onNewTask: () => void;
  onOpenTask: (id: ID) => void;
  onToggleTask: (id: ID) => void;
  onEditTask: (id: ID) => void;
  onDeleteTask: (id: ID) => void;
  onGoToFocus: () => void;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'شب بخیر';
  if (h < 12) return 'صبح بخیر';
  if (h < 17) return 'ظهر بخیر';
  if (h < 20) return 'عصر بخیر';
  return 'شب بخیر';
}

function DashboardImpl({
  data,
  onNewTask,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onGoToFocus,
}: DashboardProps) {
  const tasks = useMemo(
    () =>
      sortTasksWithRefs(attachRefs(data.tasks, data.courses, data.projects)),
    [data.tasks, data.courses, data.projects],
  );

  const todayList = useMemo(() => {
    const dueIds = new Set(dueToday(data.tasks).map((t) => t.id));
    return tasks.filter((t) => dueIds.has(t.id));
  }, [tasks, data.tasks]);

  const noDeadline = useMemo(
    () => tasks.filter((t) => t.status === 'incomplete' && t.deadline == null),
    [tasks],
  );
  const upcoming = useMemo(() => upcomingDeadlines(data.tasks, 4), [data.tasks]);
  const doneList = useMemo(
    () => tasks.filter((t) => t.status === 'complete').slice(0, 5),
    [tasks],
  );

  const openCount = todayList.length;
  const doneCount = completedTasks(data.tasks).length;
  const nearest = upcoming[0];

  return (
    <div className={classes.page}>
      <header className={classes.hero}>
        <div className={classes.heroTop}>
          <div className={classes.heroCopy}>
            <p className={classes.date}>{formatJalaliDate(todayValue())}</p>
            <h1 className={classes.greeting}>
              {greeting()} <span className={classes.brand}>NOIR</span>
            </h1>
            <p className={classes.tagline}>کارهای امروز، در یک نگاه.</p>
          </div>
          <div className={classes.logo} aria-hidden="true">
            <Sparkles size={20} className={classes.logoIcon} />
          </div>
        </div>

        <div className={classes.stats}>
          <Card padding="compact" className={classes.stat}>
            <span className={classes.statLabel}>باقی‌مانده‌ی امروز</span>
            <span className={`${classes.statValue} numeric`}>{openCount}</span>
            <span className={classes.statHint}>
              {openCount === 0 ? 'کار باز امروز نیست' : 'کار برای انجام'}
            </span>
          </Card>
          <Card padding="compact" className={classes.stat}>
            <span className={classes.statLabel}>انجام‌شده</span>
            <span className={`${classes.statValue} numeric ${classes.statGood}`}>
              {doneCount}
            </span>
            <span className={classes.statHint}>کل کارهای تکمیل‌شده</span>
          </Card>
        </div>

        {nearest ? (
          <Card padding="compact" className={classes.deadlineCard}>
            <button
              type="button"
              className={classes.deadlineButton}
              onClick={() => onOpenTask(nearest.id)}
            >
              <span className={classes.deadlineIcon} aria-hidden="true">
                <Icon icon={CalendarClock} size={18} />
              </span>
              <span className={classes.deadlineText}>
                <span className={classes.deadlineLabel}>نزدیک‌ترین مهلت</span>
                <span className={`${classes.deadlineTitle} clamp-2`}>
                  {nearest.title}
                </span>
                <span
                  className={`${classes.deadlineWhen} ${isOverdue(nearest.deadline) ? classes.overdue : ''}`}
                >
                  <span className="numeric">
                    {formatJalaliDate(nearest.deadline)}
                  </span>
                  <span className={classes.dotSep}>·</span>
                  <span>{relativeDeadlineLabel(nearest.deadline)}</span>
                </span>
              </span>
            </button>
          </Card>
        ) : null}

        <Button
          variant="primary"
          size="lg"
          block
          icon={Plus}
          iconPosition="start"
          onClick={onNewTask}
          className={classes.cta}
        >
          افزودن کار جدید
        </Button>
      </header>

      <section className={classes.section} aria-labelledby="today-heading">
        <div className={classes.sectionHead}>
          <h2 id="today-heading" className={classes.sectionTitle}>
            امروز
          </h2>
          {openCount > 0 ? (
            <span className={`${classes.count} numeric`}>{openCount}</span>
          ) : null}
        </div>

        {todayList.length === 0 ? (
          <Card padding="default">
            <EmptyState
              icon={CheckCircle2}
              title={
                doneCount > 0
                  ? 'کار باز امروز نیست'
                  : 'هنوز کاری برای امروز ثبت نشده'
              }
              hint={
                doneCount > 0
                  ? 'تمام کارهای امروز را انجام داده‌اید. وقت استراحت یا برنامه‌ریزی فرداست.'
                  : 'با افزودن اولین کار، امروز را شروع کنید.'
              }
              action={
                <Button variant="secondary" icon={Plus} onClick={onNewTask}>
                  افزودن کار
                </Button>
              }
            />
          </Card>
        ) : (
          <Card padding="flush" as="ul" className={classes.list}>
            {todayList.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                onToggle={onToggleTask}
                onOpen={onOpenTask}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </Card>
        )}
      </section>

      <section className={classes.section} aria-labelledby="nodeadline-heading">
        <div className={classes.sectionHead}>
          <h2 id="nodeadline-heading" className={classes.sectionTitle}>
            بدون مهلت
          </h2>
          {noDeadline.length > 0 ? (
            <span className={`${classes.count} numeric`}>{noDeadline.length}</span>
          ) : null}
        </div>

        {noDeadline.length === 0 ? (
          <Card padding="default">
            <EmptyState
              icon={CheckCircle2}
              title="کاری بدون مهلت باز نیست"
              hint="کارهای بدون تاریخ اینجا جمع می‌شوند."
            />
          </Card>
        ) : (
          <Card padding="flush" as="ul" className={classes.list}>
            {noDeadline.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                onToggle={onToggleTask}
                onOpen={onOpenTask}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </Card>
        )}
      </section>

      <section className={classes.section} aria-labelledby="upcoming-heading">
        <div className={classes.sectionHead}>
          <h2 id="upcoming-heading" className={classes.sectionTitle}>
            مهلت‌های پیش‌رو
          </h2>
          <Clock size={16} className={classes.sectionIcon} aria-hidden="true" />
        </div>

        {upcoming.length === 0 ? (
          <Card padding="default">
            <EmptyState
              icon={CalendarClock}
              title="مهلت آینده‌ای ثبت نشده"
              hint="کارهایی که مهلت داشته باشند اینجا نمایش داده می‌شوند."
            />
          </Card>
        ) : (
          <Card padding="flush" as="ul" className={classes.list}>
            {upcoming.map((t) => (
              <UpcomingRow key={t.id} task={t} onOpen={onOpenTask} />
            ))}
          </Card>
        )}
      </section>

      <section className={classes.section} aria-labelledby="done-heading">
        <div className={classes.sectionHead}>
          <h2 id="done-heading" className={classes.sectionTitle}>
            انجام‌شده‌ها
          </h2>
        </div>
        {doneList.length === 0 ? (
          <Card padding="default">
            <p className={classes.muted}>هنوز کاری تمام نشده است.</p>
          </Card>
        ) : (
          <Card padding="flush" as="ul" className={classes.list}>
            {doneList.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                compact
                onToggle={onToggleTask}
                onOpen={onOpenTask}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </Card>
        )}
      </section>

      <div className={classes.focusCta}>
        <Card padding="default" className={classes.focusCard}>
          <div className={classes.focusCopy}>
            <h3 className={classes.focusTitle}>حالت تمرکز</h3>
            <p className={classes.focusHint}>
              یک جلسهٔ ۲۵ دقیقه‌ای شروع کنید؛ استراحت کوتاه ۵ دقیقه‌ای بعد از آن
              می‌آید.
            </p>
          </div>
          <Button variant="subtle" icon={Clock} onClick={onGoToFocus}>
            شروع
          </Button>
        </Card>
      </div>
    </div>
  );
}

function UpcomingRow({
  task,
  onOpen,
}: {
  task: TaskWithRefs;
  onOpen: (id: ID) => void;
}): ReactNode {
  const overdue = isOverdue(task.deadline);
  return (
    <li className={classes.upcomingRow}>
      <button
        type="button"
        className={classes.upcomingButton}
        onClick={() => onOpen(task.id)}
      >
        <span className={classes.upcomingBar} aria-hidden="true" />
        <span className={classes.upcomingBody}>
          <span className={`${classes.upcomingTitle} clamp-2`}>{task.title}</span>
          <span className={classes.upcomingMeta}>
            <span className="numeric">{formatJalaliDate(task.deadline)}</span>
            <span className={classes.dotSep}>·</span>
            <span>{relativeDeadlineLabel(task.deadline)}</span>
          </span>
        </span>
        {overdue ? <span className={classes.overdueTag}>گذشته</span> : null}
      </button>
    </li>
  );
}

export const Dashboard = memo(DashboardImpl);
