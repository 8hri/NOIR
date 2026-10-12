import { memo, useMemo, useState, type ReactNode } from 'react';
import {
  GraduationCap,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  User,
  NotebookPen,
} from 'lucide-react';
import type { AppData, Course, ID } from '@/lib/models';
import {
  attachRefs,
  incompleteTasks,
  sortTasksWithRefs,
  tasksForCourse,
} from '@/lib/tasks/taskLogic';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { TaskRow } from '@/components/TaskRow';
import { Button } from '@/components/Button';
import classes from './University.module.css';

export interface UniversityProps {
  data: AppData;
  onNewCourse: () => void;
  onEditCourse: (id: ID) => void;
  onDeleteCourse: (id: ID) => void;
  onNewTaskForCourse: (courseId: ID) => void;
  onOpenTask: (id: ID) => void;
  onToggleTask: (id: ID) => void;
  onEditTask: (id: ID) => void;
  onDeleteTask: (id: ID) => void;
}

function UniversityImpl({
  data,
  onNewCourse,
  onEditCourse,
  onDeleteCourse,
  onNewTaskForCourse,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: UniversityProps) {
  const [openCourseId, setOpenCourseId] = useState<ID | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Course | null>(null);

  const tasks = useMemo(
    () =>
      sortTasksWithRefs(attachRefs(data.tasks, data.courses, data.projects)),
    [data.tasks, data.courses, data.projects],
  );

  const openCourse = useMemo(
    () => data.courses.find((c) => c.id === openCourseId) ?? null,
    [data.courses, openCourseId],
  );

  if (openCourse) {
    const courseTasks = tasks.filter((t) => t.courseId === openCourse.id);
    return (
      <CourseDetail
        course={openCourse}
        tasks={courseTasks}
        onBack={() => setOpenCourseId(null)}
        onNewTask={() => onNewTaskForCourse(openCourse.id)}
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
          <h1 className={classes.title}>دانشگاه</h1>
          <p className={classes.subtitle}>
            <span className="lat">University</span> — درس‌ها و کارهای مرتبط
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          iconPosition="start"
          onClick={onNewCourse}
        >
          درس جدید
        </Button>
      </header>

      {data.courses.length === 0 ? (
        <Card padding="default">
          <EmptyState
            icon={GraduationCap}
            title="هنوز درسی ثبت نشده"
            hint="درس‌های خود را اضافه کنید تا کارهای دانشگاهی را راحت‌تر دنبال کنید."
            action={
              <Button variant="secondary" icon={Plus} onClick={onNewCourse}>
                افزودن درس
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className={classes.list}>
          {data.courses.map((course) => {
            const scoped = tasksForCourse(data.tasks, course.id);
            const open = incompleteTasks(scoped).length;
            return (
              <li key={course.id}>
                <Card padding="flush" as="article" className={classes.card}>
                  <button
                    type="button"
                    className={classes.main}
                    onClick={() => setOpenCourseId(course.id)}
                  >
                    <span className={classes.iconWrap} aria-hidden="true">
                      <Icon icon={GraduationCap} size={20} />
                    </span>
                    <span className={classes.body}>
                      <span className={`${classes.courseTitle} clamp-2`}>
                        {course.title}
                      </span>
                      {course.instructor ? (
                        <span className={classes.meta}>
                          <User size={13} strokeWidth={1.8} aria-hidden="true" />
                          <span className="truncate">{course.instructor}</span>
                        </span>
                      ) : null}
                      <span className={classes.countLine}>
                        <span className={`${classes.countNum} numeric`}>
                          {open}
                        </span>
                        <span className={classes.countText}>
                          {open === 0 ? 'کار باز' : 'کار باز'}
                        </span>
                      </span>
                    </span>
                    <ChevronLeft
                      size={18}
                      className={classes.chevron}
                      aria-hidden="true"
                    />
                  </button>
                  <div className={classes.actions}>
                    <IconButton
                      icon={Plus}
                      label={`افزودن کار به درس ${course.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => onNewTaskForCourse(course.id)}
                    />
                    <IconButton
                      icon={Pencil}
                      label={`ویرایش درس ${course.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditCourse(course.id)}
                    />
                    <IconButton
                      icon={Trash2}
                      label={`حذف درس ${course.title}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingDelete(course)}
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
        title="حذف درس"
        confirmLabel="حذف درس"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDeleteCourse(pendingDelete.id);
          setPendingDelete(null);
        }}
        message={
          pendingDelete ? (
            <>
              درس «<strong>{pendingDelete.title}</strong>» حذف می‌شود.
              <br />
              کارهای متصل به این درس حذف نمی‌شوند؛ فقط ارتباط آن‌ها با این درس
              قطع می‌شود.
            </>
          ) : null
        }
      />
    </div>
  );
}

export const University = memo(UniversityImpl);

// ---------------------------------------------------------------------------
// Course detail
// ---------------------------------------------------------------------------

interface CourseDetailProps {
  course: Course;
  tasks: ReturnType<typeof sortTasksWithRefs>;
  onBack: () => void;
  onNewTask: () => void;
  onOpenTask: (id: ID) => void;
  onToggleTask: (id: ID) => void;
  onEditTask: (id: ID) => void;
  onDeleteTask: (id: ID) => void;
}

function CourseDetail({
  course,
  tasks,
  onBack,
  onNewTask,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: CourseDetailProps): ReactNode {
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
            <Icon icon={GraduationCap} size={22} />
          </span>
          <div className={classes.detailCopy}>
            <h1 className={classes.detailTitle}>{course.title}</h1>
            <p className={classes.detailEnglish}>
              <span className="lat">Course</span>
            </p>
          </div>
        </div>

        {course.instructor ? (
          <p className={classes.detailMeta}>
            <User size={14} strokeWidth={1.8} aria-hidden="true" />
            <span className="truncate">{course.instructor}</span>
          </p>
        ) : null}
        {course.note ? (
          <p className={classes.detailNote}>
            <NotebookPen size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>{course.note}</span>
          </p>
        ) : null}

        <Button
          variant="secondary"
          block
          icon={Plus}
          iconPosition="start"
          onClick={onNewTask}
        >
          افزودن کار به این درس
        </Button>
      </Card>

      <section className={classes.section}>
        <div className={classes.sectionHead}>
          <h2 className={classes.sectionTitle}>کارهای این درس</h2>
          <span className={`${classes.count} numeric`}>{tasks.length}</span>
        </div>

        {tasks.length === 0 ? (
          <Card padding="default">
            <EmptyState
              icon={NotebookPen}
              title="کاری برای این درس ثبت نشده"
              hint="اولین کار این درس را اضافه کنید."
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
