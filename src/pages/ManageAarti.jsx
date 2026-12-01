import React, { useState, useMemo, useCallback } from 'react';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import AudioPlayerUI from '../components/AudioPlayerUI';
import {
  MdAdd,
  MdPlayArrow,
  MdClose,
  MdEdit,
  MdDelete,
  MdMusicNote,
  MdSearch,
  MdViewList,
  MdViewModule,
  MdPictureAsPdf,
  MdAccountTree,
  MdFolderOpen,
} from 'react-icons/md';
import { getAllAartis, createAarti, updateAarti, deleteAarti } from '../api/aarti';
import { getAllAartiCategories, createAartiCategory } from '../api/aartiCategory';
import { getAllAartiSubCategories } from '../api/aartiSubCategory';

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

// Helper: Recursively flatten a nested subcategory tree into an ordered list with depth and leaf flags
const flattenSubCategoryTree = (nodes, depth = 0, parentPath = []) => {
  let out = [];
  if (!Array.isArray(nodes)) return out;
  for (const n of nodes) {
    const p = [...parentPath, n.subCategoryName || 'Untitled'];
    const level = n.level || depth + 1;
    const hasChildren = Array.isArray(n.children) && n.children.length > 0;
    const isLeaf = !hasChildren;
    const childrenCount = hasChildren ? n.children.length : 0;

    out.push({
      ...n,
      depth,
      level,
      isLeaf,
      childrenCount,
      path: p,
      pathString: p.join(' › '),
    });
    if (hasChildren) {
      out = out.concat(flattenSubCategoryTree(n.children, depth + 1, p));
    }
  }
  return out;
};

const ManageAarti = () => {
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [playingAarti, setPlayingAarti] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    aartiCategoryId: '',
    subCategoryId: '',
    content: '',
    textEditor: '',
  });

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [files, setFiles] = useState({
    audioFile: null,
    aartiImage: null,
    pdf: null,
  });

  // Queries
  const { data: rawAartis = [], isLoading } = useQuery({
    queryKey: ['aartis'],
    queryFn: getAllAartis,
  });

  const { data: rawCategories = [] } = useQuery({
    queryKey: ['aartiCategories'],
    queryFn: getAllAartiCategories,
  });

  const { data: rawSubCategories = [] } = useQuery({
    queryKey: ['aartiSubCategories'],
    queryFn: () => getAllAartiSubCategories({ tree: true }),
  });

  const aartis = useMemo(
    () => (Array.isArray(rawAartis) ? rawAartis : rawAartis?.data || rawAartis?.aartis || []),
    [rawAartis]
  );

  const categories = useMemo(
    () => (Array.isArray(rawCategories) ? rawCategories : rawCategories?.data || rawCategories?.categories || []),
    [rawCategories]
  );

  const subCategories = useMemo(
    () => (Array.isArray(rawSubCategories) ? rawSubCategories : rawSubCategories?.data || rawSubCategories?.subCategories || []),
    [rawSubCategories]
  );

  // All flattened subcategories across all categories for quick name/path resolution
  const allFlattenedSubCategories = useMemo(() => {
    return flattenSubCategoryTree(subCategories);
  }, [subCategories]);

  // Hierarchically ordered subcategories for the currently selected category in form
  const orderedSubCategories = useMemo(() => {
    if (!formData.aartiCategoryId) return [];
    const subsInCat = subCategories.filter(
      (sub) => String(idOf(sub.categoryId)) === String(formData.aartiCategoryId)
    );

    const hasPrebuiltChildren = subsInCat.some(
      (s) => Array.isArray(s.children) && s.children.length > 0
    );

    if (hasPrebuiltChildren) {
      const roots = subsInCat.filter((s) => {
        const pId = s.parentSubCategoryId
          ? idOf(s.parentSubCategoryId)
          : (s.parentId ? idOf(s.parentId) : null);
        return !pId;
      });
      return flattenSubCategoryTree(roots.length > 0 ? roots : subsInCat);
    }

    // Reconstruct tree from flat if needed
    const map = new Map();
    subsInCat.forEach((s) => map.set(String(idOf(s)), { ...s, children: [] }));
    const reconstructedRoots = [];
    subsInCat.forEach((s) => {
      const pId = s.parentSubCategoryId
        ? String(idOf(s.parentSubCategoryId))
        : (s.parentId ? String(idOf(s.parentId)) : null);
      const cur = map.get(String(idOf(s)));
      if (pId && map.has(pId)) {
        map.get(pId).children.push(cur);
      } else {
        reconstructedRoots.push(cur);
      }
    });

    return flattenSubCategoryTree(reconstructedRoots);
  }, [subCategories, formData.aartiCategoryId]);

  const selectedSubCategoryObj = useMemo(() => {
    if (!formData.subCategoryId) return null;
    return (
      orderedSubCategories.find(
        (s) => String(idOf(s)) === String(formData.subCategoryId)
      ) ||
      allFlattenedSubCategories.find(
        (s) => String(idOf(s)) === String(formData.subCategoryId)
      ) ||
      null
    );
  }, [orderedSubCategories, allFlattenedSubCategories, formData.subCategoryId]);

  const getCategoryInfo = useCallback((aarti) => {
    if (!aarti.aartiCategoryId) return { id: '', name: 'No Category' };
    if (typeof aarti.aartiCategoryId === 'object' && aarti.aartiCategoryId !== null) {
      return {
        id: aarti.aartiCategoryId._id || aarti.aartiCategoryId.id || '',
        name: aarti.aartiCategoryId.categoryName || 'Unknown Category',
      };
    }
    const category = categories.find((c) => (c._id || c.id) === aarti.aartiCategoryId);
    return {
      id: aarti.aartiCategoryId,
      name: category ? category.categoryName : String(aarti.aartiCategoryId),
    };
  }, [categories]);

  const getSubCategoryInfo = useCallback((aarti) => {
    const rawSub = aarti.subCategoryId || aarti.aartiSubCategoryId;
    if (!rawSub) return null;
    if (typeof rawSub === 'object' && rawSub !== null) {
      const subId = idOf(rawSub);
      const matched = allFlattenedSubCategories.find((s) => String(idOf(s)) === String(subId));
      return {
        id: subId,
        name: rawSub.subCategoryName || matched?.subCategoryName || 'SubCategory',
        pathString: matched?.pathString || rawSub.subCategoryName || '',
        level: rawSub.level || matched?.level || 1,
      };
    }
    const matched = allFlattenedSubCategories.find((s) => String(idOf(s)) === String(rawSub));
    if (matched) {
      return {
        id: rawSub,
        name: matched.subCategoryName,
        pathString: matched.pathString,
        level: matched.level || 1,
      };
    }
    return { id: rawSub, name: 'SubCategory', pathString: '', level: 1 };
  }, [allFlattenedSubCategories]);

  const filteredAartis = useMemo(() => {
    return aartis.filter((aarti) => {
      const catInfo = getCategoryInfo(aarti);
      if (selectedCategory !== 'all' && catInfo.id !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const title = (aarti.title || '').toLowerCase();
        const content = (aarti.content || '').toLowerCase();
        const catName = (catInfo.name || '').toLowerCase();
        const subInfo = getSubCategoryInfo(aarti);
        const subName = (subInfo?.name || '').toLowerCase();
        const subPath = (subInfo?.pathString || '').toLowerCase();
        return title.includes(q) || content.includes(q) || catName.includes(q) || subName.includes(q) || subPath.includes(q);
      }
      return true;
    });
  }, [aartis, getCategoryInfo, getSubCategoryInfo, selectedCategory, searchQuery]);

  const aartiStats = useMemo(() => {
    return {
      total: aartis.length,
      categories: categories.length,
      withAudio: aartis.filter((a) => Boolean(a.audioFile)).length,
      withPdf: aartis.filter((a) => Boolean(a.pdf)).length,
    };
  }, [aartis, categories]);

  const createMutation = useMutation({
    mutationFn: createAarti,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aartis'] });
      toast.success('Aarti created successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Error creating Aarti');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateAarti(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aartis'] });
      toast.success('Aarti updated successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Error updating Aarti');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAarti,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aartis'] });
      toast.success('Aarti deleted successfully');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Error deleting Aarti');
    },
  });

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setFiles({ ...files, [e.target.name]: e.target.files[0] });
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormData({
      title: '',
      aartiCategoryId: categories.length > 0 ? idOf(categories[0]) : '',
      subCategoryId: '',
      content: '',
      textEditor: '',
    });
    setFiles({ audioFile: null, aartiImage: null, pdf: null });
    setIsModalOpen(true);
  };

  const openEditModal = (aarti) => {
    setEditingId(aarti._id || aarti.id);
    const catId = aarti.aartiCategoryId;
    const subId = aarti.subCategoryId || aarti.aartiSubCategoryId;
    setFormData({
      title: aarti.title || '',
      aartiCategoryId: (typeof catId === 'object' && catId !== null ? (catId._id || catId.id) : catId) || '',
      subCategoryId: (typeof subId === 'object' && subId !== null ? (subId._id || subId.id) : subId) || '',
      content: aarti.content || '',
      textEditor: aarti.textEditor || '',
    });
    setFiles({ audioFile: null, aartiImage: null, pdf: null });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.aartiCategoryId) {
      toast.error('Please select an Aarti Category');
      return;
    }

    if (!formData.title.trim()) {
      toast.error('Please enter an Aarti title');
      return;
    }

    // Leaf subcategory validation rule
    if (orderedSubCategories.length > 0) {
      if (!formData.subCategoryId) {
        toast.error('Please select a sub category');
        return;
      }
      if (selectedSubCategoryObj && !selectedSubCategoryObj.isLeaf) {
        toast.error(
          `"${selectedSubCategoryObj.subCategoryName}" has ${selectedSubCategoryObj.childrenCount} nested subcategories. You must select the final (deepest) subcategory to upload Aarti.`
        );
        return;
      }
    }

    const data = new FormData();
    data.append('title', formData.title.trim());
    data.append('aartiCategoryId', formData.aartiCategoryId);
    if (formData.subCategoryId) {
      data.append('subCategoryId', formData.subCategoryId);
      data.append('aartiSubCategoryId', formData.subCategoryId);
    }
    data.append('content', formData.content.trim());
    data.append('textEditor', formData.textEditor || '');

    if (files.audioFile) data.append('audioFile', files.audioFile);
    if (files.aartiImage) data.append('aartiImage', files.aartiImage);
    if (files.pdf) data.append('pdf', files.pdf);

    if (editingId) {
      updateMutation.mutate({ id: editingId, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDelete = (id) => {
    showConfirm('Are you sure you want to delete this Aarti?', () => {
      deleteMutation.mutate(id);
    });
  };

  const getImageUrl = (aarti) => {
    if (aarti.aartiImage) {
      if (aarti.aartiImage.startsWith('http')) return aarti.aartiImage;
      const API_URL = import.meta.env.DEV ? '/api-proxy' : 'https://backend.viprasaarthi.com';
      return `${API_URL}/${aarti.aartiImage}`;
    }
    return 'https://images.unsplash.com/photo-1579564639904-e5357c9ee364?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=60';
  };

  return (
    <div className="page-content animate-fade-in">
      <div className="top-header" style={{ margin: '-0.95rem -1.25rem 0.9rem -1.25rem' }}>
        <h1 className="header-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <MdMusicNote size={21} /> Manage Aarti
        </h1>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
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
              title="Card Grid View"
            >
              <MdViewModule size={17} />
            </button>
          </div>
          <button className="btn btn-outline" onClick={() => navigate('/manage-aarti-categories')}>
            <MdFolderOpen size={16} /> Categories
          </button>
          <button className="btn btn-outline" onClick={() => navigate('/manage-aarti-subcategories')}>
            <MdAccountTree size={16} /> Sub Categories
          </button>
          <button className="btn btn-primary" onClick={openAddModal}>
            <MdAdd size={17} /> Add Aarti
          </button>
        </div>
      </div>

      {/* Compact Stat Pills + Search & Filter Bar */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Total</span>
            <strong className="compact-stat-pill-val">{aartiStats.total}</strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Categories</span>
            <strong className="compact-stat-pill-val">{aartiStats.categories}</strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">With Audio</span>
            <strong className="compact-stat-pill-val" style={{ color: '#059669' }}>
              {aartiStats.withAudio}
            </strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">With PDF</span>
            <strong className="compact-stat-pill-val" style={{ color: '#DC2626' }}>
              {aartiStats.withPdf}
            </strong>
          </div>
        </div>

        <div className="compact-controls-right">
          <div className="compact-search-box">
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="text"
              placeholder="Search Aarti by title, subcategory, lyrics..."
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
              <option key={cat._id || cat.id} value={cat._id || cat.id}>
                {cat.categoryName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '220px', color: 'var(--text-secondary)' }}>
          <div className="spinner" style={{ borderColor: 'var(--primary-color)', borderTopColor: 'transparent', width: '32px', height: '32px', borderWidth: '3px', marginBottom: '0.65rem' }} />
          <p style={{ fontWeight: 500, fontSize: '0.85rem' }}>Loading Aartis...</p>
        </div>
      ) : filteredAartis.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'rgba(var(--primary-rgb), 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.9rem' }}>
            <MdPlayArrow size={28} color="var(--primary-color)" />
          </div>
          <h2 style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem', fontSize: '1.05rem' }}>No Aartis Found</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.15rem', maxWidth: '380px', fontSize: '0.84rem' }}>
            {searchQuery || selectedCategory !== 'all'
              ? 'No Aartis match your current search or category filter.'
              : 'Your Aarti library is currently empty. Click the button below to add your first Aarti.'}
          </p>
          <button className="btn btn-primary" onClick={openAddModal}>
            <MdAdd size={17} /> Add New Aarti
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{filteredAartis.length}</strong> of <strong>{aartis.length}</strong> aartis
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th style={{ width: '64px' }}>Cover</th>
                <th>Title & Content</th>
                <th>Category & SubCategory</th>
                <th>Audio</th>
                <th>PDF</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAartis.map((aarti) => {
                const { name: categoryName } = getCategoryInfo(aarti);
                const subInfo = getSubCategoryInfo(aarti);

                return (
                  <tr key={aarti._id || aarti.id}>
                    <td>
                      <img
                        src={getImageUrl(aarti)}
                        alt={aarti.title}
                        style={{ width: '44px', height: '34px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-color)' }}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{aarti.title}</div>
                      {aarti.content && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                          {aarti.content}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '0.14rem 0.45rem',
                            borderRadius: '4px',
                            background: 'rgba(130, 0, 30, 0.08)',
                            color: 'var(--primary-color)',
                            border: '1px solid rgba(130, 0, 30, 0.14)',
                          }}
                        >
                          {categoryName}
                        </span>
                        {subInfo && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 600,
                              padding: '0.1rem 0.4rem',
                              borderRadius: '4px',
                              background: '#ECFDF5',
                              color: '#065F46',
                              border: '1px solid #A7F3D0',
                            }}
                            title={`Hierarchy: ${subInfo.pathString}`}
                          >
                            ✓ {subInfo.pathString || subInfo.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      {aarti.audioFile ? (
                        <button
                          type="button"
                          onClick={() => setPlayingAarti(aarti)}
                          className="clean-flag-pill is-active"
                          title="Play Aarti Audio"
                        >
                          <MdPlayArrow size={13} /> Play Audio
                        </button>
                      ) : (
                        <span style={{ color: '#9CA3AF', fontSize: '0.75rem' }}>—</span>
                      )}
                    </td>
                    <td>
                      {aarti.pdf ? (
                        <a
                          href={aarti.pdf.startsWith('http') ? aarti.pdf : `${import.meta.env.DEV ? '/api-proxy' : 'https://backend.viprasaarthi.com'}/${aarti.pdf}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '0.18rem 0.48rem',
                            borderRadius: '5px',
                            background: '#FEF2F2',
                            color: '#DC2626',
                            border: '1px solid #FECACA',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          <MdPictureAsPdf size={13} /> PDF
                        </a>
                      ) : (
                        <span style={{ color: '#9CA3AF', fontSize: '0.75rem' }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
                        <button
                          type="button"
                          className="btn-icon-sm edit"
                          title="Edit Aarti"
                          onClick={() => openEditModal(aarti)}
                        >
                          <MdEdit size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          title="Delete Aarti"
                          onClick={() => handleDelete(aarti._id || aarti.id)}
                        >
                          <MdDelete size={15} />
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
        <div className="aarti-grid">
          {filteredAartis.map((aarti) => {
            const { name: categoryName } = getCategoryInfo(aarti);
            const subInfo = getSubCategoryInfo(aarti);

            return (
              <div key={aarti._id || aarti.id} className="aarti-large-card glass-panel" style={{ position: 'relative' }}>
                <div className="aarti-image-container">
                  <img src={getImageUrl(aarti)} alt={aarti.title} className="aarti-image" />
                  <div className="aarti-overlay">
                    <div className="aarti-top-actions">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span className="badge">{categoryName}</span>
                        {subInfo && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              padding: '0.1rem 0.35rem',
                              borderRadius: '4px',
                              backgroundColor: 'rgba(16, 185, 129, 0.9)',
                              color: '#ffffff',
                              fontWeight: 700,
                            }}
                          >
                            ✓ {subInfo.name}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="aarti-favorite-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(aarti);
                          }}
                          style={{ width: '36px', height: '36px', color: 'var(--secondary-color)' }}
                        >
                          <MdEdit size={18} />
                        </button>
                        <button
                          className="aarti-favorite-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(aarti._id || aarti.id);
                          }}
                          style={{ width: '36px', height: '36px', color: 'var(--error-color)' }}
                        >
                          <MdDelete size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="aarti-bottom-info">
                      <h3 className="aarti-card-title">{aarti.title}</h3>
                      {aarti.audioFile && (
                        <button
                          className="aarti-play-btn"
                          onClick={() => setPlayingAarti(aarti)}
                        >
                          <MdPlayArrow size={32} color="#fff" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Aarti Creation / Editing Modal */}
      {isModalOpen && createPortal(
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '720px', width: '92%' }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontWeight: 700 }}>
                {editingId ? 'Edit Aarti Details' : 'Add New Aarti'}
              </h2>
              <button className="modal-close-btn" type="button" onClick={closeModal}>
                <MdClose size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '1rem 1.25rem' }}>
              <form onSubmit={handleSubmit} className="responsive-form-grid-2">
                <div className="input-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <label className="input-label">Aarti Title *</label>
                  <input
                    type="text"
                    name="title"
                    className="input-field"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="Enter the title of the Aarti"
                    required
                  />
                </div>

                {/* Aarti Category Selector */}
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Aarti Category *</label>
                  <select
                    name="aartiCategoryId"
                    className="input-field"
                    value={formData.aartiCategoryId}
                    onChange={(e) => {
                      if (e.target.value === 'ADD_NEW') {
                        setCatModalOpen(true);
                      } else {
                        setFormData({
                          ...formData,
                          aartiCategoryId: e.target.value,
                          subCategoryId: '',
                        });
                      }
                    }}
                    required
                  >
                    <option value="" disabled>Select a category</option>
                    {categories.map((cat) => (
                      <option key={cat._id || cat.id} value={cat._id || cat.id}>
                        {cat.categoryName}
                      </option>
                    ))}
                    <option value="ADD_NEW" style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>
                      + Add New Category
                    </option>
                  </select>
                </div>

                {/* Aarti Sub Category Selector (Hierarchical with Leaf Validation) */}
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                    <label className="input-label" style={{ marginBottom: 0 }}>
                      Sub Category {orderedSubCategories.length > 0 ? '*' : '(Optional)'}
                    </label>
                    {orderedSubCategories.length > 0 && (
                      <span style={{ fontSize: '0.68rem', color: '#B45309', fontWeight: 600 }}>
                        Must select final subcategory
                      </span>
                    )}
                  </div>
                  <select
                    name="subCategoryId"
                    className="input-field"
                    value={formData.subCategoryId}
                    onChange={handleInputChange}
                    disabled={!formData.aartiCategoryId || orderedSubCategories.length === 0}
                    required={orderedSubCategories.length > 0}
                  >
                    <option value="">
                      {!formData.aartiCategoryId
                        ? 'Select a category first'
                        : orderedSubCategories.length === 0
                        ? 'No subcategories in this category'
                        : '— Select Final Sub Category —'}
                    </option>
                    {orderedSubCategories.map((sub) => {
                      const indent = '    '.repeat(Math.max(0, (sub.level || 1) - 1));
                      if (!sub.isLeaf) {
                        return (
                          <option
                            key={idOf(sub)}
                            value={idOf(sub)}
                            disabled
                            style={{
                              fontStyle: 'italic',
                              color: '#9CA3AF',
                              backgroundColor: '#F8FAFC',
                            }}
                          >
                            📁 {indent ? indent + '├── ' : ''}{sub.subCategoryName} (Branch - choose nested child below)
                          </option>
                        );
                      }
                      return (
                        <option
                          key={idOf(sub)}
                          value={idOf(sub)}
                          style={{
                            fontWeight: 600,
                            color: '#111827',
                          }}
                        >
                          🎯 {indent ? indent + '└── ' : ''}{sub.subCategoryName} [FINAL TARGET] ✓
                        </option>
                      );
                    })}
                  </select>

                  {/* Target Selected feedback card */}
                  {selectedSubCategoryObj && selectedSubCategoryObj.isLeaf ? (
                    <div
                      style={{
                        marginTop: '0.35rem',
                        padding: '0.35rem 0.65rem',
                        backgroundColor: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        borderRadius: '5px',
                        fontSize: '0.74rem',
                        color: '#065F46',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <span>✓</span>
                      <span>
                        Target Selected: <strong>{selectedSubCategoryObj.pathString}</strong> (Level {selectedSubCategoryObj.level} Final SubCategory — Ready for Aarti)
                      </span>
                    </div>
                  ) : selectedSubCategoryObj && !selectedSubCategoryObj.isLeaf ? (
                    <div
                      style={{
                        marginTop: '0.35rem',
                        padding: '0.35rem 0.65rem',
                        backgroundColor: '#FEF2F2',
                        border: '1px solid #FECACA',
                        borderRadius: '5px',
                        fontSize: '0.74rem',
                        color: '#991B1B',
                      }}
                    >
                      ⚠ "{selectedSubCategoryObj.subCategoryName}" is a parent branch with {selectedSubCategoryObj.childrenCount} nested subcategories. Please select a final leaf subcategory.
                    </div>
                  ) : null}
                </div>

                <div className="input-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <label className="input-label">Content (Sanskrit / Hindi)</label>
                  <textarea
                    name="content"
                    className="input-field"
                    rows="3"
                    value={formData.content}
                    onChange={handleInputChange}
                    placeholder="Enter the full text of the Aarti..."
                    style={{ resize: 'vertical' }}
                  />
                </div>

                <div className="input-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <label className="input-label">Text Editor (HTML/Rich Text)</label>
                  <textarea
                    name="textEditor"
                    className="input-field"
                    rows="3"
                    value={formData.textEditor}
                    onChange={handleInputChange}
                    placeholder="Enter rich text or HTML content here..."
                    style={{ resize: 'vertical', fontFamily: 'monospace' }}
                  />
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Aarti Cover Image</label>
                  <div
                    style={{
                      border: '1.5px dashed var(--border-color)',
                      borderRadius: '6px',
                      padding: '0.75rem',
                      textAlign: 'center',
                      backgroundColor: '#F9FAFB',
                      transition: 'all 0.2s',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                    }}
                    onClick={() => document.getElementById('aartiImageUpload').click()}
                    onMouseOver={(e) => (e.currentTarget.style.borderColor = 'var(--primary-color)')}
                    onMouseOut={(e) => (e.currentTarget.style.borderColor = 'var(--border-color)')}
                  >
                    <input
                      id="aartiImageUpload"
                      type="file"
                      name="aartiImage"
                      style={{ display: 'none' }}
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                    <p style={{ color: 'var(--text-secondary)', fontWeight: 500, margin: 0 }}>
                      {files.aartiImage ? files.aartiImage.name : 'Click to upload image'}
                    </p>
                  </div>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Audio File</label>
                  <div
                    style={{
                      border: '1.5px dashed var(--border-color)',
                      borderRadius: '6px',
                      padding: '0.75rem',
                      textAlign: 'center',
                      backgroundColor: '#F9FAFB',
                      transition: 'all 0.2s',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                    }}
                    onClick={() => document.getElementById('audioFileUpload').click()}
                    onMouseOver={(e) => (e.currentTarget.style.borderColor = 'var(--primary-color)')}
                    onMouseOut={(e) => (e.currentTarget.style.borderColor = 'var(--border-color)')}
                  >
                    <input
                      id="audioFileUpload"
                      type="file"
                      name="audioFile"
                      style={{ display: 'none' }}
                      accept="audio/*"
                      onChange={handleFileChange}
                    />
                    <p style={{ color: 'var(--text-secondary)', fontWeight: 500, margin: 0 }}>
                      {files.audioFile ? files.audioFile.name : 'Click to upload audio (MP3)'}
                    </p>
                  </div>
                </div>

                <div className="input-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <label className="input-label">PDF Document</label>
                  <div
                    style={{
                      border: '1.5px dashed var(--border-color)',
                      borderRadius: '6px',
                      padding: '0.75rem',
                      textAlign: 'center',
                      backgroundColor: '#F9FAFB',
                      transition: 'all 0.2s',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                    }}
                    onClick={() => document.getElementById('pdfUpload').click()}
                    onMouseOver={(e) => (e.currentTarget.style.borderColor = 'var(--primary-color)')}
                    onMouseOut={(e) => (e.currentTarget.style.borderColor = 'var(--border-color)')}
                  >
                    <input
                      id="pdfUpload"
                      type="file"
                      name="pdf"
                      style={{ display: 'none' }}
                      accept="application/pdf"
                      onChange={handleFileChange}
                    />
                    <p style={{ color: 'var(--text-secondary)', fontWeight: 500, margin: 0 }}>
                      {files.pdf ? files.pdf.name : 'Click to upload PDF'}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '0.6rem',
                    marginTop: '0.35rem',
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '0.85rem',
                  }}
                >
                  <button type="button" className="btn btn-outline" onClick={closeModal}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={createMutation.isPending || updateMutation.isPending}
                  >
                    {createMutation.isPending || updateMutation.isPending
                      ? 'Saving...'
                      : editingId
                      ? 'Update Aarti'
                      : 'Save Aarti'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Category Quick Creation Modal */}
      {catModalOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 110 }} onClick={() => setCatModalOpen(false)}>
          <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '380px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Add Category</h2>
              <button className="modal-close-btn" type="button" onClick={() => setCatModalOpen(false)}>
                <MdClose size={20} />
              </button>
            </div>
            <form
              className="modal-body"
              onSubmit={async (e) => {
                e.preventDefault();
                const loadingToast = toast.loading('Creating category...');
                try {
                  const res = await createAartiCategory({ categoryName: newCatName.trim() });
                  queryClient.invalidateQueries({ queryKey: ['aartiCategories'] });
                  toast.success('Category created', { id: loadingToast });
                  const newId = res?.data?._id || res?.data?.id || res?._id || res?.id || res?.category?._id || res?.category?.id;
                  if (newId) handleInputChange({ target: { name: 'aartiCategoryId', value: String(newId) } });
                  setCatModalOpen(false);
                  setNewCatName('');
                } catch {
                  toast.error('Failed to create category', { id: loadingToast });
                }
              }}
            >
              <div className="input-group">
                <label className="input-label">Category Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setCatModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Audio Player modal */}
      {playingAarti && (
        <AudioPlayerUI
          audioUrl={
            playingAarti.audioFile?.startsWith('http')
              ? playingAarti.audioFile
              : `${import.meta.env.DEV ? '/api-proxy' : 'https://backend.viprasaarthi.com'}/${playingAarti.audioFile}`
          }
          title={playingAarti.title}
          onClose={() => setPlayingAarti(null)}
        />
      )}
    </div>
  );
};

export default ManageAarti;
