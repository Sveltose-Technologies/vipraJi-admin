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
  MdChevronRight,
  MdExpandMore,
  MdFolder,
  MdFolderOpen,
  MdSearch,
  MdRefresh,
  MdViewList,
  MdAccountTree,
  MdUnfoldMore,
  MdUnfoldLess,
  MdArrowBack,
  MdWarningAmber,
  MdInfoOutline,
  MdCheckCircle,
  MdCancel,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import { getAllHavanCategories } from '../api/havanCategory';
import {
  getAllHavanSubCategories,
  getHavanSubCategoryTree,
  createHavanSubCategory,
  updateHavanSubCategory,
  updateHavanSubCategoryStatus,
  deleteHavanSubCategory,
} from '../api/havanSubCategory';

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

const flattenTree = (nodes, parentPath = []) => {
  let result = [];
  if (!Array.isArray(nodes)) return result;

  for (const node of nodes) {
    const label = node.name || node.subCategoryName || 'Untitled';
    const currentPath = [...parentPath, label];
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
      result = result.concat(flattenTree(node.children, currentPath));
    }
  }
  return result;
};

const buildTreeFromFlat = (items, categoryId = null) => {
  const filtered =
    categoryId && categoryId !== 'all'
      ? items.filter((item) => String(idOf(item.categoryId)) === String(categoryId))
      : items;

  const hasPrebuiltChildren = filtered.some(
    (item) => Array.isArray(item.children) && item.children.length > 0
  );

  if (hasPrebuiltChildren) {
    const roots = filtered.filter((item) => {
      const pId = item.parentSubcategoryId
        ? idOf(item.parentSubcategoryId)
        : item.parentSubCategoryId
        ? idOf(item.parentSubCategoryId)
        : item.parentId
        ? idOf(item.parentId)
        : null;
      return !pId;
    });
    return roots.length > 0 ? roots : filtered;
  }

  const itemMap = new Map();
  filtered.forEach((item) => {
    itemMap.set(String(idOf(item)), { ...item, children: [] });
  });

  const roots = [];
  filtered.forEach((item) => {
    const current = itemMap.get(String(idOf(item)));
    const parentId = item.parentSubcategoryId
      ? String(idOf(item.parentSubcategoryId))
      : item.parentSubCategoryId
      ? String(idOf(item.parentSubCategoryId))
      : item.parentId
      ? String(idOf(item.parentId))
      : null;

    if (parentId && itemMap.has(parentId)) {
      itemMap.get(parentId).children.push(current);
    } else {
      roots.push(current);
    }
  });

  const assignLevels = (nodes, currentLevel = 1) => {
    nodes.forEach((n) => {
      if (!n.level) n.level = currentLevel;
      if (n.children && n.children.length > 0) {
        assignLevels(n.children, currentLevel + 1);
      }
    });
  };
  assignLevels(roots, 1);

  return roots;
};

const getDescendantIds = (node) => {
  let ids = [String(idOf(node))];
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      ids = ids.concat(getDescendantIds(child));
    }
  }
  return ids;
};

const ManageHavanSubCategory = ({ embedded = false }) => {
  const navigate = useNavigate();
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // Default to list/table view
  const [expandedNodes, setExpandedNodes] = useState({});

  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'create',
    data: null,
  });

  const [formValues, setFormValues] = useState({
    categoryId: '',
    parentSubcategoryId: '',
    name: '',
    description: '',
    sortOrder: 0,
    isActive: true,
  });

  const [deleteWarningNode, setDeleteWarningNode] = useState(null);

  const { data: rawCategories = [] } = useQuery({
    queryKey: ['havanCategories'],
    queryFn: () => getAllHavanCategories({ limit: 500 }),
  });

  const categories = useMemo(
    () =>
      Array.isArray(rawCategories)
        ? rawCategories
        : rawCategories?.data || rawCategories?.categories || [],
    [rawCategories]
  );

  const {
    data: rawTreeData = [],
    isLoading: isLoadingTree,
    isFetching: isFetchingTree,
    refetch: refetchTree,
  } = useQuery({
    queryKey: ['havanSubCategoryTree', selectedCategory],
    queryFn: () =>
      selectedCategory === 'all'
        ? getHavanSubCategoryTree()
        : getHavanSubCategoryTree({ categoryId: selectedCategory }),
  });

  const { data: rawAllSubCats = [] } = useQuery({
    queryKey: ['havanSubCategories'],
    queryFn: () => getAllHavanSubCategories({ limit: 1000 }),
  });

  const treeData = useMemo(() => {
    const raw =
      Array.isArray(rawTreeData)
        ? rawTreeData
        : rawTreeData?.data || rawTreeData?.tree || rawTreeData?.subcategories || [];
    if (Array.isArray(raw) && raw.length > 0) {
      const hasChildrenField = raw.some((item) => Array.isArray(item.children));
      return hasChildrenField ? raw : buildTreeFromFlat(raw, selectedCategory);
    }
    const flat = Array.isArray(rawAllSubCats)
      ? rawAllSubCats
      : rawAllSubCats?.data || rawAllSubCats?.subcategories || [];
    return buildTreeFromFlat(flat, selectedCategory);
  }, [rawTreeData, rawAllSubCats, selectedCategory]);

  const flatNodes = useMemo(() => flattenTree(treeData), [treeData]);

  useEffect(() => {
    if (treeData.length > 0 && Object.keys(expandedNodes).length === 0) {
      const initial = {};
      treeData.forEach((n) => {
        initial[idOf(n)] = true;
      });
      setExpandedNodes(initial);
    }
  }, [treeData, expandedNodes]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['havanSubCategoryTree'] });
    queryClient.invalidateQueries({ queryKey: ['havanSubCategories'] });
  };

  const createMutation = useMutation({
    mutationFn: createHavanSubCategory,
    onSuccess: () => {
      invalidateAll();
      toast.success('Hawan subcategory created');
      closeModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create subcategory'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateHavanSubCategory(id, data),
    onSuccess: () => {
      invalidateAll();
      toast.success('Hawan subcategory updated');
      closeModal();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update subcategory'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateHavanSubCategoryStatus(id, isActive),
    onSuccess: () => {
      invalidateAll();
      toast.success('Subcategory status updated');
    },
    onError: (err) =>
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update status'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteHavanSubCategory,
    onSuccess: () => {
      invalidateAll();
      toast.success('Hawan subcategory deleted');
      setDeleteWarningNode(null);
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          'Cannot delete subcategory (may contain child subcategories or Hawan content)'
      ),
  });

  const openCreateModal = (parentNode = null) => {
    const defaultCat =
      parentNode
        ? idOf(parentNode.categoryId)
        : selectedCategory !== 'all'
        ? selectedCategory
        : idOf(categories[0]) || '';
    setFormValues({
      categoryId: defaultCat,
      parentSubcategoryId: parentNode ? idOf(parentNode) : '',
      name: '',
      description: '',
      sortOrder: 0,
      isActive: true,
    });
    setModalState({ isOpen: true, mode: 'create', data: null });
  };

  const openEditModal = (node) => {
    const pId = node.parentSubcategoryId
      ? idOf(node.parentSubcategoryId)
      : node.parentSubCategoryId
      ? idOf(node.parentSubCategoryId)
      : node.parentId
      ? idOf(node.parentId)
      : '';
    setFormValues({
      categoryId: idOf(node.categoryId),
      parentSubcategoryId: pId || '',
      name: node.name || node.subCategoryName || '',
      description: node.description || '',
      sortOrder: node.sortOrder ?? 0,
      isActive: node.isActive !== undefined ? Boolean(node.isActive) : true,
    });
    setModalState({ isOpen: true, mode: 'edit', data: node });
  };

  const closeModal = () => {
    setModalState({ isOpen: false, mode: 'create', data: null });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formValues.categoryId) {
      toast.error('Please select a parent category');
      return;
    }
    if (!formValues.name.trim()) {
      toast.error('Subcategory name is required');
      return;
    }
    const payload = {
      categoryId: formValues.categoryId,
      parentSubcategoryId: formValues.parentSubcategoryId || null,
      name: formValues.name.trim(),
      description: formValues.description.trim(),
      sortOrder: Number(formValues.sortOrder) || 0,
      isActive: Boolean(formValues.isActive),
    };
    if (modalState.mode === 'edit' && modalState.data) {
      updateMutation.mutate({ id: idOf(modalState.data), data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDeleteClick = (node) => {
    if (Array.isArray(node.children) && node.children.length > 0) {
      setDeleteWarningNode(node);
    } else {
      showConfirm({
        title: 'Delete Hawan Subcategory?',
        message: `Are you sure you want to delete "${node.name || node.subCategoryName}"?`,
        confirmText: 'Delete',
        onConfirm: () => deleteMutation.mutate(idOf(node)),
      });
    }
  };

  const excludedParentIds = useMemo(() => {
    if (modalState.mode !== 'edit' || !modalState.data) return new Set();
    return new Set(getDescendantIds(modalState.data));
  }, [modalState]);

  const parentOptions = useMemo(() => {
    const allFlat = flattenTree(
      buildTreeFromFlat(
        Array.isArray(rawAllSubCats)
          ? rawAllSubCats
          : rawAllSubCats?.data || rawAllSubCats?.subcategories || [],
        formValues.categoryId || 'all'
      )
    );
    return allFlat.filter(
      (n) =>
        String(idOf(n.categoryId)) === String(formValues.categoryId) &&
        !excludedParentIds.has(String(idOf(n)))
    );
  }, [rawAllSubCats, formValues.categoryId, excludedParentIds]);

  const filteredFlatNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flatNodes.filter((n) => {
      if (levelFilter !== 'all' && String(n.level) !== String(levelFilter)) return false;
      const active = n.isActive !== undefined ? Boolean(n.isActive) : true;
      if (statusFilter === 'active' && !active) return false;
      if (statusFilter === 'inactive' && active) return false;
      if (!q) return true;
      return (
        (n.name || n.subCategoryName || '').toLowerCase().includes(q) ||
        (n.description || '').toLowerCase().includes(q) ||
        (n.pathString || '').toLowerCase().includes(q)
      );
    });
  }, [flatNodes, searchQuery, levelFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = flatNodes.length;
    const l1 = flatNodes.filter((n) => n.level === 1).length;
    const l2 = flatNodes.filter((n) => n.level === 2).length;
    const l3Plus = flatNodes.filter((n) => n.level >= 3).length;
    return { total, l1, l2, l3Plus };
  }, [flatNodes]);

  const getCategoryName = (catField) => {
    if (!catField) return '—';
    if (typeof catField === 'object') return catField.name || catField.categoryName || '—';
    const found = categories.find((c) => String(idOf(c)) === String(catField));
    return found ? found.name || found.categoryName : '—';
  };

  const toggleExpand = (id) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next = {};
    flatNodes.forEach((n) => {
      next[idOf(n)] = true;
    });
    setExpandedNodes(next);
  };

  const collapseAll = () => {
    setExpandedNodes({});
  };

  const renderTreeNodes = (nodes, depth = 0) => {
    return nodes.map((node) => {
      const nid = idOf(node);
      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      const isExpanded = Boolean(expandedNodes[nid]);
      const isActive = node.isActive !== undefined ? Boolean(node.isActive) : true;
      const label = node.name || node.subCategoryName || 'Untitled';
      const level = node.level || depth + 1;

      return (
        <div key={nid} style={{ marginLeft: depth > 0 ? '1.35rem' : 0 }}>
          <div className="subcat-tree-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, minWidth: 0 }}>
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleExpand(nid)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-secondary)',
                    display: 'inline-flex',
                    padding: '2px',
                  }}
                >
                  {isExpanded ? <MdExpandMore size={18} /> : <MdChevronRight size={18} />}
                </button>
              ) : (
                <span style={{ width: 22, display: 'inline-block' }} />
              )}
              {hasChildren ? (
                <MdFolderOpen size={17} color="#D97706" />
              ) : (
                <MdFolder size={17} color="#059669" />
              )}
              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.84rem' }}>
                {label}
              </span>
              <span className="level-badge">L{level}</span>
              {!hasChildren && <span className="leaf-badge">Final Target</span>}
              {!isActive && <span className="inactive-badge">Inactive</span>}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <button
                type="button"
                className="child-action-btn"
                onClick={() => openCreateModal(node)}
                title="Add Child Subcategory"
              >
                <span className="child-action-badge">
                  <MdAdd size={11} />
                </span>
                <span>Child</span>
              </button>
              <button
                type="button"
                className="btn-icon-sm edit"
                title="Edit Subcategory"
                onClick={() => openEditModal(node)}
              >
                <MdEdit size={14} />
              </button>
              <button
                type="button"
                className="btn-icon-sm delete"
                title="Delete Subcategory"
                onClick={() => handleDeleteClick(node)}
              >
                <MdDeleteOutline size={15} />
              </button>
            </div>
          </div>
          {hasChildren && isExpanded && (
            <div style={{ borderLeft: '1px dashed var(--border-color)', marginLeft: '0.65rem', paddingLeft: '0.25rem' }}>
              {renderTreeNodes(node.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className={embedded ? '' : 'page-content animate-fade-in'}>
      {!embedded && (
        <div className="compact-header" style={{ marginBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
                Hawan Subcategories
              </h1>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
                Multi-level nested subcategory hierarchy for Hawan
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Total</span>
            <strong className="compact-stat-pill-val">{stats.total}</strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Level 1</span>
            <strong className="compact-stat-pill-val">{stats.l1}</strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Level 2</span>
            <strong className="compact-stat-pill-val">{stats.l2}</strong>
          </div>
          <div className="compact-stat-pill">
            <span className="compact-stat-pill-label">Level 3+</span>
            <strong className="compact-stat-pill-val">{stats.l3Plus}</strong>
          </div>
        </div>

        <div className="compact-filter-toolbar">
          <button
            type="button"
            className={`refresh-pill-btn ${isFetchingTree ? 'spinning' : ''}`}
            onClick={() => refetchTree()}
            title="Refresh Subcategories"
          >
            <span className="refresh-icon-wrap">
              <MdRefresh size={15} />
            </span>
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openCreateModal(null)}
          >
            <MdAdd size={16} /> Add Subcategory
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="compact-controls-bar" style={{ marginBottom: '0.75rem' }}>
        <div className="compact-filter-toolbar" style={{ flex: 1 }}>
          <div className="compact-search-wrap" style={{ maxWidth: '280px' }}>
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="search"
              className="compact-search-input"
              placeholder="Search subcategory or path..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="compact-filter-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="all">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={idOf(c)} value={idOf(c)}>
                {c.name || c.categoryName}
              </option>
            ))}
          </select>

          <select
            className="compact-filter-select"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="all">All Levels</option>
            <option value="1">Level 1 (Root)</option>
            <option value="2">Level 2</option>
            <option value="3">Level 3</option>
            <option value="4">Level 4</option>
          </select>

          <select
            className="compact-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {viewMode === 'tree' && (
            <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
              <button type="button" className="btn-outline-action" onClick={expandAll}>
                <MdUnfoldMore size={14} /> Expand
              </button>
              <button type="button" className="btn-outline-action" onClick={collapseAll}>
                <MdUnfoldLess size={14} /> Collapse
              </button>
            </div>
          )}

          <div className="view-toggle-group">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
              title="Flat Table View"
            >
              <MdViewList size={16} />
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'tree' ? 'active' : ''}`}
              onClick={() => setViewMode('tree')}
              title="Hierarchy Tree View"
            >
              <MdAccountTree size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Info Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '0.55rem 0.85rem',
          marginBottom: '0.8rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.78rem',
          color: 'var(--text-secondary)',
        }}
      >
        <MdInfoOutline size={16} color="var(--primary-color)" />
        <span>
          <strong>Hawan Upload Rule:</strong> Subcategories can be nested. When creating Hawan content, select the <strong>final (deepest) subcategory</strong>.
        </span>
      </div>

      {/* Content */}
      {isLoadingTree ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="spinner" style={{ width: 32, height: 32, borderTopColor: 'var(--primary-color)' }} />
        </div>
      ) : flatNodes.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <MdAccountTree size={42} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
          <h3 style={{ marginBottom: '0.25rem' }}>No Hawan Subcategories</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
            Create a Level 1 root subcategory to begin building your Hawan hierarchy.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal(null)}>
            <MdAdd size={16} /> Add Subcategory
          </button>
        </div>
      ) : viewMode === 'tree' ? (
        <div className="glass-panel subcat-tree-card" style={{ padding: '0.85rem' }}>
          {renderTreeNodes(treeData)}
        </div>
      ) : (
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{filteredFlatNodes.length}</strong> of <strong>{flatNodes.length}</strong> subcategories
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Subcategory Name</th>
                <th>Hierarchy Path</th>
                <th>Level</th>
                <th>Category</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFlatNodes.map((node) => {
                const nid = idOf(node);
                const isActive = node.isActive !== undefined ? Boolean(node.isActive) : true;
                const label = node.name || node.subCategoryName || 'Untitled';
                return (
                  <tr key={nid}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {node.isLeaf ? (
                          <MdFolder size={15} color="#059669" />
                        ) : (
                          <MdFolderOpen size={15} color="#D97706" />
                        )}
                        <span>{label}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                      {node.pathString}
                    </td>
                    <td>
                      <span className="level-badge">Level {node.level}</span>
                    </td>
                    <td>{getCategoryName(node.categoryId)}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => statusMutation.mutate({ id: nid, isActive: !isActive })}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          color: isActive ? '#059669' : '#DC2626',
                        }}
                        title="Click to toggle status"
                      >
                        {isActive ? <MdCheckCircle size={15} /> : <MdCancel size={15} />}
                        {isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="child-action-btn"
                          onClick={() => openCreateModal(node)}
                          title="Add Child Subcategory"
                        >
                          <span className="child-action-badge">
                            <MdAdd size={11} />
                          </span>
                          <span>Child</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm edit"
                          title="Edit"
                          onClick={() => openEditModal(node)}
                        >
                          <MdEdit size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          title="Delete"
                          onClick={() => handleDeleteClick(node)}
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
      )}

      {/* Create / Edit Modal */}
      {modalState.isOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-content glass-panel animate-fade-in"
            style={{ maxWidth: '520px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {modalState.mode === 'edit' ? 'Edit Hawan Subcategory' : 'Create Hawan Subcategory'}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeModal}>
                <MdClose size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="input-group">
                  <label className="input-label">Category *</label>
                  <select
                    className="input-field"
                    value={formValues.categoryId}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        categoryId: e.target.value,
                        parentSubcategoryId: '',
                      }))
                    }
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={idOf(c)} value={idOf(c)}>
                        {c.name || c.categoryName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Parent Subcategory (Optional)</label>
                  <select
                    className="input-field"
                    value={formValues.parentSubcategoryId}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        parentSubcategoryId: e.target.value,
                      }))
                    }
                    disabled={!formValues.categoryId}
                  >
                    <option value="">None (Level 1 Root Subcategory)</option>
                    {parentOptions.map((opt) => (
                      <option key={idOf(opt)} value={idOf(opt)}>
                        {opt.pathString} (Level {opt.level})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="responsive-form-grid-2">
                  <div className="input-group">
                    <label className="input-label">Subcategory Name *</label>
                    <input
                      type="text"
                      className="input-field"
                      value={formValues.name}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="e.g. Sankalp Vidhi"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Sort Order</label>
                    <input
                      type="number"
                      className="input-field"
                      value={formValues.sortOrder}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, sortOrder: e.target.value }))
                      }
                      min={0}
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="input-field"
                    rows={2}
                    value={formValues.description}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Optional description..."
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formValues.isActive}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, isActive: e.target.checked }))
                    }
                  />
                  <span className="input-label" style={{ margin: 0 }}>Active</span>
                </label>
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
                    : modalState.mode === 'edit'
                    ? 'Update Subcategory'
                    : 'Create Subcategory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safeguarded Delete Warning Modal */}
      {deleteWarningNode && (
        <div className="modal-overlay" onClick={() => setDeleteWarningNode(null)}>
          <div
            className="modal-content glass-panel animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '440px', borderLeft: '4px solid #ef4444' }}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MdWarningAmber size={22} color="#dc2626" />
                <h2 className="modal-title" style={{ color: '#b91c1c' }}>
                  Safeguarded Deletion Warning
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeleteWarningNode(null)}
              >
                <MdClose size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.5, margin: 0 }}>
                <strong>"{deleteWarningNode.name || deleteWarningNode.subCategoryName}"</strong> has{' '}
                <span style={{ color: '#dc2626', fontWeight: 700 }}>
                  {deleteWarningNode.children?.length || 0} child subcategories
                </span>.
              </p>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.5rem', lineHeight: 1.5 }}>
                Deleting a parent subcategory may fail or remove nested children if Hawan content is linked.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeleteWarningNode(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#dc2626' }}
                onClick={() => deleteMutation.mutate(idOf(deleteWarningNode))}
                disabled={deleteMutation.isPending}
              >
                <MdDeleteOutline size={16} />
                {deleteMutation.isPending ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .subcat-tree-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          padding: 0.42rem 0.6rem;
          border-radius: 7px;
          transition: background-color 0.15s ease;
        }
        .subcat-tree-row:hover {
          background-color: rgba(var(--primary-rgb), 0.04);
        }
        .level-badge {
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.14rem 0.45rem;
          border-radius: 999px;
          background: rgba(59, 130, 246, 0.12);
          color: #2563EB;
        }
        .leaf-badge {
          font-size: 0.66rem;
          font-weight: 600;
          padding: 0.12rem 0.45rem;
          border-radius: 999px;
          background: rgba(16, 185, 129, 0.12);
          color: #059669;
        }
        .inactive-badge {
          font-size: 0.66rem;
          font-weight: 600;
          padding: 0.12rem 0.45rem;
          border-radius: 999px;
          background: rgba(239, 68, 68, 0.12);
          color: #DC2626;
        }
        .refresh-pill-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.34rem 0.8rem 0.34rem 0.42rem;
          border-radius: 999px;
          border: 1px solid var(--border-color);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .refresh-icon-wrap {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: rgba(var(--primary-rgb), 0.1);
          color: var(--primary-color);
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .refresh-pill-btn.spinning .refresh-icon-wrap svg {
          animation: spin 0.9s linear infinite;
        }
        .child-action-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.28rem;
          height: 28px;
          padding: 0 0.55rem 0 0.32rem;
          border-radius: 999px;
          border: 1.5px solid #a7f3d0;
          background: #ecfdf5;
          color: #047857;
          font-size: 0.72rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .child-action-btn:hover {
          background: #059669;
          border-color: #059669;
          color: #FFFFFF;
        }
        .child-action-badge {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: rgba(5, 150, 105, 0.15);
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
      `}</style>
    </div>
  );
};

export default ManageHavanSubCategory;
