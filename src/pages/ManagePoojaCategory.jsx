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
  getAllPoojaCategories,
  createPoojaCategory,
  updatePoojaCategory,
  deletePoojaCategory,
} from '../api/poojaCategory';
import { getAllPoojaSubCategories } from '../api/poojaLibrarySubCategory';
import ManagePoojaSubCategory from './ManagePoojaSubCategory';

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

const ManagePoojaCategory = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'subcategories' ? 'subcategories' : 'categories';
  const [activeTab, setActiveTab] = useState(initialTab);

  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  // Queries
  const { data: rawCategories = [], isLoading: isLoadingCat } = useQuery({
    queryKey: ['poojaCategories'],
    queryFn: getAllPoojaCategories,
  });

  const { data: rawSubCategories = [] } = useQuery({
    queryKey: ['poojaSubCategories'],
    queryFn: getAllPoojaSubCategories,
  });

  const categories = Array.isArray(rawCategories)
    ? rawCategories
    : rawCategories?.data || rawCategories?.categories || [];

  const subCategories = Array.isArray(rawSubCategories)
    ? rawSubCategories
    : rawSubCategories?.data || rawSubCategories?.subCategories || [];

  // Category Modal
  const [catModal, setCatModal] = useState({ isOpen: false, data: null });

  // Mutations
  const createCatMutation = useMutation({
    mutationFn: createPoojaCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaCategories'] });
      toast.success('Category created successfully');
      setCatModal({ isOpen: false, data: null });
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create category'),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, data }) => updatePoojaCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaCategories'] });
      toast.success('Category updated successfully');
      setCatModal({ isOpen: false, data: null });
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update category'),
  });

  const deleteCatMutation = useMutation({
    mutationFn: deletePoojaCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaCategories'] });
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategories'] });
      toast.success('Category deleted successfully');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete category'),
  });

  const handleSaveCategory = (e) => {
    e.preventDefault();
    const categoryName = e.target.categoryName.value.trim();
    if (!categoryName) {
      toast.error('Category name is required');
      return;
    }
    if (catModal.data) {
      updateCatMutation.mutate({
        id: idOf(catModal.data),
        data: { categoryName },
      });
    } else {
      createCatMutation.mutate({ categoryName });
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'subcategories' ? { tab: 'subcategories' } : {});
  };

  return (
    <div className="page-content animate-fade-in" style={{ width: '100%', maxWidth: '100%' }}>
      {/* Top Header */}
      <div className="top-header" style={{ margin: '-0.95rem -1.25rem 0.9rem -1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => navigate('/manage-pooja')}
            className="btn-outline-action"
            style={{ padding: '0.35rem 0.65rem' }}
          >
            <MdArrowBack size={16} /> Back to Pooja
          </button>
          <div>
            <h1 className="header-title" style={{ margin: 0 }}>
              Pooja Categories & Nested Subcategories
            </h1>
            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
              Manage parent categories and configure multi-level nested subcategories (up to 4 levels).
            </p>
          </div>
        </div>

        {/* Tab Switcher in Header */}
        <div style={{ display: 'inline-flex', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
          <button
            type="button"
            className={`view-toggle-btn ${activeTab === 'categories' ? 'active' : ''}`}
            style={{
              padding: '0.45rem 0.85rem',
              fontSize: '0.8rem',
              gap: '6px',
              border: 'none',
              borderRadius: 0,
            }}
            onClick={() => handleTabChange('categories')}
          >
            <MdFolderOpen size={16} />
            <span>Categories ({categories.length})</span>
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${activeTab === 'subcategories' ? 'active' : ''}`}
            style={{
              padding: '0.45rem 0.85rem',
              fontSize: '0.8rem',
              gap: '6px',
              border: 'none',
              borderRadius: 0,
            }}
            onClick={() => handleTabChange('subcategories')}
          >
            <MdAccountTree size={16} />
            <span>Nested Subcategories ({subCategories.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="clean-table-wrap" style={{ width: '100%' }}>
          <div className="clean-table-header">
            <span className="clean-table-count">
              Parent Categories (<strong>{categories.length}</strong>)
            </span>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
              onClick={() => setCatModal({ isOpen: true, data: null })}
            >
              <MdAdd size={16} /> Add Category
            </button>
          </div>

          <table className="clean-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th style={{ width: '40%' }}>Category Name</th>
                <th style={{ width: '30%' }}>Sub Categories Count</th>
                <th style={{ width: '30%', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingCat ? (
                <tr>
                  <td colSpan="3" style={{ textAlign: 'center', padding: '2rem' }}>
                    Loading categories...
                  </td>
                </tr>
              ) : categories.length > 0 ? (
                categories.map((cat) => {
                  const catId = idOf(cat);
                  const count = subCategories.filter(
                    (sub) => String(idOf(sub.categoryId)) === String(catId)
                  ).length;

                  return (
                    <tr key={catId}>
                      <td style={{ fontWeight: 600 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <MdFolderOpen size={18} style={{ color: 'var(--primary-color, #8b1d24)' }} />
                          <span>{cat.categoryName}</span>
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-outline-action"
                          style={{
                            padding: '0.2rem 0.6rem',
                            fontSize: '0.74rem',
                            borderRadius: '9999px',
                            background: '#f8fafc',
                          }}
                          onClick={() => handleTabChange('subcategories')}
                          title="View subcategories for this category"
                        >
                          <MdAccountTree size={13} />
                          <span>{count} {count === 1 ? 'Subcategory' : 'Subcategories'}</span>
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn-icon-sm edit"
                            onClick={() => setCatModal({ isOpen: true, data: cat })}
                            title="Edit Category"
                          >
                            <MdEdit size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-sm delete"
                            onClick={() =>
                              showConfirm(
                                `Are you sure you want to delete category "${cat.categoryName}"?`,
                                () => deleteCatMutation.mutate(catId)
                              )
                            }
                            title="Delete Category"
                          >
                            <MdDeleteOutline size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="3" style={{ textAlign: 'center', padding: '2rem' }}>
                    No categories found. Click "+ Add Category" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: NESTED SUB CATEGORIES */}
      {activeTab === 'subcategories' && (
        <ManagePoojaSubCategory embedded={true} />
      )}

      {/* Category Modal */}
      {catModal.isOpen && (
        <div className="modal-overlay" onClick={() => setCatModal({ isOpen: false, data: null })}>
          <div
            className="modal-content glass-panel"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '420px', width: '100%' }}
          >
            <div className="modal-header">
              <h2 className="modal-title">{catModal.data ? 'Edit Category' : 'Add Category'}</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setCatModal({ isOpen: false, data: null })}
              >
                <MdClose size={20} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSaveCategory}>
              <div className="input-group">
                <label className="input-label">Category Name</label>
                <input
                  type="text"
                  name="categoryName"
                  className="input-field"
                  placeholder="e.g. Daily Pooja, Special Havan..."
                  defaultValue={catModal.data?.categoryName || ''}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="btn-outline-action"
                  onClick={() => setCatModal({ isOpen: false, data: null })}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createCatMutation.isPending || updateCatMutation.isPending}
                >
                  <MdSave size={16} /> Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagePoojaCategory;
