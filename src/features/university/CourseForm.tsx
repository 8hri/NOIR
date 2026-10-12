import { type FormEvent, useEffect, useState } from 'react';
import type { Course, ID } from '@/lib/models';
import { Button } from '@/components/Button';
import { Field, TextArea, TextInput } from '@/components/Field';
import { Sheet } from '@/components/Sheet';

export interface CourseDraft {
  title: string;
  instructor?: string;
  note?: string;
}

export interface CourseFormProps {
  open: boolean;
  course?: Course | null;
  onSubmit: (draft: CourseDraft, id?: ID) => void;
  onClose: () => void;
}

export function CourseForm({ open, course, onSubmit, onClose }: CourseFormProps) {
  const [draft, setDraft] = useState<CourseDraft>({ title: '' });
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const editing = Boolean(course);

  useEffect(() => {
    if (!open) return;
    setTitleError(undefined);
    setDraft(
      course
        ? { title: course.title, instructor: course.instructor, note: course.note }
        : { title: '' },
    );
  }, [open, course]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title) {
      setTitleError('عنوان درس الزامی است.');
      return;
    }
    if (title.length > 90) {
      setTitleError('عنوان درس باید کمتر از ۹۰ نویسه باشد.');
      return;
    }
    onSubmit(
      {
        title,
        instructor: draft.instructor?.trim() || undefined,
        note: draft.note?.trim() || undefined,
      },
      course?.id,
    );
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'ویرایش درس' : 'درس جدید'}
      description={
        editing ? 'جزئیات این درس را تغییر دهید.' : 'یک درس جدید اضافه کنید.'
      }
      onSubmit={handleSubmit}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" variant="primary" block>
            {editing ? 'ذخیره تغییرات' : 'افزودن درس'}
          </Button>
        </>
      }
    >
      <Field id="course-title" label="عنوان درس" error={titleError} required>
        <TextInput
          id="course-title"
          value={draft.title}
          placeholder="مثلاً: ریاضیات مهندسی"
          invalid={Boolean(titleError)}
          autoFocus
          maxLength={100}
          onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
        />
      </Field>

      <Field id="course-instructor" label="استاد (اختیاری)">
        <TextInput
          id="course-instructor"
          value={draft.instructor ?? ''}
          placeholder="نام استاد"
          maxLength={80}
          onChange={(e) =>
            setDraft((p) => ({ ...p, instructor: e.target.value }))
          }
        />
      </Field>

      <Field id="course-note" label="یادداشت کوتاه (اختیاری)">
        <TextArea
          id="course-note"
          value={draft.note ?? ''}
          placeholder="مثلاً: ساعت کلاس، محل جلسه، نکات مهم…"
          rows={3}
          maxLength={300}
          onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
        />
      </Field>
    </Sheet>
  );
}
