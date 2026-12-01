import React, { useState } from 'react';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  MdAdd,
  MdEdit,
  MdDeleteOutline,
  MdClose,
  MdSave,
  MdArrowBack,
  MdFolderOpen,
  MdAccountTree,
} from 'react-icons/md';
import {
  getAllHavanCategories,
  createHavanCategory,
  updateHavanCategory,
  updateHavanCategoryStatus,
  deleteHavanCategory,
} from '../api/havanCategory';
import { getAllHavanSubCategories } from '../api/havanSubCategory';
import ManageHavanSubCategory from './ManageHavanSubCategory';

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

const ManageHavanCategory = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab =
    searchParams.get('tab') === 'subcategories' ? 'subcategories' : 'categories';
  const [activeTab, setActiveTab] = useState(initialTab);

  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  const { data: rawCategories = [], isLoading: isLoadingCat } = useQuery({
    queryKey: ['havanCategories'],
    queryFn: () => getAllHavanCategories({ limit: 500 }),
  });

  const { data: rawSubCategories = [] } = useQuery({
    queryKey: ['havanSubCategories'],
    queryFn: () => getAllHavanSubCategories({ limit: 500 }),
  });

  const categories = Array.isArray(rawCategories)
    ? rawCategories
    : rawCategories?.data || rawCategories?.categories || [];

  const subCategories = Array.isArray(rawSubCategories)
    ? rawSubCategories
    : rawSubCategories?.data || rawSubCategories?.subcategories || rawSubCategories?.subCategories || [];

  const [catModal, setCatModal] = useState({ isOpen: false, data: null });
  const [catName, setCatName] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catIsActive, setCatIsActive] = useState(true);

  const openCatModal = (data = null) => {
    setCatModal({ isOpen: true, data });
    setCatName(data?.name || data?.categoryName || '');
    setCatDescription(data?.description || '');
    setCatIsActive(data?.isActive !== undefined ? Boolean(data.isActive) : true);
  };

  const closeCatModal = () => {
    setCatModal({ isOpen: false, data: null });
  };

  const createCatMutation = useMutation({
    mutationFn: createHavanCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanCategories'] });
      toast.success('Havan category created successfully');
      closeCatModal();
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.message || err?.message || 'Failed to create category'
      ),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, data }) => updateHavanCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanCategories'] });
      toast.success('Havan category updated successfully');
      closeCatModal();
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.message || err?.message || 'Failed to update category'
      ),
  });

  const statusCatMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateHavanCategoryStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanCategories'] });
      toast.success('Category status updated');
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.message || err?.message || 'Failed to update status'
      ),
  });

  const deleteCatMutation = useMutation({
    mutationFn: deleteHavanCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['havanCategories'] });
      toast.success('Havan category deleted');
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.message || err?.message || 'Failed to delete category'
      ),
  });

  const handleCatSubmit = (e) => {
    e.preventDefault();
    if (!catName.trim()) {
      toast.error('Category name is required');
      return;
    }
    const payload = {
      name: catName.trim(),
      description: catDescription.trim(),
      isActive: catIsActive,
    };
    if (catModal.data) {
      updateCatMutation.mutate({ id: idOf(catModal.data), data: payload });
    } else {
      createCatMutation.mutate(payload);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'subcategories' ? { tab: 'subcategories' } : {});
  };

  const countSubsInCategory = (catId) =>
    subCategories.filter((s) => String(idOf(s.categoryId)) === String(catId)).length;

  return (
    <div className="page-content animate-fade-in">
      <div className="compact-header" style={{ marginBottom: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="exec-back-btn"
            onClick={() => navigate('/manage-havan')}
          >
            <span className="exec-back-btn-icon">
              <MdArrowBack size={14} />
            </span>
            <span>Back to Hawan</span>
          </button>
          <div>
            <h1 style={{ fontSize: '1.15rem', margin: 0, color: 'var(--text-primary)' }}>
              Hawan Categories &amp; Subcategories
            </h1>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
              Organize Hawan categories and nested subcategories
            </p>
          </div>
        </div>

        {activeTab === 'categories' && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openCatModal(null)}
          >
            <MdAdd size={17} /> Add Hawan Category
          </button>
        )}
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
          onClick={() => handleTabChange('categories')}
          style={{
            padding: '0.45rem 0.9rem',
            background: 'none',
            border: 'none',
            borderBottom:
              activeTab === 'categories'
                ? '2px solid var(--primary-color)'
                : '2px solid transparent',
            color:
              activeTab === 'categories'
                ? 'var(--primary-color)'
                : 'var(--text-secondary)',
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
        <button
          type="button"
          onClick={() => handleTabChange('subcategories')}
          style={{
            padding: '0.45rem 0.9rem',
            background: 'none',
            border: 'none',
            borderBottom:
              activeTab === 'subcategories'
                ? '2px solid var(--primary-color)'
                : '2px solid transparent',
            color:
              activeTab === 'subcategories'
                ? 'var(--primary-color)'
                : 'var(--text-secondary)',
            fontWeight: activeTab === 'subcategories' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.84rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <MdAccountTree size={16} /> Subcategories ({subCategories.length})
        </button>
      </div>

      {activeTab === 'categories' ? (
        isLoadingCat ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
          </div>
        ) : categories.length === 0 ? (
          <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
            <MdFolderOpen size={42} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
            <h3 style={{ marginBottom: '0.25rem' }}>No Hawan Categories Yet</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
              Create your first Hawan category to start building subcategories and rituals.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => openCatModal(null)}>
              <MdAdd size={16} /> Create Hawan Category
            </button>
          </div>
        ) : (
          <div className="clean-table-wrap">
            <div className="clean-table-header">
              <span className="clean-table-count">
                Total <strong>{categories.length}</strong> Hawan categories
              </span>
            </div>
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Category Name</th>
                  <th>Description</th>
                  <th>Subcategories</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => {
                  const cid = idOf(cat);
                  const isActive = cat.isActive !== undefined ? Boolean(cat.isActive) : true;
                  const subCount = countSubsInCategory(cid);
                  return (
                    <tr key={cid}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {cat.name || cat.categoryName}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', maxWidth: 320 }}>
                        {cat.description || '—'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-outline-action"
                          style={{ padding: '0.2rem 0.55rem', fontSize: '0.74rem' }}
                          onClick={() => handleTabChange('subcategories')}
                        >
                          {subCount} Subcategories
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <label className="toggle-switch" style={{ transform: 'scale(0.85)' }}>
                            <input
                              type="checkbox"
                              checked={isActive}
                              onChange={() =>
                                statusCatMutation.mutate({ id: cid, isActive: !isActive })
                              }
                              disabled={statusCatMutation.isPending}
                            />
                            <span className="toggle-slider" />
                          </label>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: isActive ? '#059669' : '#DC2626',
                            }}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn-icon-sm edit"
                            title="Edit Category"
                            onClick={() => openCatModal(cat)}
                          >
                            <MdEdit size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-sm delete"
                            title="Delete Category"
                            onClick={() =>
                              showConfirm({
                                title: 'Delete Hawan Category?',
                                message: `Are you sure you want to delete "${cat.name || cat.categoryName}"?`,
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
        )
      ) : (
        <ManageHavanSubCategory embedded={true} />
      )}

      {/* Category Create/Edit Modal */}
      {catModal.isOpen && (
        <div className="modal-overlay" onClick={closeCatModal}>
          <div
            className="modal-content glass-panel animate-fade-in"
            style={{ maxWidth: '460px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {catModal.data ? 'Edit Hawan Category' : 'Add Hawan Category'}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeCatModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleCatSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="input-group">
                  <label className="input-label">Category Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g. Navgraha Havan"
                    required
                    autoFocus
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={catDescription}
                    onChange={(e) => setCatDescription(e.target.value)}
                    placeholder="Optional description for this Hawan category..."
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={catIsActive}
                    onChange={(e) => setCatIsActive(e.target.checked)}
                  />
                  <span className="input-label" style={{ margin: 0 }}>Active</span>
                </label>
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
                  {createCatMutation.isPending || updateCatMutation.isPending
                    ? 'Saving...'
                    : catModal.data
                    ? 'Update Category'
                    : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageHavanCategory;
