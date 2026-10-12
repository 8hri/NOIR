import { type FormEvent, useEffect, useState } from 'react';
import type { ID, Project } from '@/lib/models';
import {
  fromDateInputValue,
  isValidDateValue,
  toDateInputValue,
} from '@/lib/dates';
import { Button } from '@/components/Button';
import { Field, TextArea, TextInput } from '@/components/Field';
import { Sheet } from '@/components/Sheet';

export interface ProjectDraft {
  title: string;
  description?: string;
  deadline?: string;
}

export interface ProjectFormProps {
  open: boolean;
  project?: Project | null;
  onSubmit: (draft: ProjectDraft, id?: ID) => void;
  onClose: () => void;
}

interface Errors {
  title?: string;
  deadline?: string;
}

export function ProjectForm({ open, project, onSubmit, onClose }: ProjectFormProps) {
  const [draft, setDraft] = useState<ProjectDraft>({ title: '' });
  const [errors, setErrors] = useState<Errors>({});
  const editing = Boolean(project);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setDraft(
      project
        ? {
            title: project.title,
            description: project.description,
            deadline: project.deadline,
          }
        : { title: '' },
    );
  }, [open, project]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: Errors = {};
    const title = draft.title.trim();
    if (!title) {
      next.title = 'عنوان پروژه الزامی است.';
    } else if (title.length > 90) {
      next.title = 'عنوان پروژه باید کمتر از ۹۰ نویسه باشد.';
    }
    if (draft.deadline && !isValidDateValue(draft.deadline)) {
      next.deadline = 'تاریخ مهلت معتبر نیست.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    onSubmit(
      {
        title,
        description: draft.description?.trim() || undefined,
        deadline: draft.deadline || undefined,
      },
      project?.id,
    );
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'ویرایش پروژه' : 'پروژه جدید'}
      description={
        editing ? 'جزئیات این پروژه را تغییر دهید.' : 'یک پروژه جدید بسازید.'
      }
      onSubmit={handleSubmit}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" variant="primary" block>
            {editing ? 'ذخیره تغییرات' : 'افزودن پروژه'}
          </Button>
        </>
      }
    >
      <Field id="project-title" label="عنوان پروژه" error={errors.title} required>
        <TextInput
          id="project-title"
          value={draft.title}
          placeholder="مثلاً: ساخت وب‌سایت شخصی"
          invalid={Boolean(errors.title)}
          autoFocus
          maxLength={100}
          onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
        />
      </Field>

      <Field id="project-desc" label="توضیحات (اختیاری)">
        <TextArea
          id="project-desc"
          value={draft.description ?? ''}
          placeholder="هدف یا دامنهٔ این پروژه…"
          rows={3}
          maxLength={400}
          onChange={(e) =>
            setDraft((p) => ({ ...p, description: e.target.value }))
          }
        />
      </Field>

      <Field id="project-deadline" label="مهلت پروژه (اختیاری)" error={errors.deadline}>
        <TextInput
          id="project-deadline"
          type="date"
          value={toDateInputValue(draft.deadline)}
          invalid={Boolean(errors.deadline)}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              deadline: fromDateInputValue(e.target.value) ?? undefined,
            }))
          }
        />
      </Field>
    </Sheet>
  );
}
