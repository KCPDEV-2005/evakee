import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext.jsx';
import { ToastProvider } from './components.jsx';
import AdminLayout from './AdminLayout.jsx';
import './admin.css';

const LoginPage = lazy(() => import('./LoginPage.jsx'));
const ProjectsListPage = lazy(() => import('./ProjectsListPage.jsx'));
const ProjectFormPage = lazy(() => import('./ProjectFormPage.jsx'));
const InquiriesPage = lazy(() => import('./InquiriesPage.jsx'));

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="spinner" style={{ marginTop: '40vh' }} />;
  if (!user) return <Navigate to="/admin/login" replace />;
  return children;
}

function AdminRoutes() {
  return (
    <Suspense fallback={<div className="spinner" style={{ marginTop: '40vh' }} />}>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          path="*"
          element={
            <RequireAuth>
              <AdminLayout>
                <Routes>
                  <Route index element={<ProjectsListPage />} />
                  <Route path="projects/:id" element={<ProjectFormPage />} />
                  <Route path="inquiries" element={<InquiriesPage />} />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </Routes>
              </AdminLayout>
            </RequireAuth>
          }
        />
      </Routes>
    </Suspense>
  );
}

export default function AdminApp() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AdminRoutes />
      </ToastProvider>
    </AuthProvider>
  );
}

