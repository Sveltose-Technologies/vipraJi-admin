import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  MdAdd,
  MdEdit,
  MdDeleteOutline,
  MdClose,
  MdSave,
  MdSearch,
  MdLocalFireDepartment,
  MdVisibility,
  MdViewList,
  MdGridView,
  MdCategory,
  MdAccountTree,
  MdCheckCircle,
  MdCancel,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import RichTextEditor from '../components/RichTextEditor';
import {
  getAllHavanCategories,
  createHavanCategory,
} from '../api/havanCategory';
import {
  getAllHavanSubCategories,
  getHavanSubCategoryTree,
  createHavanSubCategory,
} from '../api/havanSubCategory';
import {
  getAllHavanContent,
  getHavanContentById,
  createHavanContent,
  updateHavanContent,
  updateHavanContentStatus,
  deleteHavanContent,
} from '../api/havanContent';

const INITIAL_FORM = {
  categoryId: '',
  subcategoryId: '',
  title: '',
  subtitle: '',
  description: '',
  completeContent: '',
  isActive: true,
};

const idOf = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  return val._id || val.id || '';
};

const stripHtml = (html) => {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
};

const flattenSubCategoryTree = (nodes, depth = 0, parentPath = []) => {
  let out = [];
  if (!Array.isArray(nodes)) return out;
  for (const n of nodes) {
    const label = n.name || n.subCategoryName || 'Untitled';
    const p = [...parentPath, label];
    const level = n.level || depth + 1;
    const hasChildren = Array.isArray(n.children) && n.children.length > 0;
    const isLeaf = !hasChildren;

    out.push({
      ...n,
      depth,
      level,
      isLeaf,
      childrenCount: hasChildren ? n.children.length : 0,
      path: p,
      pathString: p.join(' › '),
    });
    if (hasChildren) {
      out = out.concat(flattenSubCategoryTree(n.children, depth + 1, p));
    }
  }
  return out;
};

const ManageHavan = () => {
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // Default list view

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formState, setFormState] = useState(INITIAL_FORM);
  const [viewingId, setViewingId] = useState(null);

  // Quick-add modals
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [subCatModalOpen, setSubCatModalOpen] = useState(false);
  const [newSubCatName, setNewSubCatName] = useState('');
  const [newSubCatParentId, setNewSubCatParentId] = useState('');

  // Queries
  const { data: rawCategories = [] } = useQuery({
    queryKey: ['havanCategories'],
    queryFn: () => getAllHavanCategories({ limit: 500 }),
  });

  const { data: rawSubCategories = [] } = useQuery({
    queryKey: ['havanSubCategoryTreeAll'],
    queryFn: async () => {
      try {
        const res = await getHavanSubCategoryTree();
        const list = Array.isArray(res) ? res : res?.data || res?.tree || [];
        if (list.length > 0) return list;
      } catch {
        // Fallback to flat list
      }
      return getAllHavanSubCategories({ limit: 1000 });
    },
  });

  const { data: rawHavans = [], isLoading: isLoadingHavans } = useQuery({
    queryKey: ['havanContent'],
    queryFn: () => getAllHavanContent({ limit: 500 }),
  });

  const { data: rawViewDetail, isLoading: isLoadingView } = useQuery({
    queryKey: ['havanContentDetail', viewingId],
    queryFn: () => getHavanContentById(viewingId),
    enabled: Boolean(viewingId),
  });

  const { data: rawEditDetail } = useQuery({
    queryKey: ['havanContentDetail', editingId],
    queryFn: () => getHavanContentById(editingId),
    enabled: Boolean(editingId) && isFormOpen,
  });

  useEffect(() => {
    if (!isFormOpen || !editingId || !rawEditDetail) return;
    const detail = rawEditDetail?.data || rawEditDetail;
    if (!detail || !idOf(detail)) return;
    setFormState({
      categoryId: idOf(detail.categoryId),
      subcategoryId: idOf(detail.subcategoryId || detail.subCategoryId),
      title: detail.title || '',
      subtitle: detail.subtitle || '',
      description: detail.description || '',
      completeContent: detail.completeContent || '',
      isActive: detail.isActive !== undefined ? Boolean(detail.isActive) : true,
    });
  }, [rawEditDetail, editingId, isFormOpen]);

  const categories = useMemo(
    () =>
      Array.isArray(rawCategories)
        ? rawCategories
        : rawCategories?.data || rawCategories?.categories || [],
    [rawCategories]
  );

  const subCategories = useMemo(
    () =>
      Array.isArray(rawSubCategories)
        ? rawSubCategories
        : rawSubCategories?.data || rawSubCategories?.subcategories || rawSubCategories?.tree || [],
    [rawSubCategories]
  );

  const allSubCategoriesFlat = useMemo(
    () => flattenSubCategoryTree(subCategories),
    [subCategories]
  );

  const havans = useMemo(
    () =>
      Array.isArray(rawHavans)
        ? rawHavans
        : rawHavans?.data || rawHavans?.contents || rawHavans?.havans || [],
    [rawHavans]
  );

  const orderedSubCategories = useMemo(() => {
    if (!formState.categoryId) return [];
    const subsInCat = subCategories.filter(
      (sub) => String(idOf(sub.categoryId)) === String(formState.categoryId)
    );

    const hasPrebuiltChildren = subsInCat.some(
      (s) => Array.isArray(s.children) && s.children.length > 0
    );

    if (hasPrebuiltChildren) {
      const roots = subsInCat.filter((s) => {
        const pId = s.parentSubcategoryId
          ? idOf(s.parentSubcategoryId)
          : s.parentSubCategoryId
          ? idOf(s.parentSubCategoryId)
          : s.parentId
          ? idOf(s.parentId)
          : null;
        return !pId;
      });
      return flattenSubCategoryTree(roots.length > 0 ? roots : subsInCat);
    }

    const map = new Map();
    subsInCat.forEach((s) => map.set(String(idOf(s)), { ...s, children: [] }));
    const roots = [];
    subsInCat.forEach((s) => {
      const pId = s.parentSubcategoryId
        ? String(idOf(s.parentSubcategoryId))
        : s.parentSubCategoryId
        ? String(idOf(s.parentSubCategoryId))
        : s.parentId
        ? String(idOf(s.parentId))
        : null;
      const cur = map.get(String(idOf(s)));
      if (pId && map.has(pId)) {
        map.get(pId).children.push(cur);
      } else {
        roots.push(cur);
      }
    });
    return flattenSubCategoryTree(roots);
  }, [subCategories, formState.categoryId]);

  const selectedSubCategoryObj = useMemo(() => {
    if (!formState.subcategoryId) return null;
    return (
      orderedSubCategories.find(
        (s) => String(idOf(s)) === String(formState.subcategoryId)
      ) || null
    );
  }, [orderedSubCategories, formState.subcategoryId]);

  const filteredHavans = useMemo(() => {
    return havans.filter((item) => {
      if (filterCategory !== 'all' && String(idOf(item.categoryId)) !== String(filterCategory)) {
        return false;
      }
      const isActive = item.isActive !== undefined ? Boolean(item.isActive) : true;
      if (filterStatus === 'active' && !isActive) return false;
      if (filterStatus === 'inactive' && isActive) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const title = (item.title || '').toLowerCase();
        const subtitle = (item.subtitle || '').toLowerCase();
        const desc = (item.description || '').toLowerCase();
        const rich = stripHtml(item.completeContent).toLowerCase();
        return (
          title.includes(q) ||
          subtitle.includes(q) ||
          desc.includes(q) ||
          rich.includes(q)
        );
      }
      return true;
    });
  }, [havans, filterCategory, filterStatus, searchQuery]);

  const stats = useMemo(() => {
    const total = havans.length;
    const active = havans.filter((h) => (h.isActive !== undefined ? Boolean(h.isActive) : true)).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [havans]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: createHavanContent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanContent'] });
      toast.success('Hawan content created successfully');
      closeFormModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create Hawan content'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateHavanContent(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanContent'] });
      if (editingId) queryClient.invalidateQueries({ queryKey: ['havanContentDetail', editingId] });
      toast.success('Hawan content updated successfully');
      closeFormModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update Hawan content'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateHavanContentStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanContent'] });
      toast.success('Hawan status updated');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update status'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteHavanContent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanContent'] });
      toast.success('Hawan content deleted');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete Hawan content'),
  });

  const openCreateModal = () => {
    setEditingId(null);
    setFormState({
      ...INITIAL_FORM,
      categoryId: filterCategory !== 'all' ? filterCategory : idOf(categories[0]) || '',
    });
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    const id = idOf(item);
    setEditingId(id);
    setFormState({
      categoryId: idOf(item.categoryId),
      subcategoryId: idOf(item.subcategoryId || item.subCategoryId),
      title: item.title || '',
      subtitle: item.subtitle || '',
      description: item.description || '',
      completeContent: item.completeContent || '',
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
    });
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setFormState(INITIAL_FORM);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formState.categoryId) {
      toast.error('Please select a Hawan category');
      return;
    }
    if (orderedSubCategories.length > 0 && !formState.subcategoryId) {
      toast.error('Please select the final subcategory');
      return;
    }
    if (selectedSubCategoryObj && !selectedSubCategoryObj.isLeaf) {
      toast.error(
        `"${selectedSubCategoryObj.name || selectedSubCategoryObj.subCategoryName}" has nested subcategories. Please select a final leaf subcategory.`
      );
      return;
    }
    if (!formState.title.trim()) {
      toast.error('Please enter a Hawan title');
      return;
    }

    const payload = {
      categoryId: formState.categoryId,
      subcategoryId: formState.subcategoryId || null,
      title: formState.title.trim(),
      subtitle: formState.subtitle.trim(),
      description: formState.description.trim(),
      completeContent: formState.completeContent || '',
      isActive: Boolean(formState.isActive),
    };

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const getCategoryName = (catVal) => {
    if (!catVal) return '—';
    if (typeof catVal === 'object') return catVal.name || catVal.categoryName || '—';
    const found = categories.find((c) => String(idOf(c)) === String(catVal));
    return found ? found.name || found.categoryName : '—';
  };

  const getSubCategoryPath = (subVal) => {
    if (!subVal) return '—';
    const sid = idOf(subVal);
    const match = allSubCategoriesFlat.find((s) => String(idOf(s)) === String(sid));
    if (match) return match.pathString;
    if (typeof subVal === 'object') return subVal.name || subVal.subCategoryName || '—';
    return '—';
  };

  const viewedHavan = useMemo(() => {
    if (!viewingId) return null;
    if (rawViewDetail) return rawViewDetail?.data || rawViewDetail;
    return havans.find((h) => String(idOf(h)) === String(viewingId)) || null;
  }, [viewingId, rawViewDetail, havans]);

  return (
    <div className="page-content animate-fade-in">
      {/* Compact Header */}
      <div className="compact-header" style={{ marginBottom: '0.8rem' }}>
        <div>
          <h1 style={{ fontSize: '1.15rem', margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MdLocalFireDepartment size={20} color="var(--primary-color)" />
            Manage Hawan Library
          </h1>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
            Create and manage Hawan rituals, mantras, and complete vidhi guides
          </p>
        </div>

        <div className="compact-header-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="exec-pill-btn amber"
            onClick={() => navigate('/manage-havan-categories')}
          >
            <span className="exec-pill-btn-icon">
              <MdCategory size={14} />
            </span>
            <span>Categories</span>
          </button>
          <button
            type="button"
            className="exec-pill-btn indigo"
            onClick={() => navigate('/manage-havan-subcategories')}
          >
            <span className="exec-pill-btn-icon">
              <MdAccountTree size={14} />
            </span>
            <span>Subcategories</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <MdAdd size={16} /> Add Hawan
          </button>
        </div>
      </div>

      {/* Stat Pills + Filter Toolbar */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <button
            type="button"
            className={`compact-stat-pill clickable ${filterStatus === 'all' ? 'active-primary' : ''}`}
            onClick={() => setFilterStatus('all')}
          >
            <span className="compact-stat-pill-label">Total</span>
            <strong className="compact-stat-pill-val">{stats.total}</strong>
          </button>
          <button
            type="button"
            className={`compact-stat-pill clickable ${filterStatus === 'active' ? 'active-success' : ''}`}
            onClick={() => setFilterStatus((prev) => (prev === 'active' ? 'all' : 'active'))}
          >
            <MdCheckCircle size={14} color="#059669" />
            <span className="compact-stat-pill-label">Active</span>
            <strong className="compact-stat-pill-val" style={{ color: '#059669' }}>{stats.active}</strong>
          </button>
          <button
            type="button"
            className={`compact-stat-pill clickable ${filterStatus === 'inactive' ? 'active-warning' : ''}`}
            onClick={() => setFilterStatus((prev) => (prev === 'inactive' ? 'all' : 'inactive'))}
          >
            <MdCancel size={14} color="#DC2626" />
            <span className="compact-stat-pill-label">Inactive</span>
            <strong className="compact-stat-pill-val" style={{ color: '#DC2626' }}>{stats.inactive}</strong>
          </button>
        </div>

        <div className="compact-filter-toolbar">
          <div className="compact-search-wrap" style={{ maxWidth: '260px' }}>
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="search"
              className="compact-search-input"
              placeholder="Search Hawan title, content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="compact-filter-select"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={idOf(c)} value={idOf(c)}>
                {c.name || c.categoryName}
              </option>
            ))}
          </select>

          <div className="view-toggle-group">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              title="List View"
            >
              <MdViewList size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Grid View"
            >
              <MdGridView size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* List / Grid Content */}
      {isLoadingHavans ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
        </div>
      ) : filteredHavans.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2.2rem', textAlign: 'center' }}>
          <MdLocalFireDepartment size={44} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
          <h3 style={{ marginBottom: '0.25rem' }}>No Hawan Content Found</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
            {searchQuery || filterCategory !== 'all' || filterStatus !== 'all'
              ? 'No Hawan entries match your current filters.'
              : 'Create your first Hawan vidhi or mantra content.'}
          </p>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <MdAdd size={16} /> Create Hawan
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
            gap: '0.85rem',
          }}
        >
          {filteredHavans.map((item) => {
            const hid = idOf(item);
            const isActive = item.isActive !== undefined ? Boolean(item.isActive) : true;
            return (
              <div
                key={hid}
                className="glass-panel"
                style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                    {item.title}
                  </div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      padding: '0.12rem 0.45rem',
                      borderRadius: '999px',
                      background: isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                      color: isActive ? '#059669' : '#DC2626',
                    }}
                  >
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {item.subtitle}
                  </div>
                )}
                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                  {getCategoryName(item.categoryId)} › {getSubCategoryPath(item.subcategoryId || item.subCategoryId)}
                </div>
                {item.description && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {item.description.slice(0, 110)}
                    {item.description.length > 110 ? '...' : ''}
                  </p>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem', marginTop: 'auto', paddingTop: '0.45rem', borderTop: '1px solid var(--border-color)' }}>
                  <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingId(hid)}>
                    <MdVisibility size={15} />
                  </button>
                  <button type="button" className="btn-icon-sm edit" title="Edit" onClick={() => openEditModal(item)}>
                    <MdEdit size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-sm delete"
                    title="Delete"
                    onClick={() =>
                      showConfirm({
                        title: 'Delete Hawan Content?',
                        message: `Are you sure you want to delete "${item.title}"?`,
                        confirmText: 'Delete',
                        onConfirm: () => deleteMutation.mutate(hid),
                      })
                    }
                  >
                    <MdDeleteOutline size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{filteredHavans.length}</strong> of <strong>{havans.length}</strong> Hawan entries
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Subcategory Path</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredHavans.map((item) => {
                const hid = idOf(item);
                const isActive = item.isActive !== undefined ? Boolean(item.isActive) : true;
                return (
                  <tr key={hid}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                      {item.subtitle && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{item.subtitle}</div>
                      )}
                    </td>
                    <td>{getCategoryName(item.categoryId)}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {getSubCategoryPath(item.subcategoryId || item.subCategoryId)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <label className="toggle-switch" style={{ transform: 'scale(0.85)' }}>
                          <input
                            type="checkbox"
                            checked={isActive}
                            onChange={() => statusMutation.mutate({ id: hid, isActive: !isActive })}
                            disabled={statusMutation.isPending}
                          />
                          <span className="toggle-slider" />
                        </label>
                        <span style={{ fontSize: '0.74rem', fontWeight: 600, color: isActive ? '#059669' : '#DC2626' }}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingId(hid)}>
                          <MdVisibility size={15} />
                        </button>
                        <button type="button" className="btn-icon-sm edit" title="Edit" onClick={() => openEditModal(item)}>
                          <MdEdit size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          title="Delete"
                          onClick={() =>
                            showConfirm({
                              title: 'Delete Hawan Content?',
                              message: `Are you sure you want to delete "${item.title}"?`,
                              confirmText: 'Delete',
                              onConfirm: () => deleteMutation.mutate(hid),
                            })
                          }
                        >
                          <MdDeleteOutline size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* CREATE / EDIT HAWAN MODAL */}
      {isFormOpen && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div
            className="modal-content glass-panel pooja-modal-wide animate-fade-in"
            style={{ maxWidth: '840px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <MdLocalFireDepartment size={20} color="var(--primary-color)" />
                <h2 className="modal-title">
                  {editingId ? 'Edit Hawan Content' : 'Create Hawan Content'}
                </h2>
              </div>
              <button type="button" className="modal-close-btn" onClick={closeFormModal}>
                <MdClose size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="responsive-form-grid-2">
                  <div className="input-group">
                    <label className="input-label">Category *</label>
                    <select
                      className="input-field"
                      value={formState.categoryId}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          setCatModalOpen(true);
                        } else {
                          setFormState((prev) => ({
                            ...prev,
                            categoryId: e.target.value,
                            subcategoryId: '',
                          }));
                        }
                      }}
                      required
                    >
                      <option value="">Select Hawan Category</option>
                      {categories.map((c) => (
                        <option key={idOf(c)} value={idOf(c)}>
                          {c.name || c.categoryName}
                        </option>
                      ))}
                      <option value="ADD_NEW">+ Add New Category</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      Subcategory {orderedSubCategories.length > 0 ? '*' : '(Optional)'}
                    </label>
                    <select
                      className="input-field"
                      value={formState.subcategoryId}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          if (!formState.categoryId) {
                            toast.error('Select a category first');
                            return;
                          }
                          setSubCatModalOpen(true);
                        } else {
                          setFormState((prev) => ({ ...prev, subcategoryId: e.target.value }));
                        }
                      }}
                      required={orderedSubCategories.length > 0}
                    >
                      <option value="">
                        {formState.categoryId
                          ? orderedSubCategories.length > 0
                            ? 'Select the final subcategory'
                            : 'No subcategories yet'
                          : 'Select a category first'}
                      </option>
                      {orderedSubCategories.map((sub) => {
                        const indent = '    '.repeat(sub.depth);
                        const label = sub.name || sub.subCategoryName;
                        if (!sub.isLeaf) {
                          return (
                            <option key={idOf(sub)} value={idOf(sub)} disabled>
                              📁 {indent}{label} (Branch - select child below)
                            </option>
                          );
                        }
                        return (
                          <option key={idOf(sub)} value={idOf(sub)}>
                            🎯 {indent}{label} [FINAL TARGET]
                          </option>
                        );
                      })}
                      <option value="ADD_NEW">+ Add New Subcategory</option>
                    </select>
                  </div>
                </div>

                <div className="responsive-form-grid-2">
                  <div className="input-group">
                    <label className="input-label">Title *</label>
                    <input
                      type="text"
                      className="input-field"
                      value={formState.title}
                      onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="e.g. Navgraha Shanti Havan Vidhi"
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Subtitle</label>
                    <input
                      type="text"
                      className="input-field"
                      value={formState.subtitle}
                      onChange={(e) => setFormState((prev) => ({ ...prev, subtitle: e.target.value }))}
                      placeholder="e.g. Complete Vedic Sankalp & Ahuti"
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={2}
                    value={formState.description}
                    onChange={(e) => setFormState((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Short overview or purpose of this Hawan..."
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Complete Content (Rich Text Editor)</label>
                  <RichTextEditor
                    value={formState.completeContent}
                    onChange={(html) => setFormState((prev) => ({ ...prev, completeContent: html }))}
                    placeholder="Write Hawan mantras, samagri list, vidhi steps..."
                    minHeight="200px"
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formState.isActive}
                    onChange={(e) => setFormState((prev) => ({ ...prev, isActive: e.target.checked }))}
                  />
                  <span className="input-label" style={{ margin: 0 }}>Active</span>
                </label>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeFormModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  <MdSave size={16} />
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingId
                    ? 'Update Hawan'
                    : 'Create Hawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW HAWAN DETAIL MODAL */}
      {viewingId && (
        <div className="modal-overlay" onClick={() => setViewingId(null)}>
          <div
            className="modal-content glass-panel pooja-modal-wide animate-fade-in"
            style={{ maxWidth: '760px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{viewedHavan?.title || 'Hawan Details'}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setViewingId(null)}>
                <MdClose size={20} />
              </button>
            </div>
            <div className="modal-body">
              {isLoadingView && !viewedHavan ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <div className="spinner" style={{ width: 28, height: 28, borderTopColor: 'var(--primary-color)' }} />
                </div>
              ) : viewedHavan ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {viewedHavan.subtitle && (
                    <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                      {viewedHavan.subtitle}
                    </div>
                  )}
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    <strong>Path:</strong> {getCategoryName(viewedHavan.categoryId)} ›{' '}
                    {getSubCategoryPath(viewedHavan.subcategoryId || viewedHavan.subCategoryId)}
                  </div>
                  {viewedHavan.description && (
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                      {viewedHavan.description}
                    </div>
                  )}
                  <div
                    style={{
                      padding: '0.85rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-elevated)',
                      fontSize: '0.86rem',
                      lineHeight: 1.6,
                    }}
                    dangerouslySetInnerHTML={{
                      __html: viewedHavan.completeContent || '<p>No rich content provided.</p>',
                    }}
                  />
                </div>
              ) : null}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const target = viewedHavan;
                  setViewingId(null);
                  if (target) openEditModal(target);
                }}
              >
                <MdEdit size={15} /> Edit Hawan
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setViewingId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD CATEGORY MODAL */}
      {catModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 120 }} onClick={() => setCatModalOpen(false)}>
          <div className="modal-content glass-panel" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Hawan Category</h2>
              <button type="button" className="modal-close-btn" onClick={() => setCatModalOpen(false)}>
                <MdClose size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                try {
                  const res = await createHavanCategory({ name: newCatName.trim(), isActive: true });
                  queryClient.invalidateQueries({ queryKey: ['havanCategories'] });
                  const created = res?.data || res;
                  if (idOf(created)) {
                    setFormState((prev) => ({ ...prev, categoryId: idOf(created), subcategoryId: '' }));
                  }
                  setNewCatName('');
                  setCatModalOpen(false);
                  toast.success('Hawan category added');
                } catch (err) {
                  toast.error(err?.response?.data?.message || 'Failed to add category');
                }
              }}
            >
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Category Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setCatModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ADD SUBCATEGORY MODAL */}
      {subCatModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 120 }} onClick={() => setSubCatModalOpen(false)}>
          <div className="modal-content glass-panel" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Hawan Subcategory</h2>
              <button type="button" className="modal-close-btn" onClick={() => setSubCatModalOpen(false)}>
                <MdClose size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newSubCatName.trim()) return;
                try {
                  const res = await createHavanSubCategory({
                    categoryId: formState.categoryId,
                    parentSubcategoryId: newSubCatParentId || null,
                    name: newSubCatName.trim(),
                    isActive: true,
                  });
                  queryClient.invalidateQueries({ queryKey: ['havanSubCategoryTreeAll'] });
                  queryClient.invalidateQueries({ queryKey: ['havanSubCategories'] });
                  const created = res?.data || res;
                  if (idOf(created)) {
                    setFormState((prev) => ({ ...prev, subcategoryId: idOf(created) }));
                  }
                  setNewSubCatName('');
                  setNewSubCatParentId('');
                  setSubCatModalOpen(false);
                  toast.success('Hawan subcategory added');
                } catch (err) {
                  toast.error(err?.response?.data?.message || 'Failed to add subcategory');
                }
              }}
            >
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="input-group">
                  <label className="input-label">Parent Subcategory (Optional)</label>
                  <select
                    className="input-field"
                    value={newSubCatParentId}
                    onChange={(e) => setNewSubCatParentId(e.target.value)}
                  >
                    <option value="">None (Level 1 Root)</option>
                    {orderedSubCategories.map((s) => (
                      <option key={idOf(s)} value={idOf(s)}>
                        {s.pathString} (Level {s.level})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label">Subcategory Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={newSubCatName}
                    onChange={(e) => setNewSubCatName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setSubCatModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Subcategory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageHavan;
