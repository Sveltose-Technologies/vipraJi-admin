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
  MdCheckCircle,
  MdCancel,
  MdWarningAmber,
  MdInfoOutline,
} from 'react-icons/md';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import { getAllPoojaCategories } from '../api/poojaCategory';
import {
  getAllPoojaSubCategories,
  getPoojaSubCategoryTree,
  createPoojaSubCategory,
  updatePoojaSubCategory,
  deletePoojaSubCategory,
} from '../api/poojaLibrarySubCategory';

const idOf = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item._id || item.id || '';
};

// Helper: Flatten a nested tree into a list with computed depths and paths
const flattenTree = (nodes, parentPath = []) => {
  let result = [];
  if (!Array.isArray(nodes)) return result;

  for (const node of nodes) {
    const currentPath = [...parentPath, node.subCategoryName || 'Untitled'];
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

// Helper: Build a hierarchy tree from flat items if the API returns flat data
const buildTreeFromFlat = (items, categoryId = null) => {
  const filtered = categoryId && categoryId !== 'all'
    ? items.filter((item) => String(idOf(item.categoryId)) === String(categoryId))
    : items;

  // Check if items already have pre-built children array from backend
  const hasPrebuiltChildren = filtered.some(
    (item) => Array.isArray(item.children) && item.children.length > 0
  );

  if (hasPrebuiltChildren) {
    // Keep only roots
    const roots = filtered.filter((item) => {
      const pId = item.parentSubCategoryId
        ? idOf(item.parentSubCategoryId)
        : (item.parentId ? idOf(item.parentId) : null);
      return !pId;
    });
    return roots.length > 0 ? roots : filtered;
  }

  const itemMap = new Map();
  filtered.forEach((item) => {
    itemMap.set(String(idOf(item)), {
      ...item,
      children: [],
    });
  });

  const roots = [];

  filtered.forEach((item) => {
    const itemId = String(idOf(item));
    const parentId = item.parentSubCategoryId
      ? String(idOf(item.parentSubCategoryId))
      : (item.parentId ? String(idOf(item.parentId)) : null);
    const current = itemMap.get(itemId);

    if (parentId && itemMap.has(parentId)) {
      const parent = itemMap.get(parentId);
      parent.children.push(current);
    } else {
      roots.push(current);
    }
  });

  // Assign computed level if missing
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

// Helper: Collect all descendant IDs of a node (to prevent circular parent selection)
const getDescendantIds = (node) => {
  let ids = [String(idOf(node))];
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      ids = ids.concat(getDescendantIds(child));
    }
  }
  return ids;
};

const ManagePoojaSubCategory = ({ embedded = false, onBack }) => {
  const navigate = useNavigate();
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  // Filters & UI State
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'tree' (Default to Flat List View)
  const [expandedNodes, setExpandedNodes] = useState({});

  // Modal State
  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'create', // 'create' | 'edit'
    data: null,
    defaultParentId: null,
    defaultCategoryId: '',
  });

  const [formValues, setFormValues] = useState({
    categoryId: '',
    parentSubCategoryId: '',
    subCategoryName: '',
    description: '',
    isActive: true,
  });

  // Delete modal state
  const [deleteWarningNode, setDeleteWarningNode] = useState(null);

  // Queries
  const { data: rawCategories = [], isLoading: isCatLoading } = useQuery({
    queryKey: ['poojaCategories'],
    queryFn: getAllPoojaCategories,
  });

  const categories = useMemo(() => {
    return Array.isArray(rawCategories)
      ? rawCategories
      : rawCategories?.data || rawCategories?.categories || [];
  }, [rawCategories]);

  // Query: Flat subcategories
  const {
    data: rawSubCategories = [],
    isLoading: isSubCatLoading,
    isFetching: isSubCatFetching,
    refetch: refetchSubCategories,
  } = useQuery({
    queryKey: ['poojaSubCategories'],
    queryFn: () => getAllPoojaSubCategories(),
  });

  const flatSubCategories = useMemo(() => {
    return Array.isArray(rawSubCategories)
      ? rawSubCategories
      : rawSubCategories?.data || rawSubCategories?.subCategories || [];
  }, [rawSubCategories]);

  // Dedicated query: Tree hierarchy if a specific category is selected
  const { data: rawTreeData } = useQuery({
    queryKey: ['poojaSubCategoryTree', selectedCategory],
    queryFn: () => getPoojaSubCategoryTree(selectedCategory),
    enabled: selectedCategory !== 'all' && Boolean(selectedCategory),
  });

  // Consolidated hierarchy tree
  const hierarchyTree = useMemo(() => {
    if (selectedCategory !== 'all') {
      const treeList = Array.isArray(rawTreeData)
        ? rawTreeData
        : rawTreeData?.data || rawTreeData?.tree || [];
      if (treeList.length > 0) {
        return treeList;
      }
      return buildTreeFromFlat(flatSubCategories, selectedCategory);
    }
    // When "all" categories are selected, build trees grouped by category
    return buildTreeFromFlat(flatSubCategories, null);
  }, [selectedCategory, rawTreeData, flatSubCategories]);

  // Flattened tree for search & stats
  const allFlattenedNodes = useMemo(() => {
    return flattenTree(hierarchyTree);
  }, [hierarchyTree]);

  // Auto-expand all when search query is entered
  useEffect(() => {
    if (searchQuery.trim()) {
      const newExpanded = {};
      allFlattenedNodes.forEach((node) => {
        newExpanded[String(idOf(node))] = true;
      });
      setExpandedNodes(newExpanded);
    }
  }, [searchQuery, allFlattenedNodes]);

  // Toggle node expansion
  const toggleExpand = (nodeId) => {
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  const expandAll = () => {
    const newExpanded = {};
    allFlattenedNodes.forEach((node) => {
      newExpanded[String(idOf(node))] = true;
    });
    setExpandedNodes(newExpanded);
  };

  const collapseAll = () => {
    setExpandedNodes({});
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: createPoojaSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategoryTree'] });
      toast.success('Sub Category created successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create sub category');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updatePoojaSubCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategoryTree'] });
      toast.success('Sub Category updated successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update sub category');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deletePoojaSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['poojaSubCategoryTree'] });
      toast.success('Sub Category deleted successfully');
      setDeleteWarningNode(null);
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete sub category (It may contain child items or be in use)');
      setDeleteWarningNode(null);
    },
  });

  // Modal handlers
  const openCreateModal = (parent = null, categoryIdOverride = null) => {
    const catId =
      categoryIdOverride ||
      (parent ? idOf(parent.categoryId) : selectedCategory !== 'all' ? selectedCategory : idOf(categories[0]) || '');
    const parentId = parent ? String(idOf(parent)) : '';

    setFormValues({
      categoryId: catId,
      parentSubCategoryId: parentId,
      subCategoryName: '',
      description: '',
      isActive: true,
    });

    setModalState({
      isOpen: true,
      mode: 'create',
      data: null,
      defaultParentId: parentId,
      defaultCategoryId: catId,
    });
  };

  const openEditModal = (node) => {
    const catId = typeof node.categoryId === 'object' && node.categoryId !== null
      ? idOf(node.categoryId)
      : (node.categoryId || '');
    const parentId = node.parentSubCategoryId ? String(idOf(node.parentSubCategoryId)) : '';

    setFormValues({
      categoryId: catId,
      parentSubCategoryId: parentId,
      subCategoryName: node.subCategoryName || '',
      description: node.description || '',
      isActive: node.isActive !== undefined ? Boolean(node.isActive) : true,
    });

    setModalState({
      isOpen: true,
      mode: 'edit',
      data: node,
      defaultParentId: parentId,
      defaultCategoryId: catId,
    });
  };

  const closeModal = () => {
    setModalState({
      isOpen: false,
      mode: 'create',
      data: null,
      defaultParentId: null,
      defaultCategoryId: '',
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formValues.subCategoryName.trim()) {
      toast.error('SubCategory name is required');
      return;
    }
    if (!formValues.categoryId) {
      toast.error('Please select a category');
      return;
    }

    if (modalState.mode === 'create') {
      createMutation.mutate({
        categoryId: formValues.categoryId,
        parentSubCategoryId: formValues.parentSubCategoryId || null,
        subCategoryName: formValues.subCategoryName.trim(),
        description: formValues.description.trim(),
        isActive: formValues.isActive,
      });
    } else {
      const editId = idOf(modalState.data);
      updateMutation.mutate({
        id: editId,
        data: {
          subCategoryName: formValues.subCategoryName.trim(),
          description: formValues.description.trim(),
          parentSubCategoryId: formValues.parentSubCategoryId || null,
          isActive: formValues.isActive,
        },
      });
    }
  };

  // Safe delete handler
  const promptDelete = (node) => {
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    if (hasChildren) {
      setDeleteWarningNode(node);
    } else {
      showConfirm(
        `Are you sure you want to delete "${node.subCategoryName}"?`,
        () => deleteMutation.mutate(idOf(node))
      );
    }
  };

  // Available parent options for the modal dropdown (scoped to formValues.categoryId)
  const availableParents = useMemo(() => {
    if (!formValues.categoryId) return [];

    // Filter flat subcategories for the selected category
    const categorySubs = flatSubCategories.filter(
      (s) => String(idOf(s.categoryId)) === String(formValues.categoryId)
    );

    // Build a category-specific tree
    const catTree = buildTreeFromFlat(categorySubs, formValues.categoryId);
    const catFlat = flattenTree(catTree);

    // In edit mode: exclude the item itself and all its descendants
    let excludedIds = new Set();
    if (modalState.mode === 'edit' && modalState.data) {
      const currentDescendantIds = getDescendantIds(modalState.data);
      excludedIds = new Set(currentDescendantIds);
    }

    return catFlat.filter((node) => {
      // Exclude self and descendants
      if (excludedIds.has(String(idOf(node)))) return false;
      // Exclude nodes that are already at Level 4 (since max allowed is Level 4)
      if (node.level >= 4) return false;
      return true;
    });
  }, [formValues.categoryId, flatSubCategories, modalState.mode, modalState.data]);

  // Calculate the target level for the preview in modal
  const targetLevel = useMemo(() => {
    if (!formValues.parentSubCategoryId) return 1;
    const parentNode = availableParents.find(
      (p) => String(idOf(p)) === String(formValues.parentSubCategoryId)
    );
    return parentNode ? (parentNode.level || 1) + 1 : 1;
  }, [formValues.parentSubCategoryId, availableParents]);

  // Level Badge Renderer
  const renderLevelBadge = (level) => {
    const lvl = Number(level) || 1;
    switch (lvl) {
      case 1:
        return (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              fontSize: '0.7rem',
              fontWeight: 700,
              backgroundColor: '#ecfdf5',
              color: '#065f46',
              border: '1px solid #a7f3d0',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            Level 1 (Root)
          </span>
        );
      case 2:
        return (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              fontSize: '0.7rem',
              fontWeight: 700,
              backgroundColor: '#eff6ff',
              color: '#1e40af',
              border: '1px solid #bfdbfe',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            Level 2
          </span>
        );
      case 3:
        return (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              fontSize: '0.7rem',
              fontWeight: 700,
              backgroundColor: '#fffbeb',
              color: '#92400e',
              border: '1px solid #fde68a',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            Level 3
          </span>
        );
      case 4:
        return (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              fontSize: '0.7rem',
              fontWeight: 700,
              backgroundColor: '#f5f3ff',
              color: '#6d28d9',
              border: '1px solid #ddd6fe',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            Level 4 (Max)
          </span>
        );
      default:
        return (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              fontSize: '0.7rem',
              fontWeight: 600,
              backgroundColor: '#f3f4f6',
              color: '#4b5563',
            }}
          >
            Level {lvl}
          </span>
        );
    }
  };

  // Filter matches for search
  const isNodeMatching = (node, query) => {
    if (!query) return true;
    const q = query.toLowerCase();
    const nameMatch = (node.subCategoryName || '').toLowerCase().includes(q);
    const descMatch = (node.description || '').toLowerCase().includes(q);
    if (nameMatch || descMatch) return true;

    // Check if any descendant matches
    if (Array.isArray(node.children)) {
      return node.children.some((child) => isNodeMatching(child, query));
    }
    return false;
  };

  // Category name lookup helper
  const getCategoryName = (catRef) => {
    if (!catRef) return 'Unknown';
    if (typeof catRef === 'object' && catRef.categoryName) return catRef.categoryName;
    const found = categories.find((c) => String(idOf(c)) === String(catRef));
    return found ? found.categoryName : 'Unknown';
  };

  // Recursive Tree Node Component with true directory rail tree connectors (├──, └──, │)
  const TreeNode = ({ node, depth = 0, isLast = false, parentRails = [] }) => {
    const nodeId = String(idOf(node));
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isExpanded = expandedNodes[nodeId] ?? (depth < 2); // auto-expand top 2 levels by default
    const currentLevel = node.level || depth + 1;
    const canAddChild = currentLevel < 4;

    // If search active and this node + descendants do not match, hide
    if (searchQuery && !isNodeMatching(node, searchQuery)) {
      return null;
    }

    // Apply level filter
    if (levelFilter !== 'all' && Number(levelFilter) !== currentLevel) {
      if (!node.children?.some((c) => isNodeMatching(c, searchQuery))) {
        // filter out
      }
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      const matchStatus = statusFilter === 'active' ? node.isActive : !node.isActive;
      if (!matchStatus && !hasChildren) return null;
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          className="tree-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.6rem 0.95rem',
            paddingLeft: `${Math.max(12, depth * 24 + 12)}px`,
            borderBottom: '1px solid #f1f5f9',
            backgroundColor: !hasChildren ? '#ffffff' : depth % 2 === 0 ? '#fcfdfd' : '#f8fafc',
            transition: 'all 0.15s ease',
            position: 'relative',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = !hasChildren ? '#f0fdf4' : '#f1f5f9';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = !hasChildren ? '#ffffff' : depth % 2 === 0 ? '#fcfdfd' : '#f8fafc';
          }}
        >
          {/* Left: Tree Connectors + Expander + Icon + Name + Badges */}
          <div style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, gap: '0.45rem' }}>
            {/* Tree Branch Visual Connectors (├──, └──, │) matching directory format */}
            {depth > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontFamily: 'Consolas, Menlo, Monaco, "Courier New", monospace',
                  fontSize: '0.95rem',
                  lineHeight: 1,
                  color: '#94a3b8',
                  userSelect: 'none',
                  whiteSpace: 'pre',
                  letterSpacing: '0px',
                  marginRight: '2px',
                }}
              >
                {parentRails.map((hasRail, rIdx) => (
                  <span
                    key={rIdx}
                    style={{
                      display: 'inline-block',
                      width: '18px',
                      color: hasRail ? '#94a3b8' : 'transparent',
                      textAlign: 'center',
                    }}
                  >
                    {hasRail ? '│' : ' '}
                  </span>
                ))}
                <span
                  style={{
                    display: 'inline-block',
                    color: '#64748b',
                    fontWeight: 700,
                  }}
                >
                  {isLast ? '└── ' : '├── '}
                </span>
              </span>
            )}

            {/* Folder Toggle or Leaf Target Icon */}
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpand(nodeId)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: '#d97706',
                  borderRadius: '4px',
                  transition: 'background-color 0.15s ease',
                }}
                title={isExpanded ? 'Collapse branch' : 'Expand branch'}
              >
                {isExpanded ? <MdExpandMore size={18} /> : <MdChevronRight size={18} />}
                <span style={{ marginLeft: '2px', display: 'inline-flex' }}>
                  {isExpanded ? <MdFolderOpen size={18} color="#d97706" /> : <MdFolder size={18} color="#d97706" />}
                </span>
              </button>
            ) : (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '20px',
                  height: '20px',
                  marginRight: '2px',
                }}
                title="Final Subcategory Target (Ready for Pooja Content)"
              >
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    backgroundColor: '#059669',
                    boxShadow: '0 0 0 2px #d1fae5',
                    display: 'inline-block',
                  }}
                />
              </span>
            )}

            {/* SubCategory Title */}
            <span
              style={{
                fontWeight: !hasChildren ? 700 : depth === 0 ? 700 : 600,
                fontSize: depth === 0 ? '0.9rem' : '0.86rem',
                color: !hasChildren ? '#0f172a' : '#1e293b',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {node.subCategoryName}
            </span>

            {/* Level Badge */}
            {renderLevelBadge(currentLevel)}

            {/* Final Target vs Branch Badge */}
            {hasChildren ? (
              <span
                style={{
                  fontSize: '0.72rem',
                  color: '#475569',
                  backgroundColor: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  padding: '0.12rem 0.5rem',
                  borderRadius: '6px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
                title={`Parent branch with ${node.children.length} nested items. Cannot upload content directly here.`}
              >
                <MdFolderOpen size={13} color="#d97706" />
                <span>Branch ({node.children.length} {node.children.length === 1 ? 'sub-item' : 'sub-items'})</span>
              </span>
            ) : (
              <span
                style={{
                  fontSize: '0.72rem',
                  color: '#065f46',
                  backgroundColor: '#ecfdf5',
                  border: '1.5px solid #86efac',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 1px 2px rgba(16, 185, 129, 0.1)',
                }}
                title="This is the final subcategory. Ready for Pooja upload."
              >
                <span>🎯</span>
                <span>Final SubCategory (Target)</span>
              </span>
            )}

            {/* Active / Inactive Pill */}
            {node.isActive ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  color: '#15803d',
                  backgroundColor: '#dcfce7',
                  padding: '0.08rem 0.35rem',
                  borderRadius: '4px',
                }}
              >
                <MdCheckCircle size={11} /> Active
              </span>
            ) : (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  color: '#94a3b8',
                  backgroundColor: '#f1f5f9',
                  padding: '0.08rem 0.35rem',
                  borderRadius: '4px',
                }}
              >
                <MdCancel size={11} /> Inactive
              </span>
            )}

            {/* Category label if 'All' view */}
            {selectedCategory === 'all' && depth === 0 && (
              <span
                style={{
                  fontSize: '0.68rem',
                  color: '#64748b',
                  backgroundColor: '#f1f5f9',
                  padding: '0.1rem 0.45rem',
                  borderRadius: '4px',
                  border: '1px solid #e2e8f0',
                }}
              >
                {getCategoryName(node.categoryId)}
              </span>
            )}

            {/* Description Snippet */}
            {node.description && (
              <span
                style={{
                  fontSize: '0.74rem',
                  color: '#64748b',
                  maxWidth: '240px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontStyle: 'italic',
                }}
              >
                — {node.description}
              </span>
            )}
          </div>

          {/* Right: Modern Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
            {canAddChild && (
              <button
                type="button"
                onClick={() => openCreateModal(node)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '0 0.65rem',
                  height: '28px',
                  borderRadius: '8px',
                  backgroundColor: '#ffffff',
                  color: '#065f46',
                  border: '1.5px solid #a7f3d0',
                  cursor: 'pointer',
                  transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: '0 1px 2px rgba(16, 185, 129, 0.08)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#ecfdf5';
                  e.currentTarget.style.borderColor = '#34d399';
                  e.currentTarget.style.color = '#047857';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(16, 185, 129, 0.18)';
                  const iconBadge = e.currentTarget.querySelector('.child-icon-badge');
                  if (iconBadge) {
                    iconBadge.style.backgroundColor = '#a7f3d0';
                    iconBadge.style.color = '#065f46';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#a7f3d0';
                  e.currentTarget.style.color = '#065f46';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(16, 185, 129, 0.08)';
                  const iconBadge = e.currentTarget.querySelector('.child-icon-badge');
                  if (iconBadge) {
                    iconBadge.style.backgroundColor = '#dcfce7';
                    iconBadge.style.color = '#059669';
                  }
                }}
                title={`Add nested child under "${node.subCategoryName}" (Level ${currentLevel + 1})`}
              >
                <span
                  className="child-icon-badge"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    backgroundColor: '#dcfce7',
                    color: '#059669',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <MdAdd size={13} />
                </span>
                <span style={{ fontWeight: 700, fontSize: '0.74rem', letterSpacing: '0.01em' }}>Child</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openEditModal(node)}
              title="Edit / Move SubCategory"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#475569',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#eef2ff';
                e.currentTarget.style.borderColor = '#c7d2fe';
                e.currentTarget.style.color = '#4338ca';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff';
                e.currentTarget.style.borderColor = '#e2e8f0';
                e.currentTarget.style.color = '#475569';
              }}
            >
              <MdEdit size={14} />
            </button>

            <button
              type="button"
              onClick={() => promptDelete(node)}
              title="Delete SubCategory"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid #fecaca',
                backgroundColor: '#ffffff',
                color: '#dc2626',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#fef2f2';
                e.currentTarget.style.borderColor = '#f87171';
                e.currentTarget.style.color = '#b91c1c';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff';
                e.currentTarget.style.borderColor = '#fecaca';
                e.currentTarget.style.color = '#dc2626';
              }}
            >
              <MdDeleteOutline size={15} />
            </button>
          </div>
        </div>

        {/* Children Render */}
        {hasChildren && isExpanded && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {node.children.map((child, idx) => (
              <TreeNode
                key={idOf(child)}
                node={child}
                depth={depth + 1}
                isLast={idx === node.children.length - 1}
                parentRails={[...parentRails, !isLast]}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="page-content animate-fade-in" style={{ width: '100%', maxWidth: '100%', padding: embedded ? '0' : undefined }}>
      {/* Top Header */}
      {!embedded && (
        <div className="top-header" style={{ margin: '-0.95rem -1.25rem 0.9rem -1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  padding: '0.42rem 0.95rem',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.transform = 'translateX(-3px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(0, 0, 0, 0.08)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(130, 0, 30, 0.08)',
                    color: 'var(--primary-color, #8b1d24)',
                  }}
                >
                  <MdArrowBack size={15} />
                </span>
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/manage-pooja')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  padding: '0.42rem 0.95rem',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.transform = 'translateX(-3px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(0, 0, 0, 0.08)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(130, 0, 30, 0.08)',
                    color: 'var(--primary-color, #8b1d24)',
                  }}
                >
                  <MdArrowBack size={15} />
                </span>
                <span>Back to Pooja</span>
              </button>
            )}
            <div>
              <h1 className="header-title" style={{ margin: 0 }}>
                Manage Pooja Sub Categories
              </h1>
              <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                Multi-level hierarchy tree (Supports up to 4 nesting levels: Root Level 1, Level 2, Level 3, Level 4).
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => refetchSubCategories()}
              title="Refresh subcategories"
              disabled={isSubCatFetching}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.55rem',
                padding: '0.42rem 0.95rem',
                backgroundColor: '#ffffff',
                color: '#1e293b',
                border: '1.5px solid #e2e8f0',
                borderRadius: '10px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: isSubCatFetching ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                opacity: isSubCatFetching ? 0.75 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isSubCatFetching) {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(0, 0, 0, 0.08)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isSubCatFetching) {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                }
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: isSubCatFetching ? 'rgba(130, 0, 30, 0.08)' : '#f1f5f9',
                  color: isSubCatFetching ? 'var(--primary-color, #8b1d24)' : '#475569',
                  transition: 'all 0.2s ease',
                }}
              >
                <MdRefresh size={15} className={isSubCatFetching ? 'animate-spin' : ''} />
              </span>
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openCreateModal()}
            >
              <MdAdd size={16} /> Add SubCategory
            </button>
          </div>
        </div>
      )}

      {/* Control Bar: Category Selector, Search, View Mode, Quick Expand */}
      <div
        className="glass-panel"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
        }}
      >
        {/* Left: Category selector & Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '280px' }}>
          {/* Category Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>
              Category:
            </label>
            <select
              className="input-field"
              style={{ width: 'auto', minWidth: '180px', padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map((cat) => (
                <option key={idOf(cat)} value={idOf(cat)}>
                  {cat.categoryName}
                </option>
              ))}
            </select>
          </div>

          {/* Search Box */}
          <div style={{ position: 'relative', minWidth: '220px', flex: 1 }}>
            <MdSearch
              size={18}
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              type="text"
              placeholder="Search subcategory by name or description..."
              className="input-field"
              style={{ paddingLeft: '32px', fontSize: '0.82rem', height: '34px' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#94a3b8',
                }}
              >
                <MdClose size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Right: Filters & View Toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* Level Filter */}
          <select
            className="input-field"
            style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="all">All Levels</option>
            <option value="1">Level 1 (Root)</option>
            <option value="2">Level 2</option>
            <option value="3">Level 3</option>
            <option value="4">Level 4</option>
          </select>

          {/* Status Filter */}
          <select
            className="input-field"
            style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          {/* Tree Expander Controls */}
          {viewMode === 'tree' && (
            <div style={{ display: 'inline-flex', border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={expandAll}
                className="view-toggle-btn"
                style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem', gap: '4px', border: 'none' }}
                title="Expand All"
              >
                <MdUnfoldMore size={16} /> Expand
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="view-toggle-btn"
                style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem', gap: '4px', border: 'none' }}
                title="Collapse All"
              >
                <MdUnfoldLess size={16} /> Collapse
              </button>
            </div>
          )}

          {/* View Toggle (List View first by default) */}
          <div className="view-toggle-group">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
              title="Flat List View"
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

          {/* Primary Add button when embedded */}
          {embedded && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
              onClick={() => openCreateModal()}
            >
              <MdAdd size={15} /> Add SubCategory
            </button>
          )}
        </div>
      </div>

      {/* Informative Guidance Banner: Hierarchy Rule */}
      <div
        style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '0.65rem 1rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: '#0f172a' }}>
          <MdInfoOutline size={18} color="var(--primary-color, #8b1d24)" style={{ flexShrink: 0 }} />
          <span>
            <strong>Hierarchy Rule: "Last One is Final, Not All"</strong> — Only leaf subcategories without children can hold Pooja items.
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem' }}>
          <span style={{ padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569', fontWeight: 600 }}>
            📁 Parent Branch
          </span>
          <span style={{ color: '#94a3b8' }}>→</span>
          <span style={{ padding: '0.15rem 0.55rem', borderRadius: '6px', background: '#ecfdf5', border: '1.5px solid #86efac', color: '#065f46', fontWeight: 700 }}>
            🎯 Final SubCategory (Target)
          </span>
        </div>
      </div>

      {/* Main Container */}
      <div className="clean-table-wrap" style={{ width: '100%', minHeight: '380px' }}>
        <div className="clean-table-header">
          <span className="clean-table-count">
            Sub Categories (<strong>{allFlattenedNodes.length}</strong> total)
            {selectedCategory !== 'all' && (
              <span style={{ fontWeight: 400, marginLeft: '6px', color: '#64748b' }}>
                in {getCategoryName(selectedCategory)}
              </span>
            )}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.75rem', color: '#64748b' }}>
            <span>Nesting Guide:</span>
            {renderLevelBadge(1)}
            <span style={{ color: '#cbd5e1' }}>›</span>
            {renderLevelBadge(2)}
            <span style={{ color: '#cbd5e1' }}>›</span>
            {renderLevelBadge(3)}
            <span style={{ color: '#cbd5e1' }}>›</span>
            {renderLevelBadge(4)}
          </div>
        </div>

        {isSubCatLoading || isCatLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            <MdRefresh size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem auto' }} />
            <p>Loading subcategories hierarchy...</p>
          </div>
        ) : hierarchyTree.length === 0 ? (
          <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
            <MdAccountTree size={42} style={{ color: '#cbd5e1', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              No Sub Categories Found
            </h3>
            <p style={{ fontSize: '0.82rem', maxWidth: '420px', margin: '0 auto 1.25rem auto' }}>
              {selectedCategory !== 'all'
                ? `No subcategories exist for "${getCategoryName(selectedCategory)}" yet. Create root subcategories or nested branches.`
                : 'Get started by creating your first Level 1 Root SubCategory under any category.'}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openCreateModal()}
            >
              <MdAdd size={16} /> Create SubCategory
            </button>
          </div>
        ) : viewMode === 'tree' ? (
          /* Tree View */
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {hierarchyTree.map((rootNode, idx) => (
              <TreeNode
                key={idOf(rootNode)}
                node={rootNode}
                depth={0}
                isLast={idx === hierarchyTree.length - 1}
                parentRails={[]}
              />
            ))}
          </div>
        ) : (
          /* Flat List Table View */
          <table className="clean-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th style={{ width: '22%' }}>SubCategory Name</th>
                <th style={{ width: '28%' }}>Hierarchy Path</th>
                <th style={{ width: '12%' }}>Level</th>
                <th style={{ width: '14%' }}>Category</th>
                <th style={{ width: '10%' }}>Status</th>
                <th style={{ width: '14%', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {allFlattenedNodes
                .filter((node) => {
                  if (searchQuery && !isNodeMatching(node, searchQuery)) return false;
                  if (levelFilter !== 'all' && Number(levelFilter) !== (node.level || 1)) return false;
                  if (statusFilter !== 'all') {
                    const match = statusFilter === 'active' ? node.isActive : !node.isActive;
                    if (!match) return false;
                  }
                  return true;
                })
                .map((node) => {
                  const currentLevel = node.level || 1;
                  const canAddChild = currentLevel < 4;
                  return (
                    <tr key={idOf(node)}>
                      <td style={{ fontWeight: 600 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            paddingLeft: `${Math.max(0, (currentLevel - 1) * 20)}px`,
                          }}
                        >
                          {currentLevel > 1 && (
                            <span style={{ color: '#94a3b8', fontSize: '0.8rem', userSelect: 'none' }}>└─</span>
                          )}
                          <MdAccountTree
                            size={15}
                            style={{ color: node.isLeaf ? '#15803d' : 'var(--primary-color, #8b1d24)' }}
                          />
                          <span>{node.subCategoryName}</span>
                          {!node.isLeaf ? (
                            <span
                              style={{
                                fontSize: '0.65rem',
                                padding: '0.1rem 0.4rem',
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                borderRadius: '4px',
                                color: '#475569',
                                fontWeight: 600,
                              }}
                            >
                              📁 Branch ({node.childrenCount})
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: '0.65rem',
                                padding: '0.1rem 0.4rem',
                                background: '#ecfdf5',
                                border: '1px solid #a7f3d0',
                                borderRadius: '4px',
                                color: '#065f46',
                                fontWeight: 700,
                              }}
                            >
                              ✓ Final
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: '#475569' }}>
                        {node.pathString || node.subCategoryName}
                      </td>
                      <td>{renderLevelBadge(currentLevel)}</td>
                      <td>{getCategoryName(node.categoryId)}</td>
                      <td>
                        {node.isActive ? (
                          <span style={{ color: '#15803d', fontWeight: 600, fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <MdCheckCircle size={13} /> Active
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontWeight: 600, fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <MdCancel size={13} /> Inactive
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          {canAddChild && (
                            <button
                              type="button"
                              onClick={() => openCreateModal(node)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '0 0.55rem',
                                height: '26px',
                                borderRadius: '7px',
                                backgroundColor: '#ffffff',
                                color: '#065f46',
                                border: '1.5px solid #a7f3d0',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                boxShadow: '0 1px 2px rgba(16, 185, 129, 0.06)',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#ecfdf5';
                                e.currentTarget.style.borderColor = '#34d399';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = '#ffffff';
                                e.currentTarget.style.borderColor = '#a7f3d0';
                              }}
                              title="Add child"
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '16px',
                                  height: '16px',
                                  borderRadius: '50%',
                                  backgroundColor: '#dcfce7',
                                  color: '#059669',
                                }}
                              >
                                <MdAdd size={11} />
                              </span>
                              <span style={{ fontWeight: 700, fontSize: '0.72rem' }}>Child</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-icon-sm edit"
                            onClick={() => openEditModal(node)}
                            title="Edit / Move"
                          >
                            <MdEdit size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-sm delete"
                            onClick={() => promptDelete(node)}
                            title="Delete"
                          >
                            <MdDeleteOutline size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {modalState.isOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-content glass-panel"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px', width: '100%' }}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {modalState.mode === 'create' ? 'Create Sub Category' : 'Edit / Move Sub Category'}
              </h2>
              <button type="button" className="modal-close-btn" onClick={closeModal}>
                <MdClose size={20} />
              </button>
            </div>

            <form className="modal-body" onSubmit={handleSave}>
              {/* Category Selection */}
              <div className="input-group">
                <label className="input-label">
                  Category <span className="req">*</span>
                </label>
                <select
                  className="input-field"
                  value={formValues.categoryId}
                  onChange={(e) => {
                    const newCatId = e.target.value;
                    setFormValues((prev) => ({
                      ...prev,
                      categoryId: newCatId,
                      parentSubCategoryId: '', // reset parent when category changes
                    }));
                  }}
                  disabled={modalState.mode === 'edit'} // category is fixed for existing node
                  required
                >
                  <option value="" disabled>Select a category</option>
                  {categories.map((cat) => (
                    <option key={idOf(cat)} value={idOf(cat)}>
                      {cat.categoryName}
                    </option>
                  ))}
                </select>
                {modalState.mode === 'edit' && (
                  <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                    Category cannot be changed. You can move this item under another parent subcategory within the same category below.
                  </span>
                )}
              </div>

              {/* Parent SubCategory Selection (Nesting) */}
              <div className="input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="input-label">Parent Sub Category</label>
                  <span style={{ fontSize: '0.75rem', color: '#475569' }}>
                    Will be: <strong>{renderLevelBadge(targetLevel)}</strong>
                  </span>
                </div>
                <select
                  className="input-field"
                  value={formValues.parentSubCategoryId}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      parentSubCategoryId: e.target.value,
                    }))
                  }
                >
                  <option value="">
                    None — Root Sub Category (Level 1)
                  </option>
                  {availableParents.map((parent) => {
                    const indent = '    '.repeat((parent.level || 1) - 1);
                    const prefix = (parent.level || 1) === 1 ? '• ' : '└─ ';
                    return (
                      <option key={idOf(parent)} value={idOf(parent)}>
                        {indent}
                        {prefix}
                        {parent.subCategoryName} (L{parent.level || 1})
                      </option>
                    );
                  })}
                </select>
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                  Select "None" for Level 1 Root, or select an existing subcategory (L1–L3) to nest under it. Max nesting depth is Level 4.
                </span>
              </div>

              {/* SubCategory Name */}
              <div className="input-group">
                <label className="input-label">
                  Sub Category Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g., Rudrabhishek, Navgrah Havan, Daily Vidhi..."
                  value={formValues.subCategoryName}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      subCategoryName: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              {/* Description */}
              <div className="input-group">
                <label className="input-label">Description (Optional)</label>
                <textarea
                  className="input-field"
                  rows={2}
                  placeholder="Brief description of this subcategory..."
                  value={formValues.description}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Is Active Toggle */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem 0',
                }}
              >
                <input
                  type="checkbox"
                  id="subcat-is-active"
                  checked={formValues.isActive}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      isActive: e.target.checked,
                    }))
                  }
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label
                  htmlFor="subcat-is-active"
                  style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}
                >
                  Active Sub Category
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn-outline-action"
                  onClick={closeModal}
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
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
                    : modalState.mode === 'create'
                    ? 'Create SubCategory'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SAFEGUARDED DELETE WARNING MODAL */}
      {deleteWarningNode && (
        <div className="modal-overlay" onClick={() => setDeleteWarningNode(null)}>
          <div
            className="modal-content glass-panel"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '440px', width: '100%' }}
          >
            <div className="modal-header" style={{ borderBottom: '1px solid #fee2e2' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#b91c1c' }}>
                <MdWarningAmber size={24} />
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

            <div className="modal-body" style={{ padding: '1rem 0' }}>
              <p style={{ fontSize: '0.88rem', color: '#334155', lineHeight: 1.5, margin: 0 }}>
                <strong>"{deleteWarningNode.subCategoryName}"</strong> has{' '}
                <span style={{ color: '#b91c1c', fontWeight: 700 }}>
                  {deleteWarningNode.children?.length || 0} child subcategories
                </span>.
              </p>
              <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.5rem', lineHeight: 1.5 }}>
                Deleting a parent subcategory may delete or orphan its nested children and could fail if poojas are currently assigned to them.
              </p>
              <p style={{ fontSize: '0.82rem', color: '#b91c1c', fontWeight: 600, marginTop: '0.5rem' }}>
                Are you sure you want to proceed with deletion?
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="btn-outline-action"
                  onClick={() => setDeleteWarningNode(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
                  onClick={() => deleteMutation.mutate(idOf(deleteWarningNode))}
                  disabled={deleteMutation.isPending}
                >
                  <MdDeleteOutline size={16} />
                  {deleteMutation.isPending ? 'Deleting...' : 'Yes, Delete Safeguarded'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagePoojaSubCategory;
