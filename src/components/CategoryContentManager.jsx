import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  MdAdd,
  MdEdit,
  MdDeleteOutline,
  MdClose,
  MdSave,
  MdSearch,
  MdVisibility,
  MdViewList,
  MdGridView,
  MdFolderOpen,
  MdLibraryBooks,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import RichTextEditor from './RichTextEditor';

const idOf = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  return val._id || val.id || '';
};

const stripHtml = (html) => {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
};

/**
 * Reusable Manager for Category + Rich-Content modules (Sankalp, Pushpanjali, Prathna).
 */
const CategoryContentManager = ({
  singularLabel,
  pluralLabel,
  subtitle,
  queryKeyPrefix,
  icon,
  api,
}) => {
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'categories'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // Default list view

  // Item Modal State
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [itemForm, setItemForm] = useState({
    categoryId: '',
    title: '',
    description: '',
    completeContent: '',
  });
  const [viewingItemId, setViewingItemId] = useState(null);

  // Category Modal State
  const [catModal, setCatModal] = useState({ isOpen: false, data: null });
  const [catName, setCatName] = useState('');

  // Queries
  const { data: rawCategories = [], isLoading: isLoadingCats } = useQuery({
    queryKey: [`${queryKeyPrefix}Categories`],
    queryFn: () => api.getAllCategories({ limit: 500 }),
  });

  const { data: rawItems = [], isLoading: isLoadingItems } = useQuery({
    queryKey: [`${queryKeyPrefix}Items`, filterCategory],
    queryFn: () =>
      filterCategory !== 'all' && api.getItemsByCategoryId
        ? api.getItemsByCategoryId(filterCategory)
        : api.getAllItems({ limit: 500 }),
  });

  const { data: rawViewDetail, isLoading: isLoadingView } = useQuery({
    queryKey: [`${queryKeyPrefix}Detail`, viewingItemId],
    queryFn: () => api.getItemById(viewingItemId),
    enabled: Boolean(viewingItemId),
  });

  const { data: rawEditDetail } = useQuery({
    queryKey: [`${queryKeyPrefix}Detail`, editingItemId],
    queryFn: () => api.getItemById(editingItemId),
    enabled: Boolean(editingItemId) && isItemModalOpen,
  });

  useEffect(() => {
    if (!isItemModalOpen || !editingItemId || !rawEditDetail) return;
    const detail = rawEditDetail?.data || rawEditDetail;
    if (!detail || !idOf(detail)) return;
    setItemForm({
      categoryId: idOf(detail.categoryId),
      title: detail.title || '',
      description: detail.description || '',
      completeContent: detail.completeContent || '',
    });
  }, [rawEditDetail, editingItemId, isItemModalOpen]);

  const categories = useMemo(() => {
    const list =
      Array.isArray(rawCategories)
        ? rawCategories
        : rawCategories?.data || rawCategories?.categories || [];
    return Array.isArray(list) ? list : [];
  }, [rawCategories]);

  const items = useMemo(() => {
    const list =
      Array.isArray(rawItems)
        ? rawItems
        : rawItems?.data || rawItems?.items || rawItems?.sankalps || rawItems?.pushpanjalis || rawItems?.prathnas || [];
    return Array.isArray(list) ? list : [];
  }, [rawItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterCategory !== 'all' && String(idOf(item.categoryId)) !== String(filterCategory)) {
        return false;
      }
      if (!q) return true;
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        stripHtml(item.completeContent).toLowerCase().includes(q)
      );
    });
  }, [items, filterCategory, searchQuery]);

  // Item Mutations
  const createItemMutation = useMutation({
    mutationFn: api.createItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Items`] });
      toast.success(`${singularLabel} created successfully`);
      closeItemModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || `Failed to create ${singularLabel}`),
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateItem(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Items`] });
      if (editingItemId) queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Detail`, editingItemId] });
      toast.success(`${singularLabel} updated successfully`);
      closeItemModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || `Failed to update ${singularLabel}`),
  });

  const deleteItemMutation = useMutation({
    mutationFn: api.deleteItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Items`] });
      toast.success(`${singularLabel} deleted successfully`);
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || `Failed to delete ${singularLabel}`),
  });

  // Category Mutations
  const createCatMutation = useMutation({
    mutationFn: api.createCategory,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Categories`] });
      const created = res?.data || res;
      if (isItemModalOpen && idOf(created)) {
        setItemForm((prev) => ({ ...prev, categoryId: idOf(created) }));
      }
      toast.success(`${singularLabel} category created`);
      closeCatModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create category'),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Categories`] });
      toast.success(`${singularLabel} category updated`);
      closeCatModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update category'),
  });

  const deleteCatMutation = useMutation({
    mutationFn: api.deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${queryKeyPrefix}Categories`] });
      toast.success(`${singularLabel} category deleted`);
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete category'),
  });

  // Handlers
  const openCreateItemModal = () => {
    setEditingItemId(null);
    setItemForm({
      categoryId: filterCategory !== 'all' ? filterCategory : idOf(categories[0]) || '',
      title: '',
      description: '',
      completeContent: '',
    });
    setIsItemModalOpen(true);
  };

  const openEditItemModal = (item) => {
    setEditingItemId(idOf(item));
    setItemForm({
      categoryId: idOf(item.categoryId),
      title: item.title || '',
      description: item.description || '',
      completeContent: item.completeContent || '',
    });
    setIsItemModalOpen(true);
  };

  const closeItemModal = () => {
    setIsItemModalOpen(false);
    setEditingItemId(null);
    setItemForm({ categoryId: '', title: '', description: '', completeContent: '' });
  };

  const openCatModal = (data = null) => {
    setCatModal({ isOpen: true, data });
    setCatName(data?.name || '');
  };

  const closeCatModal = () => {
    setCatModal({ isOpen: false, data: null });
    setCatName('');
  };

  const handleItemSubmit = (e) => {
    e.preventDefault();
    if (!itemForm.categoryId) {
      toast.error('Please select a category');
      return;
    }
    if (!itemForm.title.trim()) {
      toast.error('Title is required');
      return;
    }
    const payload = {
      categoryId: itemForm.categoryId,
      title: itemForm.title.trim(),
      description: itemForm.description.trim(),
      completeContent: itemForm.completeContent || '',
    };
    if (editingItemId) {
      updateItemMutation.mutate({ id: editingItemId, data: payload });
    } else {
      createItemMutation.mutate(payload);
    }
  };

  const handleCatSubmit = (e) => {
    e.preventDefault();
    if (!catName.trim()) {
      toast.error('Category name is required');
      return;
    }
    if (catModal.data) {
      updateCatMutation.mutate({ id: idOf(catModal.data), data: { name: catName.trim() } });
    } else {
      createCatMutation.mutate({ name: catName.trim() });
    }
  };

  const getCategoryName = (catVal) => {
    if (!catVal) return '—';
    if (typeof catVal === 'object') return catVal.name || '—';
    const found = categories.find((c) => String(idOf(c)) === String(catVal));
    return found ? found.name : '—';
  };

  const viewedItem = useMemo(() => {
    if (!viewingItemId) return null;
    if (rawViewDetail) return rawViewDetail?.data || rawViewDetail;
    return items.find((i) => String(idOf(i)) === String(viewingItemId)) || null;
  }, [viewingItemId, rawViewDetail, items]);

  return (
    <div className="page-content animate-fade-in">
      {/* Header */}
      <div className="compact-header" style={{ marginBottom: '0.8rem' }}>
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
            {icon}
            Manage {pluralLabel}
          </h1>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
            {subtitle}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (activeTab === 'items' ? openCreateItemModal() : openCatModal(null))}
        >
          <MdAdd size={16} />
          {activeTab === 'items' ? `Add ${singularLabel}` : `Add Category`}
        </button>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          marginBottom: '0.85rem',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('items')}
          style={{
            padding: '0.45rem 0.9rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'items' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'items' ? 'var(--primary-color)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'items' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.84rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <MdLibraryBooks size={16} /> {pluralLabel} ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          style={{
            padding: '0.45rem 0.9rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'categories' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'categories' ? 'var(--primary-color)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'categories' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.84rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <MdFolderOpen size={16} /> Categories ({categories.length})
        </button>
      </div>

      {activeTab === 'items' ? (
        <>
          {/* Controls */}
          <div className="compact-controls-bar">
            <div className="compact-stat-pills">
              <div className="compact-stat-pill">
                <span className="compact-stat-pill-label">Total {pluralLabel}</span>
                <strong className="compact-stat-pill-val">{items.length}</strong>
              </div>
            </div>

            <div className="compact-filter-toolbar">
              <div className="compact-search-wrap" style={{ maxWidth: '260px' }}>
                <MdSearch size={16} className="compact-search-icon" />
                <input
                  type="search"
                  className="compact-search-input"
                  placeholder={`Search ${singularLabel.toLowerCase()}...`}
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
                    {c.name}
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

          {isLoadingItems ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
              <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="glass-panel" style={{ padding: '2.2rem', textAlign: 'center' }}>
              <h3 style={{ marginBottom: '0.25rem' }}>No {pluralLabel} Found</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
                {searchQuery || filterCategory !== 'all'
                  ? 'No entries matched your filter.'
                  : `Create your first ${singularLabel} entry.`}
              </p>
              <button type="button" className="btn btn-primary" onClick={openCreateItemModal}>
                <MdAdd size={16} /> Add {singularLabel}
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(270px, 100%), 1fr))',
                gap: '0.85rem',
              }}
            >
              {filteredItems.map((item) => {
                const iid = idOf(item);
                return (
                  <div
                    key={iid}
                    className="glass-panel"
                    style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--primary-color)', fontWeight: 600 }}>
                      {getCategoryName(item.categoryId)}
                    </div>
                    {item.description && (
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                        {item.description.slice(0, 110)}
                        {item.description.length > 110 ? '...' : ''}
                      </p>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem', marginTop: 'auto', paddingTop: '0.45rem', borderTop: '1px solid var(--border-color)' }}>
                      <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingItemId(iid)}>
                        <MdVisibility size={15} />
                      </button>
                      <button type="button" className="btn-icon-sm edit" title="Edit" onClick={() => openEditItemModal(item)}>
                        <MdEdit size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon-sm delete"
                        title="Delete"
                        onClick={() =>
                          showConfirm({
                            title: `Delete ${singularLabel}?`,
                            message: `Are you sure you want to delete "${item.title}"?`,
                            confirmText: 'Delete',
                            onConfirm: () => deleteItemMutation.mutate(iid),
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
                  Showing <strong>{filteredItems.length}</strong> of <strong>{items.length}</strong> {pluralLabel.toLowerCase()}
                </span>
              </div>
              <table className="clean-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const iid = idOf(item);
                    return (
                      <tr key={iid}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</td>
                        <td>{getCategoryName(item.categoryId)}</td>
                        <td style={{ color: 'var(--text-secondary)', maxWidth: 340, fontSize: '0.8rem' }}>
                          {item.description ? `${item.description.slice(0, 100)}${item.description.length > 100 ? '...' : ''}` : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                            <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingItemId(iid)}>
                              <MdVisibility size={15} />
                            </button>
                            <button type="button" className="btn-icon-sm edit" title="Edit" onClick={() => openEditItemModal(item)}>
                              <MdEdit size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-sm delete"
                              title="Delete"
                              onClick={() =>
                                showConfirm({
                                  title: `Delete ${singularLabel}?`,
                                  message: `Are you sure you want to delete "${item.title}"?`,
                                  confirmText: 'Delete',
                                  onConfirm: () => deleteItemMutation.mutate(iid),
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
        </>
      ) : /* CATEGORIES TAB */ isLoadingCats ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
        </div>
      ) : categories.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <MdFolderOpen size={42} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
          <h3 style={{ marginBottom: '0.25rem' }}>No {singularLabel} Categories Yet</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
            Create a category to organize {pluralLabel}.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openCatModal(null)}>
            <MdAdd size={16} /> Add Category
          </button>
        </div>
      ) : (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Total <strong>{categories.length}</strong> {singularLabel} categories
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Category Name</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => {
                const cid = idOf(cat);
                return (
                  <tr key={cid}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cat.name}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button type="button" className="btn-icon-sm edit" title="Edit" onClick={() => openCatModal(cat)}>
                          <MdEdit size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          title="Delete"
                          onClick={() =>
                            showConfirm({
                              title: `Delete ${singularLabel} Category?`,
                              message: `Are you sure you want to delete "${cat.name}"?`,
                              confirmText: 'Delete',
                              onConfirm: () => deleteCatMutation.mutate(cid),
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

      {/* CREATE / EDIT ITEM MODAL */}
      {isItemModalOpen && (
        <div className="modal-overlay" onClick={closeItemModal}>
          <div
            className="modal-content glass-panel pooja-modal-wide animate-fade-in"
            style={{ maxWidth: '820px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {editingItemId ? `Edit ${singularLabel}` : `Create ${singularLabel}`}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeItemModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleItemSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="responsive-form-grid-2">
                  <div className="input-group">
                    <label className="input-label">Category *</label>
                    <select
                      className="input-field"
                      value={itemForm.categoryId}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          openCatModal(null);
                        } else {
                          setItemForm((prev) => ({ ...prev, categoryId: e.target.value }));
                        }
                      }}
                      required
                    >
                      <option value="">Select Category</option>
                      {categories.map((c) => (
                        <option key={idOf(c)} value={idOf(c)}>
                          {c.name}
                        </option>
                      ))}
                      <option value="ADD_NEW">+ Add New Category</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Title *</label>
                    <input
                      type="text"
                      className="input-field"
                      value={itemForm.title}
                      onChange={(e) => setItemForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder={`Enter ${singularLabel.toLowerCase()} title`}
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={2}
                    value={itemForm.description}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Short summary or context..."
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Complete Content (Rich Text Editor)</label>
                  <RichTextEditor
                    value={itemForm.completeContent}
                    onChange={(html) => setItemForm((prev) => ({ ...prev, completeContent: html }))}
                    placeholder={`Write ${singularLabel.toLowerCase()} verses, meaning, and instructions...`}
                    minHeight="200px"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeItemModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createItemMutation.isPending || updateItemMutation.isPending}
                >
                  <MdSave size={16} />
                  {createItemMutation.isPending || updateItemMutation.isPending
                    ? 'Saving...'
                    : editingItemId
                    ? `Update ${singularLabel}`
                    : `Create ${singularLabel}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DETAIL MODAL */}
      {viewingItemId && (
        <div className="modal-overlay" onClick={() => setViewingItemId(null)}>
          <div
            className="modal-content glass-panel pooja-modal-wide animate-fade-in"
            style={{ maxWidth: '720px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{viewedItem?.title || `${singularLabel} Details`}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setViewingItemId(null)}>
                <MdClose size={20} />
              </button>
            </div>
            <div className="modal-body">
              {isLoadingView && !viewedItem ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <div className="spinner" style={{ width: 28, height: 28, borderTopColor: 'var(--primary-color)' }} />
                </div>
              ) : viewedItem ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    <strong>Category:</strong> {getCategoryName(viewedItem.categoryId)}
                  </div>
                  {viewedItem.description && (
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                      {viewedItem.description}
                    </p>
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
                      __html: viewedItem.completeContent || '<p>No rich content provided.</p>',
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
                  const target = viewedItem;
                  setViewingItemId(null);
                  if (target) openEditItemModal(target);
                }}
              >
                <MdEdit size={15} /> Edit
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setViewingItemId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORY MODAL */}
      {catModal.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 120 }} onClick={closeCatModal}>
          <div className="modal-content glass-panel animate-fade-in" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {catModal.data ? `Edit ${singularLabel} Category` : `Add ${singularLabel} Category`}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeCatModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleCatSubmit}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Category Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder={`Enter ${singularLabel.toLowerCase()} category name`}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeCatModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createCatMutation.isPending || updateCatMutation.isPending}
                >
                  <MdSave size={16} />
                  {createCatMutation.isPending || updateCatMutation.isPending ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryContentManager;
