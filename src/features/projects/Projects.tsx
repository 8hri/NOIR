import { memo, useMemo, useState, type ReactNode } from 'react';
import {
  FolderKanban,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  CalendarClock,
} from 'lucide-react';
import type { AppData, ID, Project } from '@/lib/models';
import {
  attachRefs,
  incompleteTasks,
  projectProgress,
  sortTasksWithRefs,
  tasksForProject,
} from '@/lib/tasks/taskLogic';
import {
  formatJalaliShort,
  isOverdue,
  relativeDeadlineLabel,
} from '@/lib/dates';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Progress } from '@/components/Progress';
import { TaskRow } from '@/components/TaskRow';
import classes from './Projects.module.css';

export interface ProjectsProps {
  data: AppData;
  onNewProject: () => void;
  onEditProject: (id: ID) => void;
  onDeleteProject: (id: ID) => void;
  onNewTaskForProject: (projectId: ID) => void;
  onOpenTask: (id: ID) => void;
  onToggleTask: (id: ID) => void;
  onEditTask: (id: ID) => void;
  onDeleteTask: (id: ID) => void;
}

function ProjectsImpl({
  data,
  onNewProject,
  onEditProject,
  onDeleteProject,
  onNewTaskForProject,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: ProjectsProps) {
  const [openProjectId, setOpenProjectId] = useState<ID | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);

  const tasks = useMemo(
    () =>
      sortTasksWithRefs(attachRefs(data.tasks, data.courses, data.projects)),
    [data.tasks, data.courses, data.projects],
  );

  const openProject = useMemo(
    () => data.projects.find((p) => p.id === openProjectId) ?? null,
    [data.projects, openProjectId],
  );

  if (openProject) {
    const projectTasks = tasks.filter((t) => t.projectId === openProject.id);
    return (
      <ProjectDetail
        project={openProject}
        tasks={projectTasks}
        onBack={() => setOpenProjectId(null)}
        onNewTask={() => onNewTaskForProject(openProject.id)}
        onOpenTask={onOpenTask}
        onToggleTask={onToggleTask}
        onEditTask={onEditTask}
        onDeleteTask={onDeleteTask}
      />
    );
  }

  return (
    <div className={classes.page}>
      <header className={classes.header}>
        <div className={classes.headerCopy}>
          <h1 className={classes.title}>پروژه‌ها</h1>
          <p className={classes.subtitle}>
            <span className="lat">Projects</span> — پیشرفت واقعی، از روی کارها
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          iconPosition="start"
          onClick={onNewProject}
        >
          پروژه جدید
        </Button>
      </header>

      {data.projects.length === 0 ? (
        <Card padding="default">
          <EmptyState
            icon={FolderKanban}
            title="هنوز پروژه‌ای ثبت نشده"
            hint="یک پروژه بسازید و کارهایش را به آن متصل کنید تا پیشرفت را ببینید."
            action={
              <Button variant="secondary" icon={Plus} onClick={onNewProject}>
                افزودن پروژه
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className={classes.list}>
          {data.projects.map((project) => {
            const progress = projectProgress(data.tasks, project.id);
            const open = incompleteTasks(tasksForProject(data.tasks, project.id)).length;
            return (
              <li key={project.id}>
                <Card padding="default" as="article" className={classes.card}>
                  <button
                    type="button"
                    className={classes.main}
                    onClick={() => setOpenProjectId(project.id)}
                  >
                    <span className={classes.head}>
                      <span className={classes.iconWrap} aria-hidden="true">
                        <Icon icon={FolderKanban} size={19} />
                      </span>
                      <span className={`${classes.projectTitle} clamp-2`}>
                        {project.title}
                      </span>
                      <ChevronLeft
                        size={18}
                        className={classes.chevron}
                        aria-hidden="true"
                      />
                    </span>

                    {project.description ? (
                      <span className={`${classes.description} clamp-2`}>
                        {project.description}
                      </span>
                    ) : null}

                    <span className={classes.progressRow}>
                      <Progress value={progress.ratio} />
                      <span className={`${classes.progressText} numeric`}>
                        {progress.ratio === null
                          ? 'کاری ثبت نشده'
                          : `${progress.completed}/${progress.total}`}
                      </span>
                    </span>

                    <span className={classes.metaRow}>
                      {project.deadline ? (
                        <span
                          className={`${classes.deadlineChip} ${isOverdue(project.deadline) ? classes.overdue : ''}`}
                        >
                          <CalendarClock size={12} strokeWidth={1.8} aria-hidden="true" />
                          <span className="numeric">
                            {formatJalaliShort(project.deadline)}
                          </span>
                          <span className={classes.dotSep}>·</span>
                          <span>{relativeDeadlineLabel(project.deadline)}</span>
                        </span>
                      ) : null}
                      {open > 0 ? (
                        <span className={classes.openChip}>
                          <span className="numeric">{open}</span> کار باز
                        </span>
                      ) : null}
                    </span>
                  </button>

                  <div className={classes.actions}>
                    <IconButton
                      icon={Plus}
                      label={`افزودن کار به پروژه ${project.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => onNewTaskForProject(project.id)}
                    />
                    <IconButton
                      icon={Pencil}
                      label={`ویرایش پروژه ${project.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditProject(project.id)}
                    />
                    <IconButton
                      icon={Trash2}
                      label={`حذف پروژه ${project.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingDelete(project)}
                    />
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="حذف پروژه"
        confirmLabel="حذف پروژه"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDeleteProject(pendingDelete.id);
          setPendingDelete(null);
        }}
        message={
          pendingDelete ? (
            <>
              پروژهٔ «<strong>{pendingDelete.title}</strong>» حذف می‌شود.
              <br />
              کارهای متصل به این پروژه حذف نمی‌شوند؛ فقط ارتباط آن‌ها با این
              پروژه قطع می‌شود.
            </>
          ) : null
        }
      />
    </div>
  );
}

export const Projects = memo(ProjectsImpl);

// ---------------------------------------------------------------------------
// Project detail
// ---------------------------------------------------------------------------

interface ProjectDetailProps {
  project: Project;
  tasks: ReturnType<typeof sortTasksWithRefs>;
  onBack: () => void;
  onNewTask: () => void;
  onOpenTask: (id: ID) => void;
  onToggleTask: (id: ID) => void;
  onEditTask: (id: ID) => void;
  onDeleteTask: (id: ID) => void;
}

function ProjectDetail({
  project,
  tasks,
  onBack,
  onNewTask,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: ProjectDetailProps): ReactNode {
  const progress = useMemo(
    () => projectProgress(tasks, project.id),
    [tasks, project.id],
  );

  return (
    <div className={classes.page}>
      <header className={classes.header}>
        <button
          type="button"
          className={classes.backButton}
          onClick={onBack}
        >
          <ChevronLeft size={18} aria-hidden="true" />
          <span>بازگشت</span>
        </button>
      </header>

      <Card padding="default" className={classes.detailCard}>
        <div className={classes.detailHead}>
          <span className={classes.iconWrap} aria-hidden="true">
            <Icon icon={FolderKanban} size={22} />
          </span>
          <div className={classes.detailCopy}>
            <h1 className={classes.detailTitle}>{project.title}</h1>
            <p className={classes.detailEnglish}>
              <span className="lat">Project</span>
            </p>
          </div>
        </div>

        {project.description ? (
          <p className={classes.detailDescription}>{project.description}</p>
        ) : null}

        <div className={classes.progressBlock}>
          <div className={classes.progressHead}>
            <span className={classes.progressLabel}>پیشرفت پروژه</span>
            {progress.ratio === null ? (
              <span className={classes.progressNone}>کاری ثبت نشده</span>
            ) : (
              <span className={`${classes.progressPercent} numeric`}>
                {progress.percent}%
              </span>
            )}
          </div>
          <Progress value={progress.ratio} showValue={progress.ratio !== null} />
          {progress.ratio !== null ? (
            <p className={classes.progressHint}>
              <span className="numeric">{progress.completed}</span> از{' '}
              <span className="numeric">{progress.total}</span> کار انجام شده
              است.
            </p>
          ) : null}
        </div>

        {project.deadline ? (
          <p className={classes.detailDeadline}>
            <CalendarClock size={14} strokeWidth={1.8} aria-hidden="true" />
            <span className="numeric">{formatJalaliShort(project.deadline)}</span>
            <span className={classes.dotSep}>·</span>
            <span>{relativeDeadlineLabel(project.deadline)}</span>
          </p>
        ) : null}

        <Button
          variant="secondary"
          block
          icon={Plus}
          iconPosition="start"
          onClick={onNewTask}
        >
          افزودن کار به این پروژه
        </Button>
      </Card>

      <section className={classes.section}>
        <div className={classes.sectionHead}>
          <h2 className={classes.sectionTitle}>کارهای این پروژه</h2>
          <span className={`${classes.count} numeric`}>{tasks.length}</span>
        </div>

        {tasks.length === 0 ? (
          <Card padding="default">
            <EmptyState
              icon={FolderKanban}
              title="کاری برای این پروژه ثبت نشده"
              hint="با افزودن اولین کار، پیشرفت این پروژه شکل می‌گیرد."
              action={
                <Button variant="secondary" icon={Plus} onClick={onNewTask}>
                  افزودن کار
                </Button>
              }
            />
          </Card>
        ) : (
          <Card padding="flush" as="ul" className={classes.taskList}>
            {tasks.map((t) => (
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
    </div>
  );
}
