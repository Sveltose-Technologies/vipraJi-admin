import React, { useState, useMemo } from 'react';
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
  MdCollections,
  MdCloudUpload,
  MdFolderOpen,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import {
  createMandalamCategory,
  getAllMandalamCategories,
  updateMandalamCategory,
  deleteMandalamCategory,
  createMandalam,
  getAllMandalams,
  getMandalamById,
  updateMandalam,
  deleteMandalam,
} from '../api/mandalam';

const ASSET_BASE = import.meta.env.DEV ? '/api-proxy' : 'https://backend.viprasaarthi.com';

const resolveImageUrl = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }
  return `${ASSET_BASE}${src.startsWith('/') ? '' : '/'}${src}`;
};

const idOf = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  return val._id || val.id || '';
};

const getImagesArray = (item) => {
  if (!item) return [];
  if (Array.isArray(item.images)) return item.images.filter(Boolean).map(resolveImageUrl);
  if (Array.isArray(item.imageUrls)) return item.imageUrls.filter(Boolean).map(resolveImageUrl);
  if (item.image) return [resolveImageUrl(item.image)];
  return [];
};

const createEmptyMandalamItem = () => ({
  title: '',
  description: '',
  files: [],
  previews: [],
});

const ManageMandalam = () => {
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('mandalams'); // 'mandalams' | 'categories'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [viewMode, setViewMode] = useState('table');

  // Mandalam Create/Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formCategoryId, setFormCategoryId] = useState('');
  const [mandalamItems, setMandalamItems] = useState([createEmptyMandalamItem()]);
  const [existingImages, setExistingImages] = useState([]);
  const [isSavingMulti, setIsSavingMulti] = useState(false);

  // View Modal
  const [viewingId, setViewingId] = useState(null);

  // Category Modal
  const [catModal, setCatModal] = useState({ isOpen: false, data: null });
  const [catTitle, setCatTitle] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Queries
  const { data: rawCategories = [], isLoading: isLoadingCats } = useQuery({
    queryKey: ['mandalamCategories'],
    queryFn: () => getAllMandalamCategories({ limit: 500 }),
  });

  const { data: rawMandalams = [], isLoading: isLoadingMandalams } = useQuery({
    queryKey: ['mandalams'],
    queryFn: () => getAllMandalams({ limit: 500 }),
  });

  const { data: rawViewDetail, isLoading: isLoadingView } = useQuery({
    queryKey: ['mandalamDetail', viewingId],
    queryFn: () => getMandalamById(viewingId),
    enabled: Boolean(viewingId),
  });

  const categories = useMemo(() => {
    const list =
      Array.isArray(rawCategories)
        ? rawCategories
        : rawCategories?.data || rawCategories?.categories || [];
    return Array.isArray(list) ? list : [];
  }, [rawCategories]);

  const mandalams = useMemo(() => {
    const list =
      Array.isArray(rawMandalams)
        ? rawMandalams
        : rawMandalams?.data || rawMandalams?.mandalams || [];
    return Array.isArray(list) ? list : [];
  }, [rawMandalams]);

  const filteredMandalams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mandalams.filter((m) => {
      if (filterCategory !== 'all' && String(idOf(m.categoryId)) !== String(filterCategory)) {
        return false;
      }
      if (!q) return true;
      return (
        (m.title || '').toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
      );
    });
  }, [mandalams, filterCategory, searchQuery]);

  const getCategoryTitle = (catVal) => {
    if (!catVal) return 'Uncategorized';
    if (typeof catVal === 'object') return catVal.title || catVal.name || 'Uncategorized';
    const found = categories.find((c) => String(idOf(c)) === String(catVal));
    return found ? found.title || found.name : 'Uncategorized';
  };

  // Category Mutations
  const createCatMutation = useMutation({
    mutationFn: createMandalamCategory,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['mandalamCategories'] });
      const created = res?.data || res;
      if (isFormOpen && idOf(created)) {
        setFormCategoryId(idOf(created));
      }
      toast.success('Mandalam category created');
      closeCatModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create category'),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, data }) => updateMandalamCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalamCategories'] });
      toast.success('Mandalam category updated');
      closeCatModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update category'),
  });

  const deleteCatMutation = useMutation({
    mutationFn: deleteMandalamCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalamCategories'] });
      toast.success('Mandalam category deleted');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete category'),
  });

  // Mandalam Mutations
  const updateMutation = useMutation({
    mutationFn: ({ id, formData }) => updateMandalam(id, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      if (editingId) queryClient.invalidateQueries({ queryKey: ['mandalamDetail', editingId] });
      toast.success('Mandalam updated successfully');
      closeFormModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update Mandalam'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMandalam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      toast.success('Mandalam deleted successfully');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete Mandalam'),
  });

  // Modal Handlers
  const openCreateModal = () => {
    setEditingId(null);
    setFormCategoryId(filterCategory !== 'all' ? filterCategory : idOf(categories[0]) || '');
    setMandalamItems([createEmptyMandalamItem()]);
    setExistingImages([]);
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(idOf(item));
    setFormCategoryId(idOf(item.categoryId) || '');
    setMandalamItems([
      {
        title: item.title || '',
        description: item.description || '',
        files: [],
        previews: [],
      },
    ]);
    setExistingImages(getImagesArray(item));
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    mandalamItems.forEach((it) => it.previews.forEach((u) => URL.revokeObjectURL(u)));
    setIsFormOpen(false);
    setEditingId(null);
    setFormCategoryId('');
    setMandalamItems([createEmptyMandalamItem()]);
    setExistingImages([]);
  };

  const openCatModal = (data = null) => {
    setCatModal({ isOpen: true, data });
    setCatTitle(data?.title || data?.name || '');
    setCatDesc(data?.description || '');
  };

  const closeCatModal = () => {
    setCatModal({ isOpen: false, data: null });
    setCatTitle('');
    setCatDesc('');
  };

  const handleCatSubmit = (e) => {
    e.preventDefault();
    if (!catTitle.trim()) {
      toast.error('Category title is required');
      return;
    }
    const payload = { title: catTitle.trim(), description: catDesc.trim() };
    if (catModal.data) {
      updateCatMutation.mutate({ id: idOf(catModal.data), data: payload });
    } else {
      createCatMutation.mutate(payload);
    }
  };

  // Multi-item Array Handlers
  const updateItemField = (index, field, value) => {
    setMandalamItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleItemFilesChange = (index, e) => {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    setMandalamItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const combined = [...item.files, ...incoming].slice(0, 10);
        if (item.files.length + incoming.length > 10) {
          toast.error('Maximum 10 images per Mandalam item');
        }
        item.previews.forEach((u) => URL.revokeObjectURL(u));
        return {
          ...item,
          files: combined,
          previews: combined.map((f) => URL.createObjectURL(f)),
        };
      })
    );
    e.target.value = '';
  };

  const removeItemFile = (itemIdx, fileIdx) => {
    setMandalamItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== itemIdx) return item;
        item.previews.forEach((u) => URL.revokeObjectURL(u));
        const nextFiles = item.files.filter((_, i) => i !== fileIdx);
        return {
          ...item,
          files: nextFiles,
          previews: nextFiles.map((f) => URL.createObjectURL(f)),
        };
      })
    );
  };

  const addMandalamRow = () => {
    setMandalamItems((prev) => [...prev, createEmptyMandalamItem()]);
  };

  const removeMandalamRow = (index) => {
    setMandalamItems((prev) => {
      if (prev.length <= 1) return prev;
      prev[index]?.previews.forEach((u) => URL.revokeObjectURL(u));
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleMandalamSubmit = async (e) => {
    e.preventDefault();

    if (editingId) {
      const single = mandalamItems[0];
      if (!single?.title?.trim()) {
        toast.error('Title is required');
        return;
      }
      const fd = new FormData();
      if (formCategoryId) fd.append('categoryId', formCategoryId);
      fd.append('title', single.title.trim());
      fd.append('description', (single.description || '').trim());
      single.files.forEach((f) => fd.append('images', f));
      updateMutation.mutate({ id: editingId, formData: fd });
      return;
    }

    // Validate array of Mandalam items
    if (categories.length > 0 && !formCategoryId) {
      toast.error('Please select a Mandalam Category');
      return;
    }
    for (let i = 0; i < mandalamItems.length; i++) {
      const it = mandalamItems[i];
      if (!it.title.trim()) {
        toast.error(`Item #${i + 1}: Title is required`);
        return;
      }
      if (it.files.length === 0) {
        toast.error(`Item #${i + 1}: Please upload at least 1 image`);
        return;
      }
    }

    setIsSavingMulti(true);
    let createdCount = 0;
    try {
      for (const it of mandalamItems) {
        const fd = new FormData();
        if (formCategoryId) fd.append('categoryId', formCategoryId);
        fd.append('title', it.title.trim());
        fd.append('description', (it.description || '').trim());
        it.files.forEach((f) => fd.append('images', f));
        await createMandalam(fd);
        createdCount++;
      }
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      toast.success(
        createdCount > 1
          ? `${createdCount} Mandalams created successfully`
          : 'Mandalam created successfully'
      );
      closeFormModal();
    } catch (err) {
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          `Failed after creating ${createdCount} item(s)`
      );
    } finally {
      setIsSavingMulti(false);
    }
  };

  const viewedMandalam = useMemo(() => {
    if (!viewingId) return null;
    if (rawViewDetail) return rawViewDetail?.data || rawViewDetail;
    return mandalams.find((m) => String(idOf(m)) === String(viewingId)) || null;
  }, [viewingId, rawViewDetail, mandalams]);

  return (
    <div className="page-content animate-fade-in">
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
            <MdCollections size={20} color="var(--primary-color)" />
            Manage Mandalam
          </h1>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
            Create Mandalam categories and add one or multiple Mandalam entries (image, title, description)
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (activeTab === 'mandalams' ? openCreateModal() : openCatModal(null))}
        >
          <MdAdd size={16} />
          {activeTab === 'mandalams' ? 'Add Mandalam' : 'Add Category'}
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
          onClick={() => setActiveTab('mandalams')}
          style={{
            padding: '0.45rem 0.9rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'mandalams' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'mandalams' ? 'var(--primary-color)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'mandalams' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.84rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <MdCollections size={16} /> Mandalams ({mandalams.length})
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

      {activeTab === 'mandalams' ? (
        <>
          <div className="compact-controls-bar">
            <div className="compact-stat-pills">
              <div className="compact-stat-pill">
                <span className="compact-stat-pill-label">Total Mandalams</span>
                <strong className="compact-stat-pill-val">{mandalams.length}</strong>
              </div>
            </div>

            <div className="compact-filter-toolbar">
              <div className="compact-search-wrap" style={{ maxWidth: '260px' }}>
                <MdSearch size={16} className="compact-search-icon" />
                <input
                  type="search"
                  className="compact-search-input"
                  placeholder="Search Mandalam title or description..."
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
                    {c.title || c.name}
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

          {isLoadingMandalams ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
              <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
            </div>
          ) : filteredMandalams.length === 0 ? (
            <div className="glass-panel" style={{ padding: '2.2rem', textAlign: 'center' }}>
              <MdCollections size={44} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
              <h3 style={{ marginBottom: '0.25rem' }}>No Mandalams Found</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
                {searchQuery || filterCategory !== 'all'
                  ? 'No Mandalams matched your filter.'
                  : 'Create your first Mandalam with 1–10 images.'}
              </p>
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <MdAdd size={16} /> Create Mandalam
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
              {filteredMandalams.map((item) => {
                const mid = idOf(item);
                const imgs = getImagesArray(item);
                return (
                  <div
                    key={mid}
                    className="glass-panel"
                    style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                  >
                    <div style={{ height: 150, background: 'var(--bg-elevated)', position: 'relative' }}>
                      {imgs[0] ? (
                        <img
                          src={imgs[0]}
                          alt={item.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                          <MdCollections size={32} />
                        </div>
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 8,
                          right: 8,
                          background: 'rgba(0,0,0,0.68)',
                          color: '#fff',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          padding: '0.15rem 0.5rem',
                          borderRadius: '999px',
                        }}
                      >
                        {imgs.length} {imgs.length === 1 ? 'image' : 'images'}
                      </span>
                    </div>
                    <div style={{ padding: '0.8rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--primary-color)' }}>
                        {getCategoryTitle(item.categoryId)}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                        {item.description ? `${item.description.slice(0, 95)}${item.description.length > 95 ? '...' : ''}` : 'No description'}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem', marginTop: 'auto', paddingTop: '0.45rem', borderTop: '1px solid var(--border-color)' }}>
                        <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingId(mid)}>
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
                              title: 'Delete Mandalam?',
                              message: `Are you sure you want to delete "${item.title}"?`,
                              confirmText: 'Delete',
                              onConfirm: () => deleteMutation.mutate(mid),
                            })
                          }
                        >
                          <MdDeleteOutline size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="clean-table-wrap">
              <div className="clean-table-header">
                <span className="clean-table-count">
                  Showing <strong>{filteredMandalams.length}</strong> of <strong>{mandalams.length}</strong> Mandalams
                </span>
              </div>
              <table className="clean-table">
                <thead>
                  <tr>
                    <th>Preview</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Images</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMandalams.map((item) => {
                    const mid = idOf(item);
                    const imgs = getImagesArray(item);
                    return (
                      <tr key={mid}>
                        <td style={{ width: 68 }}>
                          {imgs[0] ? (
                            <img
                              src={imgs[0]}
                              alt={item.title}
                              style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)' }}
                            />
                          ) : (
                            <div style={{ width: 44, height: 44, borderRadius: 6, background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <MdCollections size={18} color="var(--text-secondary)" />
                            </div>
                          )}
                        </td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--primary-color)', fontWeight: 600 }}>
                          {getCategoryTitle(item.categoryId)}
                        </td>
                        <td style={{ color: 'var(--text-secondary)', maxWidth: 320, fontSize: '0.8rem' }}>
                          {item.description ? `${item.description.slice(0, 100)}${item.description.length > 100 ? '...' : ''}` : '—'}
                        </td>
                        <td>
                          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--primary-color)' }}>
                            {imgs.length} {imgs.length === 1 ? 'file' : 'files'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                            <button type="button" className="btn-icon-sm" title="View" onClick={() => setViewingId(mid)}>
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
                                  title: 'Delete Mandalam?',
                                  message: `Are you sure you want to delete "${item.title}"?`,
                                  confirmText: 'Delete',
                                  onConfirm: () => deleteMutation.mutate(mid),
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
          <h3 style={{ marginBottom: '0.25rem' }}>No Mandalam Categories Yet</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
            Create a Mandalam Category to organize Mandalam entries.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openCatModal(null)}>
            <MdAdd size={16} /> Add Category
          </button>
        </div>
      ) : (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Total <strong>{categories.length}</strong> Mandalam categories
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Category Title</th>
                <th>Description</th>
                <th>Mandalams</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => {
                const cid = idOf(cat);
                const count = mandalams.filter((m) => String(idOf(m.categoryId)) === String(cid)).length;
                return (
                  <tr key={cid}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {cat.title || cat.name}
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', maxWidth: 360 }}>
                      {cat.description || '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline-action"
                        style={{ padding: '0.2rem 0.55rem', fontSize: '0.74rem' }}
                        onClick={() => {
                          setFilterCategory(cid);
                          setActiveTab('mandalams');
                        }}
                      >
                        {count} {count === 1 ? 'Mandalam' : 'Mandalams'}
                      </button>
                    </td>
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
                              title: 'Delete Mandalam Category?',
                              message: `Are you sure you want to delete "${cat.title || cat.name}"?`,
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

      {/* CREATE / EDIT MANDALAM MODAL (Supports 1 or Multiple Mandalam Objects in Category) */}
      {isFormOpen && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div
            className="modal-content glass-panel pooja-modal-wide animate-fade-in"
            style={{ maxWidth: '720px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {editingId ? 'Edit Mandalam' : 'Create Mandalam(s) in Category'}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeFormModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleMandalamSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                {/* Category Selector */}
                <div className="input-group">
                  <label className="input-label">Mandalam Category *</label>
                  <select
                    className="input-field"
                    value={formCategoryId}
                    onChange={(e) => {
                      if (e.target.value === 'ADD_NEW') {
                        openCatModal(null);
                      } else {
                        setFormCategoryId(e.target.value);
                      }
                    }}
                    required={categories.length > 0}
                  >
                    <option value="">Select Mandalam Category</option>
                    {categories.map((c) => (
                      <option key={idOf(c)} value={idOf(c)}>
                        {c.title || c.name}
                      </option>
                    ))}
                    <option value="ADD_NEW">+ Add New Mandalam Category</option>
                  </select>
                </div>

                {/* Array of Mandalam Objects */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {mandalamItems.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: '10px',
                        padding: '0.85rem',
                        background: 'var(--bg-elevated)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.7rem',
                      }}
                    >
                      {!editingId && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: '0.8rem', color: 'var(--primary-color)' }}>
                            Mandalam Item #{idx + 1}
                          </strong>
                          {mandalamItems.length > 1 && (
                            <button
                              type="button"
                              className="btn-icon-sm delete"
                              onClick={() => removeMandalamRow(idx)}
                              title="Remove item"
                            >
                              <MdDeleteOutline size={15} />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="input-group">
                        <label className="input-label">Title *</label>
                        <input
                          type="text"
                          className="input-field"
                          value={item.title}
                          onChange={(e) => updateItemField(idx, 'title', e.target.value)}
                          placeholder="e.g. Sarvatobhadra Mandalam"
                          required
                        />
                      </div>

                      <div className="input-group">
                        <label className="input-label">Description</label>
                        <textarea
                          className="input-field"
                          rows={2}
                          value={item.description}
                          onChange={(e) => updateItemField(idx, 'description', e.target.value)}
                          placeholder="Describe this Mandalam..."
                        />
                      </div>

                      <div className="input-group">
                        <label className="input-label">
                          Images (1–10 files) {editingId ? '(Upload new images to replace)' : '*'}
                        </label>
                        <label
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.3rem',
                            padding: '0.75rem',
                            border: '1.5px dashed var(--border-color)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8rem',
                          }}
                        >
                          <MdCloudUpload size={22} color="var(--primary-color)" />
                          <span>Select 1–10 images ({item.files.length}/10 selected)</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) => handleItemFilesChange(idx, e)}
                            style={{ display: 'none' }}
                          />
                        </label>

                        {item.previews.length > 0 && (
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))',
                              gap: '0.45rem',
                              marginTop: '0.45rem',
                            }}
                          >
                            {item.previews.map((url, fIdx) => (
                              <div key={url} style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', height: 70, border: '1px solid var(--border-color)' }}>
                                <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                <button
                                  type="button"
                                  onClick={() => removeItemFile(idx, fIdx)}
                                  style={{
                                    position: 'absolute',
                                    top: 2,
                                    right: 2,
                                    width: 18,
                                    height: 18,
                                    borderRadius: '50%',
                                    background: 'rgba(0,0,0,0.7)',
                                    color: '#fff',
                                    border: 'none',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                  title="Remove"
                                >
                                  <MdClose size={11} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {editingId && existingImages.length > 0 && item.previews.length === 0 && (
                          <div style={{ marginTop: '0.45rem' }}>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>
                              Current Images ({existingImages.length}):
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(66px, 1fr))', gap: '0.4rem' }}>
                              {existingImages.map((src, i) => (
                                <img
                                  key={i}
                                  src={src}
                                  alt=""
                                  style={{ width: '100%', height: 66, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)' }}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {!editingId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={addMandalamRow}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    <MdAdd size={16} /> Add Another Mandalam Item
                  </button>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeFormModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSavingMulti || updateMutation.isPending}
                >
                  <MdSave size={16} />
                  {isSavingMulti || updateMutation.isPending
                    ? 'Saving...'
                    : editingId
                    ? 'Update Mandalam'
                    : mandalamItems.length > 1
                    ? `Create ${mandalamItems.length} Mandalams`
                    : 'Create Mandalam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DETAIL MODAL */}
      {viewingId && (
        <div className="modal-overlay" onClick={() => setViewingId(null)}>
          <div
            className="modal-content glass-panel animate-fade-in"
            style={{ maxWidth: '680px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{viewedMandalam?.title || 'Mandalam Details'}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setViewingId(null)}>
                <MdClose size={20} />
              </button>
            </div>
            <div className="modal-body">
              {isLoadingView && !viewedMandalam ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <div className="spinner" style={{ width: 28, height: 28, borderTopColor: 'var(--primary-color)' }} />
                </div>
              ) : viewedMandalam ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    <strong>Category:</strong> {getCategoryTitle(viewedMandalam.categoryId)}
                  </div>
                  {viewedMandalam.description && (
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.55 }}>
                      {viewedMandalam.description}
                    </p>
                  )}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                      gap: '0.6rem',
                    }}
                  >
                    {getImagesArray(viewedMandalam).map((img, i) => (
                      <a key={i} href={img} target="_blank" rel="noopener noreferrer">
                        <img
                          src={img}
                          alt={`${viewedMandalam.title} ${i + 1}`}
                          style={{
                            width: '100%',
                            height: 140,
                            objectFit: 'cover',
                            borderRadius: 8,
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={() => setViewingId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANDALAM CATEGORY MODAL */}
      {catModal.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 120 }} onClick={closeCatModal}>
          <div className="modal-content glass-panel animate-fade-in" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {catModal.data ? 'Edit Mandalam Category' : 'Create Mandalam Category'}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeCatModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleCatSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="input-group">
                  <label className="input-label">Category Title *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={catTitle}
                    onChange={(e) => setCatTitle(e.target.value)}
                    placeholder="e.g. नवरात्रि मंडलम्"
                    required
                    autoFocus
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Optional description for this Mandalam category..."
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

export default ManageMandalam;
