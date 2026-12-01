import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  MdAdd,
  MdMusicNote,
  MdClose,
  MdLibraryBooks,
  MdEdit,
  MdDeleteOutline,
  MdSearch,
  MdRefresh,
  MdStar,
  MdStarBorder,
  MdPictureAsPdf,
  MdSave,
  MdAudiotrack,
  MdVisibility,
  MdViewList,
  MdViewModule,
  MdAccountTree,
  MdFolderOpen,
} from 'react-icons/md';
import AudioPlayerUI from '../components/AudioPlayerUI';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import { getAllStotramCategories } from '../api/stotramCategory';
import {
  getAllStotramSubCategories,
  createStotramSubCategory,
  updateStotramSubCategory,
  deleteStotramSubCategory,
} from '../api/stotramSubCategory';

const unwrapData = (res, key) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (key && Array.isArray(res[key])) return res[key];
  if (key && res.data && Array.isArray(res.data[key])) return res.data[key];
  return [];
};

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

// Helper: Flatten a nested hierarchy tree into an ordered list with computed paths and levels
const flattenStotraTree = (nodes, parentPath = []) => {
  let result = [];
  if (!Array.isArray(nodes)) return result;
  for (const node of nodes) {
    const currentPath = [...parentPath, node.subCategoryName || node.title || 'Untitled'];
    const level = node.level || currentPath.length;
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isLeaf = !hasChildren;
    const childrenCount = hasChildren ? node.children.length : 0;
    result.push({
      ...node,
      level,
      isLeaf,
      childrenCount,
      path: currentPath,
      pathString: currentPath.join(' › '),
    });
    if (hasChildren) {
      result = result.concat(flattenStotraTree(node.children, currentPath));
    }
  }
  return result;
};

const emptyStotraForm = {
  categoryId: '',
  parentSubCategoryId: '',
  title: '',
  textEditor: '',
  audioFile: '',
  pdf: '',
  isFavorite: false,
};

const ManageStotram = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showConfirm } = useConfirmModal();

  // Selected filters
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  // Modals
  const [selectedStotraForPreview, setSelectedStotraForPreview] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingStotraId, setEditingStotraId] = useState(null);
  const [stotraForm, setStotraForm] = useState(emptyStotraForm);

  // Queries
  const {
    data: rawCategories,
    isLoading: isCatLoading,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ['stotramCategories'],
    queryFn: getAllStotramCategories,
  });

  const {
    data: rawStotras,
    isLoading: isStotrasLoading,
    refetch: refetchStotras,
  } = useQuery({
    queryKey: ['stotramSubCategories'],
    queryFn: () => getAllStotramSubCategories({ tree: true }),
  });

  const categories = useMemo(() => unwrapData(rawCategories, 'categories'), [rawCategories]);
  const rawTreeList = useMemo(() => unwrapData(rawStotras, 'subCategories'), [rawStotras]);

  // Flattened stotrams including all roots and nested children
  const stotras = useMemo(() => {
    return flattenStotraTree(rawTreeList);
  }, [rawTreeList]);

  // Filtered Stotras
  const filteredStotras = useMemo(() => {
    return stotras.filter((stotra) => {
      const cat = stotra.categoryId;
      const catId = typeof cat === 'object' && cat ? idOf(cat) : (cat || '');
      const catName = typeof cat === 'object' && cat ? (cat.categoryName || '') : '';

      // Category filter
      if (selectedCategory !== 'all') {
        const matchesId = catId === selectedCategory;
        const matchesName = catName.toLowerCase() === selectedCategory.toLowerCase();
        if (!matchesId && !matchesName) return false;
      }

      // Favorite filter
      if (favoriteOnly && !stotra.isFavorite) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const title = (stotra.title || stotra.subCategoryName || '').toLowerCase();
        const text = (stotra.textEditor || '').toLowerCase();
        const path = (stotra.pathString || '').toLowerCase();
        const matchesCategory = catName.toLowerCase().includes(q);

        return title.includes(q) || text.includes(q) || path.includes(q) || matchesCategory;
      }

      return true;
    });
  }, [stotras, selectedCategory, favoriteOnly, searchQuery]);

  // Hierarchy candidates for the Parent Selector dropdown inside modal
  const parentCandidates = useMemo(() => {
    if (!stotraForm.categoryId) return [];
    const subsInCat = stotras.filter(
      (s) => String(idOf(s.categoryId)) === String(stotraForm.categoryId)
    );
    if (editingStotraId) {
      return subsInCat.filter((s) => String(idOf(s)) !== String(editingStotraId) && (s.level || 1) < 4);
    }
    return subsInCat.filter((s) => (s.level || 1) < 4);
  }, [stotras, stotraForm.categoryId, editingStotraId]);

  // Statistics
  const stats = useMemo(() => {
    const total = stotras.length;
    const favorites = stotras.filter((s) => s.isFavorite).length;
    const hasAudio = stotras.filter((s) => Boolean(s.audioFile)).length;
    const hasPdf = stotras.filter((s) => Boolean(s.pdf)).length;
    const totalCats = categories.length;
    return { total, favorites, hasAudio, hasPdf, totalCats };
  }, [stotras, categories]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: createStotramSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      toast.success('Stotram added successfully!');
      closeEditModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create stotram');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateStotramSubCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      toast.success('Stotram updated successfully!');
      closeEditModal();
      if (selectedStotraForPreview) {
        setSelectedStotraForPreview(null);
      }
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update stotram');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteStotramSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      toast.success('Stotram deleted successfully!');
      if (selectedStotraForPreview) {
        setSelectedStotraForPreview(null);
      }
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete stotram');
    },
  });

  // Modal Handlers
  const openCreateModal = () => {
    setEditingStotraId(null);
    setStotraForm({
      ...emptyStotraForm,
      categoryId: categories.length > 0 ? idOf(categories[0]) : '',
      parentSubCategoryId: '',
    });
    setIsEditModalOpen(true);
  };

  const openEditModal = (stotra) => {
    const rawCat = stotra.categoryId;
    const catId = typeof rawCat === 'object' && rawCat ? idOf(rawCat) : (rawCat || '');
    const rawParent = stotra.parentSubCategoryId;
    const parentId = typeof rawParent === 'object' && rawParent ? idOf(rawParent) : (rawParent || stotra.parentId || '');

    setEditingStotraId(idOf(stotra));
    setStotraForm({
      categoryId: catId,
      parentSubCategoryId: parentId,
      title: stotra.title || stotra.subCategoryName || '',
      textEditor: stotra.textEditor || '',
      audioFile: stotra.audioFile || '',
      pdf: stotra.pdf || '',
      isFavorite: Boolean(stotra.isFavorite),
    });
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingStotraId(null);
    setStotraForm(emptyStotraForm);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();

    if (!stotraForm.categoryId) {
      toast.error('Please select a category');
      return;
    }
    if (!stotraForm.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!stotraForm.textEditor.trim()) {
      toast.error('Stotram lyrics/content is required');
      return;
    }

    const payload = {
      categoryId: stotraForm.categoryId.trim(),
      subCategoryName: stotraForm.title.trim(),
      title: stotraForm.title.trim(),
      textEditor: stotraForm.textEditor.trim(),
      audioFile: (stotraForm.audioFile || '').trim(),
      pdf: (stotraForm.pdf || '').trim(),
      isFavorite: Boolean(stotraForm.isFavorite),
    };

    if (stotraForm.parentSubCategoryId) {
      payload.parentSubCategoryId = stotraForm.parentSubCategoryId;
    }

    if (editingStotraId) {
      updateMutation.mutate({ id: editingStotraId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDeleteStotra = (stotra) => {
    const id = idOf(stotra);
    showConfirm(`Are you sure you want to delete "${stotra.title || stotra.subCategoryName || 'this stotram'}"?`, () => {
      deleteMutation.mutate(id);
    });
  };

  const toggleFavorite = (stotra, e) => {
    e.stopPropagation();
    const id = idOf(stotra);
    const cat = stotra.categoryId;
    const catId = typeof cat === 'object' && cat ? idOf(cat) : (cat || '');

    const payload = {
      categoryId: catId,
      subCategoryName: stotra.title || stotra.subCategoryName || '',
      title: stotra.title || stotra.subCategoryName || '',
      textEditor: stotra.textEditor || '',
      audioFile: stotra.audioFile || '',
      pdf: stotra.pdf || '',
      isFavorite: !stotra.isFavorite,
    };
    if (stotra.parentSubCategoryId) {
      payload.parentSubCategoryId = idOf(stotra.parentSubCategoryId);
    }
    updateMutation.mutate({ id, data: payload });
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="page-content animate-fade-in">
      {/* TOP HEADER */}
      <div className="top-header" style={{ margin: '-0.95rem -1.25rem 0.9rem -1.25rem' }}>
        <div>
          <h1 className="header-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <MdMusicNote size={21} />
            Manage Stotram & Library
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '0.1rem', marginBottom: 0 }}>
            Manage Vedic stotras, Sanskrit recitations, audio tracks, and devotional categories.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-outline"
            onClick={() => {
              refetchStotras();
              refetchCategories();
              toast.success('Stotram library refreshed');
            }}
            title="Refresh Library"
            style={{ padding: '0.42rem 0.65rem' }}
          >
            <MdRefresh size={16} />
          </button>

          <div className="view-toggle-group">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              title="List View"
            >
              <MdViewList size={17} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Card View"
            >
              <MdViewModule size={17} />
            </button>
          </div>

          <button
            className="btn btn-outline"
            onClick={() => navigate('/manage-stotram-categories')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.42rem 0.8rem' }}
          >
            <MdFolderOpen size={16} />
            Categories
          </button>

          <button
            className="btn btn-outline"
            onClick={() => navigate('/manage-stotram-subcategories')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.42rem 0.8rem' }}
          >
            <MdAccountTree size={16} />
            Sub Categories
          </button>

          <button
            className="btn btn-primary"
            onClick={openCreateModal}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.42rem 0.9rem' }}
          >
            <MdAdd size={17} />
            Upload Stotra
          </button>
        </div>
      </div>

      {/* COMPACT STAT PILLS + SEARCH & CATEGORY FILTER */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Total</span>
            <strong className="compact-stat-pill-val">{stats.total}</strong>
          </div>

          <button
            type="button"
            className={`compact-stat-pill clickable ${favoriteOnly ? 'active-warning' : ''}`}
            onClick={() => setFavoriteOnly((prev) => !prev)}
            title="Click to filter favorite stotrams"
          >
            <MdStar size={14} color="#EAB308" />
            <span className="compact-stat-pill-label">Favorites</span>
            <strong className="compact-stat-pill-val" style={{ color: '#B45309' }}>{stats.favorites}</strong>
          </button>

          <div className="compact-stat-pill">
            <MdAudiotrack size={14} color="#059669" />
            <span className="compact-stat-pill-label">Audio</span>
            <strong className="compact-stat-pill-val" style={{ color: '#047857' }}>{stats.hasAudio}</strong>
          </div>

          <div className="compact-stat-pill">
            <MdPictureAsPdf size={14} color="#DC2626" />
            <span className="compact-stat-pill-label">PDF</span>
            <strong className="compact-stat-pill-val" style={{ color: '#B91C1C' }}>{stats.hasPdf}</strong>
          </div>
        </div>

        <div className="compact-controls-right">
          <div className="compact-search-box">
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="text"
              placeholder="Search Stotram by title, path, shlokas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="compact-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="compact-search-clear"
                onClick={() => setSearchQuery('')}
              >
                <MdClose size={14} />
              </button>
            )}
          </div>

          <select
            className="compact-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={idOf(cat)} value={idOf(cat)}>
                {cat.categoryName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* CONTENT LISTING: TABLE OR GRID */}
      {isStotrasLoading || isCatLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '220px', color: 'var(--text-secondary)' }}>
          <div className="spinner" style={{ borderColor: 'var(--primary-color)', borderTopColor: 'transparent', width: '32px', height: '32px', borderWidth: '3px', marginBottom: '0.65rem' }} />
          <p style={{ fontWeight: 500, fontSize: '0.85rem' }}>Loading Stotram Library...</p>
        </div>
      ) : filteredStotras.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2.5rem 1.25rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'rgba(var(--primary-rgb), 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.9rem' }}>
            <MdLibraryBooks size={28} color="var(--primary-color)" />
          </div>
          <h2 style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem', fontSize: '1.05rem' }}>No Stotras Found</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.15rem', maxWidth: '380px', fontSize: '0.84rem' }}>
            {searchQuery || selectedCategory !== 'all' || favoriteOnly
              ? 'No Stotram matches your selected filters or search query.'
              : 'Your Stotram library is empty. Click below to add your first Stotram.'}
          </p>
          <button className="btn btn-primary" onClick={openCreateModal}>
            <MdAdd size={17} /> Upload New Stotra
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{filteredStotras.length}</strong> of <strong>{stotras.length}</strong> stotras
            </span>
          </div>

          <table className="clean-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th>Title & Path</th>
                <th>Category</th>
                <th>Attachments</th>
                <th style={{ width: '90px' }}>Favorite</th>
                <th style={{ textAlign: 'right', width: '130px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStotras.map((stotra, idx) => {
                const stotraId = idOf(stotra);
                const cat = stotra.categoryId;
                const catName = typeof cat === 'object' && cat ? cat.categoryName : categories.find((c) => idOf(c) === cat)?.categoryName;
                const plainText = stotra.textEditor ? stotra.textEditor.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';

                return (
                  <tr key={stotraId} style={{ cursor: 'pointer' }} onClick={() => setSelectedStotraForPreview(stotra)}>
                    <td style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{idx + 1}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {stotra.title || stotra.subCategoryName || 'Untitled Stotram'}
                        </strong>
                        {stotra.isFavorite && <MdStar color="#EAB308" size={14} title="Favorite" />}
                        {stotra.level && stotra.level > 1 && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              padding: '0.08rem 0.35rem',
                              borderRadius: '4px',
                              backgroundColor: '#EEF2FF',
                              color: '#4338CA',
                              border: '1px solid #C7D2FE',
                              fontWeight: 700,
                            }}
                          >
                            Level {stotra.level}
                          </span>
                        )}
                      </div>
                      {stotra.pathString && stotra.pathString !== (stotra.title || stotra.subCategoryName) && (
                        <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px', fontFamily: 'monospace' }}>
                          Path: {stotra.pathString}
                        </div>
                      )}
                      {plainText && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', maxWidth: '340px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                          {plainText}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          padding: '0.16rem 0.48rem',
                          borderRadius: '5px',
                          background: 'rgba(130, 0, 30, 0.08)',
                          color: 'var(--primary-color)',
                          border: '1px solid rgba(130, 0, 30, 0.14)',
                        }}
                      >
                        {catName || 'Devotional'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {stotra.audioFile ? (
                          <span style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '0.15rem 0.45rem', borderRadius: '5px', background: '#ECFDF5', color: '#047857', fontWeight: 600 }}>
                            <MdAudiotrack size={12} /> Audio
                          </span>
                        ) : null}
                        {stotra.pdf ? (
                          <span style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '0.15rem 0.45rem', borderRadius: '5px', background: '#EFF6FF', color: '#1D4ED8', fontWeight: 600 }}>
                            <MdPictureAsPdf size={12} /> PDF
                          </span>
                        ) : null}
                        {!stotra.audioFile && !stotra.pdf && (
                          <span style={{ fontSize: '0.74rem', color: '#9CA3AF' }}>—</span>
                        )}
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(stotra, e)}
                        className={`clean-flag-pill ${stotra.isFavorite ? 'is-fav' : ''}`}
                        title={stotra.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                      >
                        {stotra.isFavorite ? <MdStar size={12} /> : <MdStarBorder size={12} />}
                        {stotra.isFavorite ? 'Fav' : 'Normal'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
                        <button
                          type="button"
                          className="btn-icon-sm"
                          title="Preview"
                          onClick={() => setSelectedStotraForPreview(stotra)}
                        >
                          <MdVisibility size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm edit"
                          title="Edit"
                          onClick={() => openEditModal(stotra)}
                        >
                          <MdEdit size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          title="Delete"
                          onClick={() => handleDeleteStotra(stotra)}
                        >
                          <MdDeleteOutline size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="stotram-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(265px, 100%), 1fr))', gap: '0.75rem' }}>
          {filteredStotras.map((stotra) => {
            const stotraId = idOf(stotra);
            const cat = stotra.categoryId;
            const catName = typeof cat === 'object' && cat ? cat.categoryName : categories.find((c) => idOf(c) === cat)?.categoryName;

            return (
              <div
                key={stotraId}
                className="clean-card"
                style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', cursor: 'pointer' }}
                onClick={() => setSelectedStotraForPreview(stotra)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '0.12rem 0.4rem',
                        borderRadius: '4px',
                        background: 'rgba(130, 0, 30, 0.08)',
                        color: 'var(--primary-color)',
                        alignSelf: 'flex-start',
                      }}
                    >
                      {catName || 'Devotional'}
                    </span>
                    {stotra.level && stotra.level > 1 && (
                      <span style={{ fontSize: '0.64rem', color: '#4338CA', fontWeight: 600 }}>
                        Level {stotra.level}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(stotra, e)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
                    title={stotra.isFavorite ? 'Unfavorite' : 'Favorite'}
                  >
                    {stotra.isFavorite ? <MdStar size={18} color="#EAB308" /> : <MdStarBorder size={18} color="#9CA3AF" />}
                  </button>
                </div>

                <div>
                  <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {stotra.title || stotra.subCategoryName || 'Untitled Stotram'}
                  </h3>
                  {stotra.pathString && stotra.pathString !== (stotra.title || stotra.subCategoryName) && (
                    <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '2px' }}>
                      {stotra.pathString}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.35rem', marginTop: 'auto', paddingTop: '0.35rem', borderTop: '1px solid var(--border-color)', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: '0.3rem' }}>
                    {stotra.audioFile && <MdAudiotrack size={14} color="#059669" title="Audio Attached" />}
                    {stotra.pdf && <MdPictureAsPdf size={14} color="#DC2626" title="PDF Document" />}
                  </div>
                  <div style={{ display: 'inline-flex', gap: '0.25rem' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn-icon-sm edit"
                      onClick={() => openEditModal(stotra)}
                      title="Edit"
                    >
                      <MdEdit size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon-sm delete"
                      onClick={() => handleDeleteStotra(stotra)}
                      title="Delete"
                    >
                      <MdDeleteOutline size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: PREVIEW STOTRA WITH AUDIO PLAYER & CONTENT       */}
      {/* ======================================================== */}
      {selectedStotraForPreview && (
        <div className="modal-overlay" onClick={() => setSelectedStotraForPreview(null)}>
          <div
            className="modal-content glass-panel animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '640px', width: '92%', maxHeight: '90vh', overflowY: 'auto', padding: '1.15rem' }}
          >
            <div className="modal-header" style={{ padding: '0 0 0.7rem 0', marginBottom: '0.85rem' }}>
              <div>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: '600',
                    padding: '0.15rem 0.5rem',
                    borderRadius: '4px',
                    background: 'rgba(130, 0, 30, 0.08)',
                    color: 'var(--primary-color)',
                  }}
                >
                  {typeof selectedStotraForPreview.categoryId === 'object' && selectedStotraForPreview.categoryId
                    ? selectedStotraForPreview.categoryId.categoryName
                    : 'Stotram'}
                </span>
                <h2 className="modal-title" style={{ marginTop: '0.25rem', color: 'var(--primary-color)', fontSize: '1.05rem' }}>
                  {selectedStotraForPreview.title || selectedStotraForPreview.subCategoryName}
                </h2>
                {selectedStotraForPreview.pathString && (
                  <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px' }}>
                    Hierarchy: {selectedStotraForPreview.pathString}
                  </div>
                )}
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedStotraForPreview(null)}>
                <MdClose size={20} />
              </button>
            </div>

            {/* Audio Player if URL exists */}
            {selectedStotraForPreview.audioFile && (
              <div style={{ marginBottom: '0.95rem', background: 'var(--bg-color)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                  Recitation Audio Track
                </div>
                <AudioPlayerUI
                  title={selectedStotraForPreview.title}
                  audioUrl={selectedStotraForPreview.audioFile}
                />
              </div>
            )}

            {/* Stotram Text / Lyrics Content */}
            <div style={{ marginBottom: '0.95rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                Stotram Text / Recitation Content
              </div>
              <div
                style={{
                  background: '#FAFAFA',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '0.9rem',
                  fontSize: '0.92rem',
                  lineHeight: '1.65',
                  color: 'var(--text-primary)',
                  maxHeight: '280px',
                  overflowY: 'auto',
                  fontFamily: 'serif',
                }}
                dangerouslySetInnerHTML={{
                  __html: selectedStotraForPreview.textEditor || '<p>No content provided.</p>',
                }}
              />
            </div>

            {/* PDF Download link if available */}
            {selectedStotraForPreview.pdf && (
              <div style={{ marginBottom: '0.95rem' }}>
                <a
                  href={selectedStotraForPreview.pdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}
                >
                  <MdPictureAsPdf size={16} color="#EF4444" /> View PDF Document
                </a>
              </div>
            )}

            {/* Footer Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <button
                className="btn btn-outline"
                onClick={() => {
                  const s = selectedStotraForPreview;
                  setSelectedStotraForPreview(null);
                  openEditModal(s);
                }}
              >
                <MdEdit size={15} /> Edit Stotra
              </button>
              <button className="btn btn-primary" onClick={() => setSelectedStotraForPreview(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREATE / EDIT STOTRA (SUB CATEGORY)               */}
      {/* ======================================================== */}
      {isEditModalOpen && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div
            className="modal-content glass-panel animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '640px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
          >
            <div className="modal-header">
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MdMusicNote size={18} />
                {editingStotraId ? 'Edit Stotram' : 'Add New Stotram'}
              </h2>
              <button className="modal-close-btn" onClick={closeEditModal}>
                <MdClose size={20} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', overflowY: 'auto', flex: 1, padding: '1rem 1.15rem', gap: '0.7rem' }}>
              {/* Category */}
              <div className="input-group">
                <label className="input-label" htmlFor="stotra-cat">
                  Select Category <span style={{ color: 'var(--error-color)' }}>*</span>
                </label>
                <select
                  id="stotra-cat"
                  className="input-field"
                  value={stotraForm.categoryId}
                  onChange={(e) =>
                    setStotraForm({
                      ...stotraForm,
                      categoryId: e.target.value,
                      parentSubCategoryId: '', // reset parent when category changes
                    })
                  }
                  required
                >
                  <option value="" disabled>
                    Choose a category...
                  </option>
                  {categories.map((c) => (
                    <option key={idOf(c)} value={idOf(c)}>
                      {c.categoryName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Parent SubCategory (Optional Nesting) */}
              <div className="input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <label className="input-label" htmlFor="stotra-parent" style={{ marginBottom: 0 }}>
                    Parent SubCategory (Nesting)
                  </label>
                  <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                    Leave as None for Root Level 1
                  </span>
                </div>
                <select
                  id="stotra-parent"
                  className="input-field"
                  value={stotraForm.parentSubCategoryId}
                  onChange={(e) => setStotraForm({ ...stotraForm, parentSubCategoryId: e.target.value })}
                  disabled={!stotraForm.categoryId}
                >
                  <option value="">— None (Level 1 Root Stotra) —</option>
                  {parentCandidates.map((p) => {
                    const indent = '— '.repeat(Math.max(0, (p.level || 1) - 1));
                    return (
                      <option key={idOf(p)} value={idOf(p)}>
                        {indent}{p.subCategoryName || p.title} (Level {p.level})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Title */}
              <div className="input-group">
                <label className="input-label" htmlFor="stotra-title">
                  Stotram Title <span style={{ color: 'var(--error-color)' }}>*</span>
                </label>
                <input
                  id="stotra-title"
                  className="input-field"
                  placeholder="e.g. Shiv Tandav Stotram"
                  value={stotraForm.title}
                  onChange={(e) => setStotraForm({ ...stotraForm, title: e.target.value })}
                  required
                />
              </div>

              {/* Text / Content */}
              <div className="input-group">
                <label className="input-label" htmlFor="stotra-text">
                  Text Content / Sanskrit Lyrics <span style={{ color: 'var(--error-color)' }}>*</span>
                </label>
                <textarea
                  id="stotra-text"
                  className="input-field"
                  rows="6"
                  placeholder="Enter full Sanskrit shlokas, stotram text, or HTML content..."
                  value={stotraForm.textEditor}
                  onChange={(e) => setStotraForm({ ...stotraForm, textEditor: e.target.value })}
                  required
                  style={{ resize: 'vertical', fontFamily: 'serif' }}
                />
              </div>

              {/* Audio URL */}
              <div className="input-group">
                <label className="input-label" htmlFor="stotra-audio">
                  Audio File URL (.mp3 / stream link)
                </label>
                <input
                  id="stotra-audio"
                  type="url"
                  className="input-field"
                  placeholder="https://example.com/audio/stotra.mp3"
                  value={stotraForm.audioFile}
                  onChange={(e) => setStotraForm({ ...stotraForm, audioFile: e.target.value })}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  Direct MP3 or audio stream URL for in-app audio recitation player.
                </span>
              </div>

              {/* PDF URL */}
              <div className="input-group">
                <label className="input-label" htmlFor="stotra-pdf">
                  PDF Document URL
                </label>
                <input
                  id="stotra-pdf"
                  type="url"
                  className="input-field"
                  placeholder="https://example.com/pdf/stotra.pdf"
                  value={stotraForm.pdf}
                  onChange={(e) => setStotraForm({ ...stotraForm, pdf: e.target.value })}
                />
              </div>

              {/* Is Favorite */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', userSelect: 'none', marginTop: '0.25rem' }}>
                <input
                  type="checkbox"
                  checked={stotraForm.isFavorite}
                  onChange={(e) => setStotraForm({ ...stotraForm, isFavorite: e.target.checked })}
                />
                <span style={{ fontWeight: '600', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <MdStar color="#EAB308" /> Mark as Favorite
                </span>
              </label>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.35rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-outline" onClick={closeEditModal} disabled={isSaving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  <MdSave size={16} />
                  {isSaving ? 'Saving...' : editingStotraId ? 'Update Stotra' : 'Save Stotra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageStotram;
