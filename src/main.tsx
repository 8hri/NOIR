import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Subset-scoped imports only: Persian UI text needs Vazirmatn's `arabic`
// subset (and `latin` for stray Latin punctuation), Latin UI/numerals need
// Inter's `latin` subset. Skipping latin-ext / cyrillic / greek / vietnamese
// keeps the precache small without changing how anything renders.
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-500.css';
import '@fontsource/vazirmatn/arabic-600.css';
import '@fontsource/vazirmatn/arabic-700.css';
import '@fontsource/vazirmatn/arabic-800.css';
import '@fontsource/vazirmatn/latin-400.css';
import '@fontsource/vazirmatn/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';

import '@/styles/tokens.css';
import '@/styles/base.css';
import { AppShell } from '@/app/AppShell';
import { ToastProvider } from '@/components/Toast';

const container = document.getElementById('root');
if (!container) {
  throw new Error('عنصر #root پیدا نشد.');
}

createRoot(container).render(
  <StrictMode>
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  </StrictMode>,
);
