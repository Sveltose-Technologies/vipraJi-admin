import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export const APP_SECTIONS = [
  { key: 'dashboard', label: 'Dashboard', group: 'Main', routes: ['/dashboard', '/'] },
  { key: 'users', label: 'Manage Users', group: 'Main', routes: ['/manage-users'] },
  { key: 'viprasaarthi_team', label: 'Viprasaarthi Team', group: 'Main', routes: ['/viprasaarthi-team'] },
  { key: 'notifications', label: 'Notifications', group: 'Main', routes: ['/manage-notifications'] },
  { key: 'welcome_screen', label: 'Welcome Screen', group: 'Pooja & Content', routes: ['/manage-welcome-screen'] },
  { key: 'spiritual_cards', label: 'Spiritual Cards', group: 'Pooja & Content', routes: ['/manage-spiritual-cards'] },
  {
    key: 'pooja',
    label: 'Manage Pooja',
    group: 'Pooja & Content',
    routes: ['/manage-pooja', '/manage-pooja-categories', '/manage-pooja-subcategories', '/manage-pooja-sub-categories'],
  },
  { key: 'pooja_samagri', label: 'Pooja Samagri', group: 'Pooja & Content', routes: ['/manage-pooja-samagri'] },
  {
    key: 'havan',
    label: 'Manage Hawan',
    group: 'Pooja & Content',
    routes: ['/manage-havan', '/manage-havan-categories', '/manage-havan-subcategories'],
  },
  {
    key: 'stotram',
    label: 'Manage Stotram',
    group: 'Pooja & Content',
    routes: ['/manage-stotram', '/manage-stotram-categories', '/manage-stotram-subcategories', '/manage-stotram-sub-categories'],
  },
  {
    key: 'aarti',
    label: 'Manage Aarti',
    group: 'Pooja & Content',
    routes: ['/manage-aarti', '/manage-aarti-categories', '/manage-aarti-subcategories', '/manage-aarti-sub-categories'],
  },
  { key: 'mandalam', label: 'Manage Mandalam', group: 'Pooja & Content', routes: ['/manage-mandalam'] },
  { key: 'sankalp', label: 'Manage Sankalp', group: 'Pooja & Content', routes: ['/manage-sankalp'] },
  { key: 'pushpanjali', label: 'Manage Pushpanjali', group: 'Pooja & Content', routes: ['/manage-pushpanjali'] },
  { key: 'prathna', label: 'Manage Prathna', group: 'Pooja & Content', routes: ['/manage-prathna'] },
  {
    key: 'yajman',
    label: 'Manage Yajman',
    group: 'Yajman',
    routes: ['/manage-yajman', '/manage-yajman-categories'],
  },
  { key: 'community', label: 'Manage Community', group: 'Community', routes: ['/manage-community'] },
  {
    key: 'subscriptions',
    label: 'Manage Subscriptions',
    group: 'Subscriptions & Billing',
    routes: ['/manage-subscriptions', '/manage-subscription-plans'],
  },
  {
    key: 'support_tickets',
    label: 'Support Tickets',
    group: 'System & Settings',
    routes: ['/manage-support-tickets', '/manage-support-ticket-categories'],
  },
  { key: 'profile', label: 'Update Profile', group: 'System & Settings', routes: ['/update-profile'] },
];

const buildFullPerms = () => {
  const perms = {};
  APP_SECTIONS.forEach((s) => {
    perms[s.key] = { view: true, create: true, edit: true, delete: true };
  });
  return perms;
};

const buildOperatorDefaultPerms = () => {
  const perms = {};
  APP_SECTIONS.forEach((s) => {
    const isRestricted = ['users', 'subscriptions', 'welcome_screen'].includes(s.key);
    perms[s.key] = {
      view: !isRestricted,
      create: !isRestricted,
      edit: !isRestricted,
      delete: false,
    };
  });
  return perms;
};

const buildContentEditorPerms = () => {
  const contentKeys = ['dashboard', 'spiritual_cards', 'pooja', 'pooja_samagri', 'havan', 'stotram', 'aarti', 'profile'];
  const perms = {};
  APP_SECTIONS.forEach((s) => {
    const allowed = contentKeys.includes(s.key);
    perms[s.key] = {
      view: allowed,
      create: allowed && s.key !== 'dashboard',
      edit: allowed && s.key !== 'dashboard',
      delete: false,
    };
  });
  return perms;
};

const DEFAULT_ROLES = [
  {
    id: 'admin',
    name: 'Admin',
    description: 'Full unrestricted access to all sections, settings, and role management.',
    isSystem: true,
    isAdmin: true,
    permissions: buildFullPerms(),
  },
  {
    id: 'operator',
    name: 'Operator',
    description: 'Standard operator with configurable section visibility and no delete privileges by default.',
    isSystem: true,
    isAdmin: false,
    permissions: buildOperatorDefaultPerms(),
  },
  {
    id: 'content_editor',
    name: 'Content Editor',
    description: 'Access limited to Pooja, Hawan, Stotram, Aarti, and Spiritual Cards.',
    isSystem: false,
    isAdmin: false,
    permissions: buildContentEditorPerms(),
  },
];

const STORAGE_KEY = 'vipra_rbac_config_v1';

const loadInitialConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.roles) && parsed.roles.length > 0) {
        return {
          roles: parsed.roles,
          userRoleMap: parsed.userRoleMap || {},
        };
      }
    }
  } catch {
    // Fallback to defaults
  }
  return {
    roles: DEFAULT_ROLES,
    userRoleMap: {},
  };
};

const getLoggedInUser = () => {
  try {
    const raw = localStorage.getItem('adminUser');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data || parsed?.user || parsed || null;
  } catch {
    return null;
  }
};

const PermissionsContext = createContext(null);

export const PermissionsProvider = ({ children }) => {
  const [config, setConfig] = useState(loadInitialConfig);
  const [currentUser, setCurrentUser] = useState(getLoggedInUser);

  // Persist config changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  // Listen for login/logout or cross-tab updates
  useEffect(() => {
    const handleStorage = () => {
      setCurrentUser(getLoggedInUser());
      setConfig(loadInitialConfig());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const refreshCurrentUser = useCallback(() => {
    setCurrentUser(getLoggedInUser());
  }, []);

  // Determine effective role for logged-in user
  const effectiveRole = useMemo(() => {
    const userId = currentUser?._id || currentUser?.id;
    const assignedRoleId = userId ? config.userRoleMap[userId] : null;
    if (assignedRoleId) {
      const found = config.roles.find((r) => r.id === assignedRoleId);
      if (found) return found;
    }
    const rawRole = (currentUser?.role || 'admin').toLowerCase();
    if (rawRole === 'admin') {
      return config.roles.find((r) => r.id === 'admin') || DEFAULT_ROLES[0];
    }
    return (
      config.roles.find((r) => r.id === rawRole) ||
      config.roles.find((r) => r.id === 'operator') ||
      DEFAULT_ROLES[1]
    );
  }, [currentUser, config]);

  const isAdmin = Boolean(effectiveRole?.isAdmin || effectiveRole?.id === 'admin');

  const hasPermission = useCallback(
    (sectionKey, action = 'view') => {
      if (isAdmin) return true;
      if (sectionKey === 'roles_permissions') return false;
      const perm = effectiveRole?.permissions?.[sectionKey];
      if (!perm) return false;
      if (action === 'view') return Boolean(perm.view);
      return Boolean(perm.view) && Boolean(perm[action]);
    },
    [isAdmin, effectiveRole]
  );

  const getSectionForPath = useCallback((pathname) => {
    if (pathname === '/roles-permissions') return { key: 'roles_permissions', label: 'Roles & Permissions' };
    return (
      APP_SECTIONS.find((sec) =>
        sec.routes.some((r) => (r === '/' ? pathname === '/' : pathname.startsWith(r)))
      ) || null
    );
  }, []);

  const canAccessRoute = useCallback(
    (pathname) => {
      if (isAdmin) return true;
      if (pathname.startsWith('/roles-permissions')) return false;
      const section = getSectionForPath(pathname);
      if (!section) return true;
      return hasPermission(section.key, 'view');
    },
    [isAdmin, getSectionForPath, hasPermission]
  );

  const firstAllowedRoute = useMemo(() => {
    if (isAdmin) return '/dashboard';
    const first = APP_SECTIONS.find((s) => hasPermission(s.key, 'view'));
    return first?.routes?.[0] || '/update-profile';
  }, [isAdmin, hasPermission]);

  // Admin mutation helpers
  const updateRolePermission = useCallback((roleId, sectionKey, action, value) => {
    setConfig((prev) => ({
      ...prev,
      roles: prev.roles.map((role) => {
        if (role.id !== roleId || role.isAdmin) return role;
        const currentSec = role.permissions?.[sectionKey] || {
          view: false,
          create: false,
          edit: false,
          delete: false,
        };
        const updatedSec = { ...currentSec, [action]: value };
        // If view is turned off, disable create/edit/delete as well
        if (action === 'view' && !value) {
          updatedSec.create = false;
          updatedSec.edit = false;
          updatedSec.delete = false;
        }
        // If create/edit/delete is turned on, ensure view is on
        if (action !== 'view' && value) {
          updatedSec.view = true;
        }
        return {
          ...role,
          permissions: {
            ...role.permissions,
            [sectionKey]: updatedSec,
          },
        };
      }),
    }));
  }, []);

  const setAllPermissionsForRole = useCallback((roleId, allow) => {
    setConfig((prev) => ({
      ...prev,
      roles: prev.roles.map((role) => {
        if (role.id !== roleId || role.isAdmin) return role;
        const nextPerms = {};
        APP_SECTIONS.forEach((s) => {
          nextPerms[s.key] = {
            view: allow,
            create: allow,
            edit: allow,
            delete: allow,
          };
        });
        return { ...role, permissions: nextPerms };
      }),
    }));
  }, []);

  const createRole = useCallback((name, description = '') => {
    const id = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (!id) return null;
    setConfig((prev) => {
      if (prev.roles.some((r) => r.id === id)) return prev;
      return {
        ...prev,
        roles: [
          ...prev.roles,
          {
            id,
            name: name.trim(),
            description: description.trim() || 'Custom operator role',
            isSystem: false,
            isAdmin: false,
            permissions: buildOperatorDefaultPerms(),
          },
        ],
      };
    });
    return id;
  }, []);

  const deleteRole = useCallback((roleId) => {
    setConfig((prev) => {
      const target = prev.roles.find((r) => r.id === roleId);
      if (!target || target.isSystem) return prev;
      const nextMap = { ...prev.userRoleMap };
      Object.keys(nextMap).forEach((uid) => {
        if (nextMap[uid] === roleId) delete nextMap[uid];
      });
      return {
        roles: prev.roles.filter((r) => r.id !== roleId),
        userRoleMap: nextMap,
      };
    });
  }, []);

  const assignUserRole = useCallback((userId, roleId) => {
    if (!userId) return;
    setConfig((prev) => {
      const nextMap = { ...prev.userRoleMap };
      if (!roleId) {
        delete nextMap[userId];
      } else {
        nextMap[userId] = roleId;
      }
      return { ...prev, userRoleMap: nextMap };
    });
  }, []);

  return (
    <PermissionsContext.Provider
      value={{
        roles: config.roles,
        userRoleMap: config.userRoleMap,
        currentUser,
        effectiveRole,
        isAdmin,
        hasPermission,
        getSectionForPath,
        canAccessRoute,
        firstAllowedRoute,
        refreshCurrentUser,
        updateRolePermission,
        setAllPermissionsForRole,
        createRole,
        deleteRole,
        assignUserRole,
      }}
    >
      {children}
    </PermissionsContext.Provider>
  );
};

export const usePermissions = () => {
  const ctx = useContext(PermissionsContext);
  if (!ctx) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return ctx;
};
