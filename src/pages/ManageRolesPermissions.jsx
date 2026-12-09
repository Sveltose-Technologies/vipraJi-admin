import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  MdAdminPanelSettings,
  MdAdd,
  MdDeleteOutline,
  MdLock,
  MdVisibility,
  MdVisibilityOff,
  MdCheckCircle,
  MdGroup,
  MdSecurity,
  MdClose,
  MdSearch,
} from 'react-icons/md';
import { getAllUsers } from '../api/auth';
import { APP_SECTIONS, usePermissions } from '../contexts/PermissionsContext';
import { useConfirmModal } from '../contexts/ConfirmModalContext';

const idOf = (u) => u?._id || u?.id || '';

const ManageRolesPermissions = () => {
  const { showConfirm } = useConfirmModal();
  const {
    roles,
    userRoleMap,
    isAdmin,
    updateRolePermission,
    setAllPermissionsForRole,
    createRole,
    deleteRole,
    assignUserRole,
  } = usePermissions();

  const [activeTab, setActiveTab] = useState('matrix'); // 'matrix' | 'operators'
  const [selectedRoleId, setSelectedRoleId] = useState('operator');
  const [operatorSearch, setOperatorSearch] = useState('');

  // New Role Modal
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const { data: rawUsers } = useQuery({
    queryKey: ['users'],
    queryFn: getAllUsers,
    enabled: isAdmin,
  });

  const allUsers = useMemo(() => {
    const list =
      rawUsers?.data ||
      rawUsers?.auths ||
      rawUsers?.users ||
      (Array.isArray(rawUsers) ? rawUsers : []);
    return Array.isArray(list) ? list : [];
  }, [rawUsers]);

  const filteredOperators = useMemo(() => {
    const q = operatorSearch.trim().toLowerCase();
    // Show admins & any user with an assigned operator/custom role first
    const sorted = [...allUsers].sort((a, b) => {
      const aAdmin = (a.role || '').toLowerCase() === 'admin' ? 0 : 1;
      const bAdmin = (b.role || '').toLowerCase() === 'admin' ? 0 : 1;
      return aAdmin - bAdmin;
    });
    if (!q) return sorted;
    return sorted.filter(
      (u) =>
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.mobileNumber || '').toLowerCase().includes(q)
    );
  }, [allUsers, operatorSearch]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0],
    [roles, selectedRoleId]
  );

  if (!isAdmin) {
    return (
      <div className="page-content animate-fade-in">
        <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: 480, margin: '3rem auto' }}>
          <MdLock size={46} color="var(--error-color)" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ marginBottom: '0.35rem' }}>Admin Access Required</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            Only Administrators can configure Roles and Permissions.
          </p>
        </div>
      </div>
    );
  }

  const handleCreateRole = (e) => {
    e.preventDefault();
    if (!newRoleName.trim()) {
      toast.error('Please enter a role name');
      return;
    }
    const createdId = createRole(newRoleName, newRoleDesc);
    if (!createdId) {
      toast.error('Invalid role name');
      return;
    }
    setSelectedRoleId(createdId);
    setNewRoleName('');
    setNewRoleDesc('');
    setIsRoleModalOpen(false);
    toast.success(`Role "${newRoleName.trim()}" created`);
  };

  const countVisibleSections = (role) => {
    if (!role) return 0;
    if (role.isAdmin) return APP_SECTIONS.length;
    return APP_SECTIONS.filter((s) => role.permissions?.[s.key]?.view).length;
  };

  return (
    <div className="page-content animate-fade-in">
      {/* Header */}
      <div className="compact-header" style={{ marginBottom: '0.85rem' }}>
        <div>
          <h1
            style={{
              fontSize: '1.15rem',
              margin: 0,
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <MdAdminPanelSettings size={22} color="var(--primary-color)" />
            Roles &amp; Permissions
          </h1>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
            Control which sections operators can see and limit their actions across the web app
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIsRoleModalOpen(true)}
        >
          <MdAdd size={16} /> Create Role
        </button>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          marginBottom: '0.9rem',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          style={{
            padding: '0.48rem 0.95rem',
            background: 'none',
            border: 'none',
            borderBottom:
              activeTab === 'matrix'
                ? '2px solid var(--primary-color)'
                : '2px solid transparent',
            color:
              activeTab === 'matrix'
                ? 'var(--primary-color)'
                : 'var(--text-secondary)',
            fontWeight: activeTab === 'matrix' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.85rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <MdSecurity size={16} /> Role Permissions Matrix ({roles.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('operators')}
          style={{
            padding: '0.48rem 0.95rem',
            background: 'none',
            border: 'none',
            borderBottom:
              activeTab === 'operators'
                ? '2px solid var(--primary-color)'
                : '2px solid transparent',
            color:
              activeTab === 'operators'
                ? 'var(--primary-color)'
                : 'var(--text-secondary)',
            fontWeight: activeTab === 'operators' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.85rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <MdGroup size={16} /> Assign Operator Roles
        </button>
      </div>

      {activeTab === 'matrix' ? (
        <>
          {/* Role Selector Pills */}
          <div
            className="glass-panel"
            style={{
              padding: '0.75rem 0.95rem',
              marginBottom: '0.9rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
              {roles.map((role) => {
                const isSelected = role.id === selectedRole?.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`compact-stat-pill clickable ${isSelected ? 'active-primary' : ''}`}
                    style={{
                      padding: '0.35rem 0.75rem',
                      fontWeight: isSelected ? 700 : 500,
                    }}
                  >
                    {role.isAdmin && <MdLock size={13} color="var(--primary-color)" />}
                    <span>{role.name}</span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        color: 'var(--text-secondary)',
                        marginLeft: '0.2rem',
                      }}
                    >
                      ({countVisibleSections(role)}/{APP_SECTIONS.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedRole && !selectedRole.isAdmin && (
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-outline-action"
                  style={{ fontSize: '0.74rem', padding: '0.28rem 0.6rem' }}
                  onClick={() => {
                    setAllPermissionsForRole(selectedRole.id, true);
                    toast.success(`Granted full section access to ${selectedRole.name}`);
                  }}
                >
                  Allow All
                </button>
                <button
                  type="button"
                  className="btn-outline-action"
                  style={{ fontSize: '0.74rem', padding: '0.28rem 0.6rem' }}
                  onClick={() => {
                    setAllPermissionsForRole(selectedRole.id, false);
                    toast.success(`Cleared permissions for ${selectedRole.name}`);
                  }}
                >
                  Hide All
                </button>
                {!selectedRole.isSystem && (
                  <button
                    type="button"
                    className="btn-icon-sm delete"
                    title="Delete Role"
                    onClick={() =>
                      showConfirm({
                        title: 'Delete Role?',
                        message: `Are you sure you want to delete role "${selectedRole.name}"?`,
                        confirmText: 'Delete',
                        onConfirm: () => {
                          deleteRole(selectedRole.id);
                          setSelectedRoleId('operator');
                          toast.success('Role deleted');
                        },
                      })
                    }
                  >
                    <MdDeleteOutline size={16} />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Role Info Banner */}
          {selectedRole && (
            <div
              className="glass-panel"
              style={{
                padding: '0.65rem 0.95rem',
                marginBottom: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  {selectedRole.name}
                </strong>
                <span style={{ marginLeft: '0.5rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {selectedRole.description}
                </span>
              </div>
              {selectedRole.isAdmin && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    color: '#059669',
                    background: 'rgba(16, 185, 129, 0.12)',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <MdCheckCircle size={14} /> Full Admin Privileges (Always Enabled)
                </span>
              )}
            </div>
          )}

          {/* Permissions Matrix Table */}
          <div className="clean-table-wrap">
            <div className="clean-table-header">
              <span className="clean-table-count">
                Section visibility &amp; action limits for <strong>{selectedRole?.name}</strong>
              </span>
            </div>
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Group</th>
                  <th style={{ textAlign: 'center' }}>Visible (View)</th>
                  <th style={{ textAlign: 'center' }}>Create</th>
                  <th style={{ textAlign: 'center' }}>Edit</th>
                  <th style={{ textAlign: 'center' }}>Delete</th>
                </tr>
              </thead>
              <tbody>
                {APP_SECTIONS.map((sec) => {
                  const perm = selectedRole?.isAdmin
                    ? { view: true, create: true, edit: true, delete: true }
                    : selectedRole?.permissions?.[sec.key] || {
                        view: false,
                        create: false,
                        edit: false,
                        delete: false,
                      };
                  const locked = Boolean(selectedRole?.isAdmin);
                  return (
                    <tr key={sec.key}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          {perm.view ? (
                            <MdVisibility size={15} color="#059669" />
                          ) : (
                            <MdVisibilityOff size={15} color="#94A3B8" />
                          )}
                          <span>{sec.label}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {sec.group}
                      </td>
                      {['view', 'create', 'edit', 'delete'].map((action) => (
                        <td key={action} style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(perm[action])}
                            disabled={locked || (action !== 'view' && !perm.view)}
                            onChange={(e) =>
                              updateRolePermission(
                                selectedRole.id,
                                sec.key,
                                action,
                                e.target.checked
                              )
                            }
                            style={{ width: 16, height: 16, cursor: locked ? 'not-allowed' : 'pointer' }}
                            aria-label={`${sec.label} ${action}`}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* TAB 2: ASSIGN OPERATOR ROLES */
        <>
          <div className="compact-controls-bar" style={{ marginBottom: '0.75rem' }}>
            <div className="compact-search-wrap" style={{ maxWidth: '300px' }}>
              <MdSearch size={16} className="compact-search-icon" />
              <input
                type="search"
                className="compact-search-input"
                placeholder="Search team or user by name, email..."
                value={operatorSearch}
                onChange={(e) => setOperatorSearch(e.target.value)}
              />
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Assign a restricted role to any operator to hide sections and limit actions immediately.
            </div>
          </div>

          <div className="clean-table-wrap">
            <div className="clean-table-header">
              <span className="clean-table-count">
                Showing <strong>{filteredOperators.length}</strong> accounts
              </span>
            </div>
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email / Phone</th>
                  <th>Account Role</th>
                  <th>Assigned Access Role</th>
                  <th>Visible Sections</th>
                </tr>
              </thead>
              <tbody>
                {filteredOperators.map((u) => {
                  const uid = idOf(u);
                  const assignedId = userRoleMap[uid] || '';
                  const effectiveId =
                    assignedId ||
                    ((u.role || '').toLowerCase() === 'admin' ? 'admin' : 'operator');
                  const effRole = roles.find((r) => r.id === effectiveId) || roles[1];
                  const visibleCount = countVisibleSections(effRole);
                  return (
                    <tr key={uid}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {u.displayName || u.fullName || 'Unnamed'}
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {u.email || u.mobileNumber || '—'}
                      </td>
                      <td>
                        <span className="user-role-badge" style={{ fontSize: '0.72rem' }}>
                          {u.role || 'user'}
                        </span>
                      </td>
                      <td>
                        <select
                          className="compact-filter-select"
                          value={assignedId || effectiveId}
                          onChange={(e) => {
                            assignUserRole(uid, e.target.value);
                            const rName = roles.find((r) => r.id === e.target.value)?.name || e.target.value;
                            toast.success(`Assigned "${rName}" to ${u.displayName || u.fullName || u.email}`);
                          }}
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <strong>{visibleCount}</strong> / {APP_SECTIONS.length} sections
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create Role Modal */}
      {isRoleModalOpen && (
        <div className="modal-overlay" onClick={() => setIsRoleModalOpen(false)}>
          <div
            className="modal-content glass-panel animate-fade-in"
            style={{ maxWidth: '440px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">Create Operator Role</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsRoleModalOpen(false)}
              >
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateRole}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="input-group">
                  <label className="input-label">Role Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="e.g. Support Operator"
                    required
                    autoFocus
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={2}
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                    placeholder="Describe what this operator role can access..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setIsRoleModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageRolesPermissions;
