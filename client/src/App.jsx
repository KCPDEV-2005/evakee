import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Cursor from './components/Cursor';
import BootLoader from './components/BootLoader';
import TransitionOverlay, { TransitionProvider } from './components/TransitionOverlay';
import { PageTransitionProvider } from './components/PageTransition';
import DebugHUD from './components/DebugHUD';
import Home from './pages/Home';
import Works from './pages/Works';
import Contacts from './pages/Contacts';
import ProjectDetail from './pages/ProjectDetail';

const AboutUs = lazy(() => import('./pages/AboutUs'));

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

// Thin wrapper so we can pass slug as `key` and force a full remount on every
// project-to-project navigation.  Without this React reuses the same
// ProjectDetail instance and stale refs (isTransitioningRef, isFromWorksRef,
// lenisRef, pageRef opacity) carry over, causing blank pages and broken reveals.
function ProjectDetailRoute() {
  const { slug } = useParams();
  return <ProjectDetail key={slug} />;
}

function LangWrapper() {
  const { lang } = useParams();
  // Permanently lock to 'en' — redirect any non-'en' to '/en'
  if (lang !== 'en') {
    return <Navigate to="/en" replace />;
  }

  return (
    <PageTransitionProvider>
      <Layout currentLang={lang}>
        <Routes>
          <Route index element={<Home />} />
          <Route path="works" element={<Works />} />
          <Route
            path="about-us"
            element={
              <Suspense fallback={null}>
                <AboutUs />
              </Suspense>
            }
          />
          <Route path="studio" element={<Navigate to={`/${lang}/about-us`} replace />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="projects/:slug" element={<ProjectDetailRoute />} />
        </Routes>
      </Layout>
    </PageTransitionProvider>
  );
}

export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  // Dev-only helper logCanvases() printing size, className, parent, z-index, and data-scene on every route change
  React.useEffect(() => {
    const logCanvases = () => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      // console.log(`[logCanvases] route: ${location.pathname} (${canvases.length} canvas${canvases.length === 1 ? '' : 'es'})`);
      canvases.forEach((c, i) => {
        const style = window.getComputedStyle(c);
        // console.log(`  #${i + 1} scene: "${c.getAttribute('data-scene') || 'none'}"`, {
        //   size: `${c.width}x${c.height} (${c.clientWidth}x${c.clientHeight}px)`,
        //   className: c.className || '(no class)',
        //   parent: c.parentElement?.tagName?.toLowerCase() || '(no parent)',
        //   zIndex: style.zIndex,
        //   display: style.display,
        //   opacity: style.opacity,
        // });
      });
      window.__canvases = canvases;
    };

    window.logCanvases = logCanvases;
    // Log after current turn and after next frame to capture mounted canvases
    logCanvases();
    const rafId = requestAnimationFrame(() => {
      logCanvases();
    });
    return () => cancelAnimationFrame(rafId);
  }, [location.pathname]);

  // Toggle body class so index.css can restore the native cursor on admin pages
  // Also stop Lenis on admin routes so the window does not scroll the sidebar out of view
  React.useEffect(() => {
    document.body.classList.toggle('is-admin', isAdmin);
    document.documentElement.classList.toggle('is-admin', isAdmin);
  }, [isAdmin]);

  return (
    <TransitionProvider>
      {!isAdmin && <BootLoader />}
      {!isAdmin && <Cursor />}
      {!isAdmin && <TransitionOverlay />}
      <DebugHUD />
      <Routes>
        <Route path="/" element={<Navigate to="/en" replace />} />
        {/* Admin — lazy, isolated, no bootloader/nav/footer/cursor */}
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route path="/:lang/*" element={<LangWrapper />} />
        <Route path="*" element={<Navigate to="/en" replace />} />
      </Routes>
    </TransitionProvider>
  );
}
