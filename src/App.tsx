import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStoreProvider } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { LessonsListPage } from './pages/LessonsListPage';
import { LessonDetailPage } from './pages/LessonDetailPage';
import { KanjiPage } from './pages/KanjiPage';
import { QuizHubPage } from './pages/QuizHubPage';
import { ToolsPage } from './pages/ToolsPage';

export const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/materi" element={<LessonsListPage />} />
            <Route path="/materi/:lessonId" element={<LessonDetailPage />} />
            <Route path="/kanji" element={<KanjiPage />} />
            <Route path="/quiz" element={<QuizHubPage />} />
            <Route path="/alat" element={<ToolsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AppStoreProvider>
  );
};

export default App;
