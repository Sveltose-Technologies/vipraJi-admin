import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MdLock } from 'react-icons/md';
import { usePermissions } from '../contexts/PermissionsContext';

const AdminLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(() => {
    try {
      return localStorage.getItem('sidebar_pinned') === 'true';
    } catch {
      return false;
    }
  });
  const location = useLocation();
  const navigate = useNavigate();
  const {
    canAccessRoute,
    firstAllowedRoute,
    refreshCurrentUser,
    getSectionForPath,
    hasPermission,
  } = usePermissions();

  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);
  const togglePin = () => {
    setIsSidebarPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_pinned', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Sync user role on mount & close mobile sidebar on route change
  useEffect(() => {
    refreshCurrentUser();
    if (window.innerWidth <= 1024) {
      setIsSidebarOpen(false);
    }
  }, [location.pathname, refreshCurrentUser]);

  const allowed = canAccessRoute(location.pathname);
  const activeSection = getSectionForPath(location.pathname);
  const canCreate = activeSection ? hasPermission(activeSection.key, 'create') : true;
  const canEdit = activeSection ? hasPermission(activeSection.key, 'edit') : true;
  const canDelete = activeSection ? hasPermission(activeSection.key, 'delete') : true;

  return (
    <div className={`admin-layout ${isSidebarPinned ? 'sidebar-pinned' : ''}`}>
      {isSidebarOpen && <div className="sidebar-overlay" onClick={toggleSidebar}></div>}
      <Sidebar
        isOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isPinned={isSidebarPinned}
        togglePin={togglePin}
      />
      <div className="main-content">
        <Header toggleSidebar={toggleSidebar} isPinned={isSidebarPinned} togglePin={togglePin} />
        <main
          className="page-content"
          data-rbac-create={canCreate ? 'true' : 'false'}
          data-rbac-edit={canEdit ? 'true' : 'false'}
          data-rbac-delete={canDelete ? 'true' : 'false'}
        >
          {allowed ? (
            <Outlet />
          ) : (
            <div
              className="glass-panel animate-fade-in"
              style={{
                maxWidth: 480,
                margin: '3rem auto',
                padding: '2.25rem',
                textAlign: 'center',
              }}
            >
              <MdLock size={46} color="var(--error-color)" style={{ marginBottom: '0.75rem' }} />
              <h2 style={{ marginBottom: '0.35rem' }}>Access Restricted</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: '1.2rem' }}>
                You do not have permission to view this section. Please contact your Administrator.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(firstAllowedRoute)}
              >
                Go to Permitted Section
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
