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
  MdCollections,
  MdCloudUpload,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import {
  createMandalam,
  getAllMandalams,
  getMandalamById,
  updateMandalam,
  deleteMandalam,
} from '../api/mandalam';

const idOf = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  return val._id || val.id || '';
};

const getImagesArray = (item) => {
  if (!item) return [];
  if (Array.isArray(item.images)) return item.images.filter(Boolean);
  if (Array.isArray(item.imageUrls)) return item.imageUrls.filter(Boolean);
  if (item.image) return [item.image];
  return [];
};

const ManageMandalam = () => {
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('table'); // Default list view

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [existingImages, setExistingImages] = useState([]);

  const [viewingId, setViewingId] = useState(null);

  const { data: rawMandalams = [], isLoading } = useQuery({
    queryKey: ['mandalams'],
    queryFn: () => getAllMandalams({ limit: 500 }),
  });

  const { data: rawViewDetail, isLoading: isLoadingView } = useQuery({
    queryKey: ['mandalamDetail', viewingId],
    queryFn: () => getMandalamById(viewingId),
    enabled: Boolean(viewingId),
  });

  const mandalams = useMemo(() => {
    const list =
      Array.isArray(rawMandalams)
        ? rawMandalams
        : rawMandalams?.data || rawMandalams?.mandalams || [];
    return Array.isArray(list) ? list : [];
  }, [rawMandalams]);

  const filteredMandalams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mandalams;
    return mandalams.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
    );
  }, [mandalams, searchQuery]);

  // Cleanup object URLs on unmount/change
  useEffect(() => {
    return () => {
      filePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [filePreviews]);

  const createMutation = useMutation({
    mutationFn: createMandalam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      toast.success('Mandalam created successfully');
      closeModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create Mandalam'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, formData }) => updateMandalam(id, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mandalams'] });
      if (editingId) queryClient.invalidateQueries({ queryKey: ['mandalamDetail', editingId] });
      toast.success('Mandalam updated successfully');
      closeModal();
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

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setSelectedFiles([]);
    setFilePreviews([]);
    setExistingImages([]);
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(idOf(item));
    setTitle(item.title || '');
    setDescription(item.description || '');
    setSelectedFiles([]);
    setFilePreviews([]);
    setExistingImages(getImagesArray(item));
    setIsFormOpen(true);
  };

  const closeModal = () => {
    filePreviews.forEach((url) => URL.revokeObjectURL(url));
    setIsFormOpen(false);
    setEditingId(null);
    setTitle('');
    setDescription('');
    setSelectedFiles([]);
    setFilePreviews([]);
    setExistingImages([]);
  };

  const handleFilesChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    const combined = [...selectedFiles, ...incoming];
    if (combined.length > 10) {
      toast.error('You can upload a maximum of 10 images');
      const trimmed = combined.slice(0, 10);
      filePreviews.forEach((u) => URL.revokeObjectURL(u));
      setSelectedFiles(trimmed);
      setFilePreviews(trimmed.map((f) => URL.createObjectURL(f)));
    } else {
      filePreviews.forEach((u) => URL.revokeObjectURL(u));
      setSelectedFiles(combined);
      setFilePreviews(combined.map((f) => URL.createObjectURL(f)));
    }
    e.target.value = '';
  };

  const removeSelectedFile = (idx) => {
    const nextFiles = selectedFiles.filter((_, i) => i !== idx);
    filePreviews.forEach((u) => URL.revokeObjectURL(u));
    setSelectedFiles(nextFiles);
    setFilePreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!editingId && selectedFiles.length === 0) {
      toast.error('Please upload at least 1 image (up to 10 images)');
      return;
    }
    if (selectedFiles.length > 10) {
      toast.error('Maximum 10 images allowed');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    selectedFiles.forEach((file) => {
      formData.append('images', file);
    });

    if (editingId) {
      updateMutation.mutate({ id: editingId, formData });
    } else {
      createMutation.mutate(formData);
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
            Manage Mandalam diagrams, descriptions, and multi-image galleries (1–10 images)
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <MdAdd size={16} /> Add Mandalam
        </button>
      </div>

      {/* Controls */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Total Mandalams</span>
            <strong className="compact-stat-pill-val">{mandalams.length}</strong>
          </div>
        </div>

        <div className="compact-filter-toolbar">
          <div className="compact-search-wrap" style={{ maxWidth: '280px' }}>
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="search"
              className="compact-search-input"
              placeholder="Search Mandalam title or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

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

      {/* Content */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
        </div>
      ) : filteredMandalams.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2.2rem', textAlign: 'center' }}>
          <MdCollections size={44} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
          <h3 style={{ marginBottom: '0.25rem' }}>No Mandalams Found</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
            {searchQuery ? 'No Mandalams matched your search.' : 'Create your first Mandalam with 1–10 images.'}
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
                    <td style={{ color: 'var(--text-secondary)', maxWidth: 340, fontSize: '0.8rem' }}>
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

      {/* CREATE / EDIT MODAL */}
      {isFormOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-content glass-panel animate-fade-in"
            style={{ maxWidth: '620px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{editingId ? 'Edit Mandalam' : 'Create Mandalam'}</h2>
              <button type="button" className="modal-close-btn" onClick={closeModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="input-group">
                  <label className="input-label">Title *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Sarvatobhadra Mandalam"
                    required
                    autoFocus
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe this Mandalam setup and significance..."
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">
                    Images (1–10 files) {editingId ? '(Upload new images to update)' : '*'}
                  </label>
                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      padding: '1rem',
                      border: '1.5px dashed var(--border-color)',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <MdCloudUpload size={26} color="var(--primary-color)" />
                    <span>Click to select 1–10 images ({selectedFiles.length}/10 selected)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFilesChange}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {filePreviews.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                        gap: '0.5rem',
                        marginTop: '0.55rem',
                      }}
                    >
                      {filePreviews.map((url, idx) => (
                        <div key={url} style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', height: 76, border: '1px solid var(--border-color)' }}>
                          <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            type="button"
                            onClick={() => removeSelectedFile(idx)}
                            style={{
                              position: 'absolute',
                              top: 2,
                              right: 2,
                              width: 20,
                              height: 20,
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
                            <MdClose size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {editingId && existingImages.length > 0 && filePreviews.length === 0 && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                        Current Images ({existingImages.length}):
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: '0.45rem' }}>
                        {existingImages.map((src, i) => (
                          <img
                            key={i}
                            src={src}
                            alt=""
                            style={{ width: '100%', height: 70, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)' }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeModal}>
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
                    ? 'Update Mandalam'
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
    </div>
  );
};

export default ManageMandalam;
