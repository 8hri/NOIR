import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { Course, ID, Priority, Project, Task } from '@/lib/models';
import {
  fromDateInputValue,
  isValidDateValue,
  toDateInputValue,
} from '@/lib/dates';
import { Button } from '@/components/Button';
import { Field, TextArea, TextInput } from '@/components/Field';
import { Sheet } from '@/components/Sheet';
import classes from './TaskForm.module.css';

export interface TaskDraft {
  title: string;
  description?: string;
  deadline?: string;
  priority: Priority;
  courseId?: ID;
  projectId?: ID;
}

export interface TaskFormProps {
  open: boolean;
  /** Existing task when editing; `null` when creating. */
  task?: Task | null;
  courses: Course[];
  projects: Project[];
  /** Lock the association to this context (e.g. opened from a course). */
  presetCourseId?: ID;
  presetProjectId?: ID;
  onSubmit: (draft: TaskDraft, id?: ID) => void;
  onClose: () => void;
}

type Errors = Partial<Record<'title' | 'deadline', string>>;

function emptyDraft(): TaskDraft {
  return { title: '', priority: 'medium' };
}

function taskToDraft(task: Task): TaskDraft {
  return {
    title: task.title,
    description: task.description,
    deadline: task.deadline,
    priority: task.priority,
    courseId: task.courseId,
    projectId: task.projectId,
  };
}

/**
 * Shared create/edit task interface. Used by the dashboard quick-add, the
 * course view, and the project view.
 */
export function TaskForm({
  open,
  task,
  courses,
  projects,
  presetCourseId,
  presetProjectId,
  onSubmit,
  onClose,
}: TaskFormProps) {
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const editing = Boolean(task);

  // Reset the form whenever it is (re)opened or the target task changes.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (task) {
      setDraft(taskToDraft(task));
    } else {
      setDraft({
        ...emptyDraft(),
        courseId: presetCourseId,
        projectId: presetProjectId,
      });
    }
  }, [open, task, presetCourseId, presetProjectId]);

  const validate = (): boolean => {
    const next: Errors = {};
    const title = draft.title.trim();
    if (!title) {
      next.title = 'عنوان کار الزامی است.';
    } else if (title.length > 120) {
      next.title = 'عنوان کار باید کمتر از ۱۲۰ نویسه باشد.';
    }
    if (draft.deadline && !isValidDateValue(draft.deadline)) {
      next.deadline = 'تاریخ مهلت معتبر نیست.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validate()) return;
    const clean: TaskDraft = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description?.trim() || undefined,
      deadline: draft.deadline || undefined,
    };
    onSubmit(clean, task?.id);
    onClose();
  };

  const setField = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'ویرایش کار' : 'کار جدید'}
      description={
        editing ? 'جزئیات این کار را تغییر دهید.' : 'یک کار جدید برای امروز بسازید.'
      }
      onSubmit={handleSubmit}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" variant="primary" block>
            {editing ? 'ذخیره تغییرات' : 'افزودن کار'}
          </Button>
        </>
      }
    >
      <Field id="task-title" label="عنوان کار" error={errors.title} required>
        <TextInput
          id="task-title"
          name="title"
          value={draft.title}
          placeholder="مثلاً: حل تمرین فصل ۴"
          invalid={Boolean(errors.title)}
          autoFocus
          maxLength={140}
          onChange={(e) => setField('title', e.target.value)}
          aria-describedby={errors.title ? 'task-title-error' : undefined}
        />
      </Field>

      <Field id="task-desc" label="توضیحات (اختیاری)">
        <TextArea
          id="task-desc"
          name="description"
          value={draft.description ?? ''}
          placeholder="یادداشت کوتاه درباره این کار…"
          maxLength={500}
          onChange={(e) => setField('description', e.target.value)}
        />
      </Field>

      <div className={classes.row}>
        <Field id="task-deadline" label="مهلت (اختیاری)" error={errors.deadline}>
          <TextInput
            id="task-deadline"
            name="deadline"
            type="date"
            value={toDateInputValue(draft.deadline)}
            invalid={Boolean(errors.deadline)}
            onChange={(e) =>
              setField('deadline', fromDateInputValue(e.target.value) ?? undefined)
            }
          />
        </Field>

        <Field id="task-priority" label="اولویت">
          <PrioritySelect
            id="task-priority"
            value={draft.priority}
            onChange={(p) => setField('priority', p)}
          />
        </Field>
      </div>

      <div className={classes.row}>
        {!presetProjectId ? (
          <Field id="task-course" label="درس (اختیاری)">
            <select
              id="task-course"
              className={classes.select}
              value={draft.courseId ?? ''}
              onChange={(e) => setField('courseId', e.target.value || undefined)}
            >
              <option value="">بدون درس</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        {!presetCourseId ? (
          <Field id="task-project" label="پروژه (اختیاری)">
            <select
              id="task-project"
              className={classes.select}
              value={draft.projectId ?? ''}
              onChange={(e) => setField('projectId', e.target.value || undefined)}
            >
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      <p className={classes.hint}>
        <CalendarDays size={14} strokeWidth={1.7} aria-hidden="true" />
        <span>یک کار می‌تواند هم به یک درس و هم به یک پروژه متصل باشد.</span>
      </p>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Priority segmented control
// ---------------------------------------------------------------------------

const PRIORITY_OPTIONS: ReadonlyArray<{ value: Priority; label: string }> = [
  { value: 'low', label: 'کم' },
  { value: 'medium', label: 'متوسط' },
  { value: 'high', label: 'زیاد' },
];

function PrioritySelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: Priority;
  onChange: (p: Priority) => void;
}): ReactNode {
  return (
    <div className={classes.segmented} role="radiogroup" aria-labelledby={id}>
      {PRIORITY_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          className={`${classes.segButton} ${value === opt.value ? classes.segActive : ''} ${classes[`prio-${opt.value}`]}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
