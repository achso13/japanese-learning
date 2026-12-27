import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AppStoreProvider, useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { LessonsListPage } from './pages/LessonsListPage';
import { LessonDetailPage } from './pages/LessonDetailPage';
import { KanjiPage } from './pages/KanjiPage';
import { QuizHubPage } from './pages/QuizHubPage';
import { ToolsPage } from './pages/ToolsPage';
import { PAGE_TRANSITION } from './lib/motionPresets';

const AnimatedRoutes: React.FC = () => {
  const { state } = useAppStore();
  const location = useLocation();

  return (
    <MotionConfig reducedMotion={state.settings.reducedMotion ? 'always' : 'user'}>
      <AppShell>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={PAGE_TRANSITION.initial}
            animate={PAGE_TRANSITION.animate}
            exit={PAGE_TRANSITION.exit}
            transition={PAGE_TRANSITION.transition}
          >
            <Routes location={location}>
              <Route path="/" element={<HomePage />} />
              <Route path="/materi" element={<LessonsListPage />} />
              <Route path="/materi/:lessonId" element={<LessonDetailPage />} />
              <Route path="/kanji" element={<KanjiPage />} />
              <Route path="/quiz" element={<QuizHubPage />} />
              <Route path="/alat" element={<ToolsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </MotionConfig>
  );
};

export const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <BrowserRouter>
        <AnimatedRoutes />
      </BrowserRouter>
    </AppStoreProvider>
  );
};

export default App;
