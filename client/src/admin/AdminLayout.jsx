import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <div className="adm-sidebar-logo">EVA<span>KEE</span></div>
        <nav>
          <NavLink
            to="/admin"
            end
            className={({ isActive }) => `adm-sidebar-link${isActive ? ' active' : ''}`}
          >
            <span>◈</span> Projects
          </NavLink>
          <NavLink
            to="/admin/inquiries"
            className={({ isActive }) => `adm-sidebar-link${isActive ? ' active' : ''}`}
          >
            <span>✉</span> Inquiries
          </NavLink>
          <a
            href="/en"
            target="_blank"
            rel="noreferrer"
            className="adm-sidebar-link"
          >
            <span>↗</span> View site
          </a>
        </nav>
        <div className="adm-sidebar-bottom">
          <div className="adm-sidebar-user">{user?.email}</div>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout} style={{ width: '100%' }}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}

