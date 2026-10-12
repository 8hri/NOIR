import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ID } from '@/lib/models';
import { useAppData } from '@/lib/storage/appDataStore';
import { useToast } from '@/components/Toast';
import { BottomNav, type TabId } from './BottomNav';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { University } from '@/features/university/University';
import { Projects } from '@/features/projects/Projects';
import { Focus } from '@/features/focus/Focus';
import { TaskForm, type TaskDraft } from '@/features/tasks/TaskForm';
import { CourseForm, type CourseDraft } from '@/features/university/CourseForm';
import { ProjectForm, type ProjectDraft } from '@/features/projects/ProjectForm';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import classes from './AppShell.module.css';

type TaskTarget =
  | { kind: 'new' }
  | { kind: 'edit'; id: ID }
  | { kind: 'newForCourse'; courseId: ID }
  | { kind: 'newForProject'; projectId: ID };

type CourseTarget = { kind: 'new' } | { kind: 'edit'; id: ID };
type ProjectTarget = { kind: 'new' } | { kind: 'edit'; id: ID };

export function AppShell() {
  const store = useAppData();
  const toast = useToast();
  const [tab, setTab] = useState<TabId>('home');

  const [taskTarget, setTaskTarget] = useState<TaskTarget | null>(null);
  const [courseTarget, setCourseTarget] = useState<CourseTarget | null>(null);
  const [projectTarget, setProjectTarget] = useState<ProjectTarget | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<ID | null>(null);

  // Sync the tab with the URL query so PWA shortcuts and reloads land deep.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('tab');
    if (
      requested === 'university' ||
      requested === 'projects' ||
      requested === 'focus'
    ) {
      setTab(requested);
      return;
    }
    if (params.get('action') === 'new-task') {
      setTaskTarget({ kind: 'new' });
    }
  }, []);

  const handleChangeTab = useCallback((next: TabId) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    if (next !== 'home') url.searchParams.set('tab', next);
    window.history.replaceState(null, '', url);
  }, []);

  const editingTask = useMemo(() => {
    if (!taskTarget || taskTarget.kind !== 'edit') return null;
    return store.data.tasks.find((t) => t.id === taskTarget.id) ?? null;
  }, [taskTarget, store.data.tasks]);

  const editingCourse = useMemo(() => {
    if (!courseTarget || courseTarget.kind !== 'edit') return null;
    return store.data.courses.find((c) => c.id === courseTarget.id) ?? null;
  }, [courseTarget, store.data.courses]);

  const editingProject = useMemo(() => {
    if (!projectTarget || projectTarget.kind !== 'edit') return null;
    return store.data.projects.find((p) => p.id === projectTarget.id) ?? null;
  }, [projectTarget, store.data.projects]);

  const handleSubmitTask = useCallback(
    (draft: TaskDraft, id?: ID) => {
      if (id) {
        store.updateTask(id, draft);
        toast.show('کار ویرایش شد.');
      } else {
        store.addTask(draft);
        toast.show('کار جدید اضافه شد.');
      }
    },
    [store, toast],
  );

  const handleSubmitCourse = useCallback(
    (draft: CourseDraft, id?: ID) => {
      if (id) {
        store.updateCourse(id, draft);
        toast.show('درس ویرایش شد.');
      } else {
        store.addCourse(draft);
        toast.show('درس جدید اضافه شد.');
      }
    },
    [store, toast],
  );

  const handleSubmitProject = useCallback(
    (draft: ProjectDraft, id?: ID) => {
      if (id) {
        store.updateProject(id, draft);
        toast.show('پروژه ویرایش شد.');
      } else {
        store.addProject(draft);
        toast.show('پروژه جدید اضافه شد.');
      }
    },
    [store, toast],
  );

  const handleToggleTask = useCallback(
    (id: ID) => {
      const task = store.data.tasks.find((t) => t.id === id);
      store.toggleTask(id);
      if (task?.status === 'incomplete') {
        toast.show('کار انجام شد.', { tone: 'success' });
      }
    },
    [store, toast],
  );

  const handleDeleteTask = useCallback((id: ID) => {
    setTaskToDelete(id);
  }, []);

  const confirmDeleteTask = useCallback(() => {
    if (taskToDelete) {
      store.deleteTask(taskToDelete);
      toast.show('کار حذف شد.', { tone: 'info' });
    }
    setTaskToDelete(null);
  }, [taskToDelete, store, toast]);

  const taskPresetCourseId =
    taskTarget?.kind === 'newForCourse' ? taskTarget.courseId : undefined;
  const taskPresetProjectId =
    taskTarget?.kind === 'newForProject' ? taskTarget.projectId : undefined;

  const taskBeingDeleted = useMemo(
    () =>
      taskToDelete
        ? store.data.tasks.find((t) => t.id === taskToDelete) ?? null
        : null,
    [taskToDelete, store.data.tasks],
  );

  return (
    <div className={classes.shell}>
      <main className={classes.main} id="noir-main">
        {tab === 'home' ? (
          <Dashboard
            data={store.data}
            onNewTask={() => setTaskTarget({ kind: 'new' })}
            onOpenTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onToggleTask={handleToggleTask}
            onEditTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onDeleteTask={handleDeleteTask}
            onGoToFocus={() => handleChangeTab('focus')}
          />
        ) : null}

        {tab === 'university' ? (
          <University
            data={store.data}
            onNewCourse={() => setCourseTarget({ kind: 'new' })}
            onEditCourse={(id) => setCourseTarget({ kind: 'edit', id })}
            onDeleteCourse={store.deleteCourse}
            onNewTaskForCourse={(courseId) =>
              setTaskTarget({ kind: 'newForCourse', courseId })
            }
            onOpenTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onToggleTask={handleToggleTask}
            onEditTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onDeleteTask={handleDeleteTask}
          />
        ) : null}

        {tab === 'projects' ? (
          <Projects
            data={store.data}
            onNewProject={() => setProjectTarget({ kind: 'new' })}
            onEditProject={(id) => setProjectTarget({ kind: 'edit', id })}
            onDeleteProject={store.deleteProject}
            onNewTaskForProject={(projectId) =>
              setTaskTarget({ kind: 'newForProject', projectId })
            }
            onOpenTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onToggleTask={handleToggleTask}
            onEditTask={(id) => setTaskTarget({ kind: 'edit', id })}
            onDeleteTask={handleDeleteTask}
          />
        ) : null}

        {tab === 'focus' ? <Focus data={store.data} /> : null}
      </main>

      <BottomNav active={tab} onChange={handleChangeTab} />

      <TaskForm
        open={taskTarget !== null}
        task={editingTask}
        courses={store.data.courses}
        projects={store.data.projects}
        presetCourseId={taskPresetCourseId}
        presetProjectId={taskPresetProjectId}
        onSubmit={handleSubmitTask}
        onClose={() => setTaskTarget(null)}
      />

      <CourseForm
        open={courseTarget !== null}
        course={editingCourse}
        onSubmit={handleSubmitCourse}
        onClose={() => setCourseTarget(null)}
      />

      <ProjectForm
        open={projectTarget !== null}
        project={editingProject}
        onSubmit={handleSubmitProject}
        onClose={() => setProjectTarget(null)}
      />

      <ConfirmDialog
        open={taskToDelete !== null}
        title="حذف کار"
        confirmLabel="حذف کار"
        onCancel={() => setTaskToDelete(null)}
        onConfirm={confirmDeleteTask}
        message={
          taskBeingDeleted ? (
            <>
              کار «<strong>{taskBeingDeleted.title}</strong>» برای همیشه حذف
              می‌شود و قابل بازگردانی نیست.
            </>
          ) : null
        }
      />
    </div>
  );
}
