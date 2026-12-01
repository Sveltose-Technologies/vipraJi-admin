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
import { getAllStotramCategories } from '../api/stotramCategory';
import {
  getAllStotramSubCategories,
  getStotramSubCategoryTree,
  createStotramSubCategory,
  updateStotramSubCategory,
  deleteStotramSubCategory,
} from '../api/stotramSubCategory';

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

  const hasPrebuiltChildren = filtered.some(
    (item) => Array.isArray(item.children) && item.children.length > 0
  );

  if (hasPrebuiltChildren) {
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
    const current = itemMap.get(String(idOf(item)));
    const parentId = item.parentSubCategoryId
      ? String(idOf(item.parentSubCategoryId))
      : (item.parentId ? String(idOf(item.parentId)) : null);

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

const ManageStotramSubCategory = ({ embedded = false, onBack }) => {
  const navigate = useNavigate();
  const { showConfirm } = useConfirmModal();
  const queryClient = useQueryClient();

  // Filters & UI State
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'tree' (Default to Flat Table View)
  const [expandedNodes, setExpandedNodes] = useState({});

  // Modal State
  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'create', // 'create' | 'edit'
    data: null,
    defaultParentId: null,
    defaultCategoryId: '',
  });

  // Form State
  const [formValues, setFormValues] = useState({
    categoryId: '',
    parentSubCategoryId: '',
    subCategoryName: '',
    description: '',
    isActive: true,
  });

  // Safeguarded Deletion Warning State
  const [deleteWarningNode, setDeleteWarningNode] = useState(null);

  // Queries
  const { data: rawCategories = [], isLoading: isLoadingCats } = useQuery({
    queryKey: ['stotramCategories'],
    queryFn: getAllStotramCategories,
  });

  const categories = useMemo(() => {
    return Array.isArray(rawCategories)
      ? rawCategories
      : rawCategories?.data || rawCategories?.categories || [];
  }, [rawCategories]);

  // Main Subcategories Query (Full Tree with tree: true)
  const {
    data: rawSubCategories = [],
    isLoading: isLoadingSubs,
    isFetching: isFetchingSubs,
    refetch: refetchSubs,
  } = useQuery({
    queryKey: ['stotramSubCategories'],
    queryFn: () => getAllStotramSubCategories({ tree: true }),
  });

  const flatSubCategories = useMemo(() => {
    return Array.isArray(rawSubCategories)
      ? rawSubCategories
      : rawSubCategories?.data || rawSubCategories?.subCategories || [];
  }, [rawSubCategories]);

  // Dedicated query: Tree hierarchy if a specific category is selected
  const { data: rawTreeData } = useQuery({
    queryKey: ['stotramSubCategoryTree', selectedCategory],
    queryFn: () => getStotramSubCategoryTree(selectedCategory),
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
    mutationFn: createStotramSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategoryTree'] });
      toast.success('Stotram Sub Category created successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create sub category');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateStotramSubCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategoryTree'] });
      toast.success('Stotram Sub Category updated successfully');
      closeModal();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update sub category');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteStotramSubCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategories'] });
      queryClient.invalidateQueries({ queryKey: ['stotramSubCategoryTree'] });
      toast.success('Stotram Sub Category deleted successfully');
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
    const parentId = node.parentSubCategoryId
      ? idOf(node.parentSubCategoryId)
      : (node.parentId ? idOf(node.parentId) : '');

    setFormValues({
      categoryId: catId,
      parentSubCategoryId: parentId,
      subCategoryName: node.subCategoryName || node.title || '',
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formValues.categoryId) {
      toast.error('Please select a Category');
      return;
    }
    if (!formValues.subCategoryName.trim()) {
      toast.error('Please enter Sub Category Name');
      return;
    }

    const payload = {
      categoryId: formValues.categoryId,
      subCategoryName: formValues.subCategoryName.trim(),
      description: formValues.description.trim(),
      isActive: Boolean(formValues.isActive),
    };

    if (formValues.parentSubCategoryId) {
      payload.parentSubCategoryId = formValues.parentSubCategoryId;
    }

    if (modalState.mode === 'edit' && modalState.data) {
      updateMutation.mutate({
        id: idOf(modalState.data),
        data: payload,
      });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDeleteClick = (node) => {
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    if (hasChildren) {
      // Show safeguarded warning modal
      setDeleteWarningNode(node);
    } else {
      showConfirm(`Are you sure you want to delete "${node.subCategoryName || node.title}"?`, () => {
        deleteMutation.mutate(idOf(node));
      });
    }
  };

  // Hierarchy candidates for the Parent Selector dropdown inside modal
  const parentCandidates = useMemo(() => {
    if (!formValues.categoryId) return [];

    const categorySubCategories = flatSubCategories.filter(
      (item) => String(idOf(item.categoryId)) === String(formValues.categoryId)
    );

    const tree = buildTreeFromFlat(categorySubCategories, formValues.categoryId);
    const flattened = flattenTree(tree);

    // If editing, filter out self and all its descendants to prevent circular reference
    if (modalState.mode === 'edit' && modalState.data) {
      const excludedIds = new Set(getDescendantIds(modalState.data));
      return flattened.filter((item) => !excludedIds.has(String(idOf(item))));
    }

    // Only allow parents up to level 3 so the child node is at most Level 4
    return flattened.filter((item) => (item.level || 1) < 4);
  }, [formValues.categoryId, flatSubCategories, modalState.mode, modalState.data]);

  // Statistics
  const stats = useMemo(() => {
    const total = allFlattenedNodes.length;
    const l1 = allFlattenedNodes.filter((n) => (n.level || 1) === 1).length;
    const l2 = allFlattenedNodes.filter((n) => (n.level || 1) === 2).length;
    const l3 = allFlattenedNodes.filter((n) => (n.level || 1) === 3).length;
    const l4 = allFlattenedNodes.filter((n) => (n.level || 1) === 4).length;
    const active = allFlattenedNodes.filter((n) => n.isActive).length;
    const leaves = allFlattenedNodes.filter((n) => n.isLeaf).length;
    return { total, l1, l2, l3, l4, active, leaves };
  }, [allFlattenedNodes]);

  // Filtered nodes for display
  const filteredFlattenedNodes = useMemo(() => {
    return allFlattenedNodes.filter((node) => {
      // Level filter
      if (levelFilter !== 'all' && String(node.level || 1) !== String(levelFilter)) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'all') {
        const isAct = statusFilter === 'active';
        if (Boolean(node.isActive) !== isAct) return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (node.subCategoryName || node.title || '').toLowerCase();
        const desc = (node.description || '').toLowerCase();
        const path = (node.pathString || '').toLowerCase();
        const catName = (node.categoryId?.categoryName || '').toLowerCase();
        return name.includes(q) || desc.includes(q) || path.includes(q) || catName.includes(q);
      }
      return true;
    });
  }, [allFlattenedNodes, levelFilter, statusFilter, searchQuery]);

  // Level Badge Helper
  const renderLevelBadge = (level) => {
    const lvl = level || 1;
    const config = {
      1: { label: 'Level 1 (Root)', bg: '#EEF2FF', color: '#4338CA', border: '#C7D2FE' },
      2: { label: 'Level 2', bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0' },
      3: { label: 'Level 3', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
      4: { label: 'Level 4 (Max)', bg: '#FAF5FF', color: '#7E22CE', border: '#E9D5FF' },
    };
    const c = config[lvl] || config[1];
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '0.12rem 0.45rem',
          borderRadius: '4px',
          fontSize: '0.68rem',
          fontWeight: 700,
          backgroundColor: c.bg,
          color: c.color,
          border: `1px solid ${c.border}`,
          whiteSpace: 'nowrap',
        }}
      >
        {c.label}
      </span>
    );
  };

  // Recursive Tree Node Component with true directory rail tree connectors (├──, └──, │)
  const TreeNode = ({ node, depth = 0, isLast = false, parentRails = [] }) => {
    const nodeId = String(idOf(node));
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isExpanded = expandedNodes[nodeId] ?? (depth < 2);
    const level = node.level || depth + 1;
    const isMaxLevel = level >= 4;
    const catName = node.categoryId?.categoryName || 'Unknown Category';

    // Search match highlight
    const matchesSearch = searchQuery.trim()
      ? (node.subCategoryName || node.title || '').toLowerCase().includes(searchQuery.toLowerCase().trim())
      : false;

    if (searchQuery && !matchesSearch && !node.children?.some(c => (c.subCategoryName || c.title || '').toLowerCase().includes(searchQuery.toLowerCase().trim()))) {
      return null;
    }

    if (levelFilter !== 'all' && Number(levelFilter) !== level) {
      if (!hasChildren) return null;
    }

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
                title="Final Subcategory Target (Ready for Stotram Content)"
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

            {/* SubCategory Name */}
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
              {node.subCategoryName || node.title}
            </span>

            {/* Level Badge */}
            {renderLevelBadge(level)}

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
                title="This is the final subcategory. Ready for Stotram upload."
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

            {/* Category tag if 'All' view */}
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
                {catName}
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
            {!isMaxLevel && (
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
                title={`Add nested child under "${node.subCategoryName || node.title}" (Level ${level + 1})`}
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
              onClick={() => handleDeleteClick(node)}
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
                key={String(idOf(child))}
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
    <div className={embedded ? 'embedded-subcat-manager' : 'page-content animate-fade-in'}>
      {/* Top Header (Only when not embedded) */}
      {!embedded && (
        <div className="top-header" style={{ margin: '-0.95rem -1.25rem 0.9rem -1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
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
                onClick={() => navigate('/manage-stotram')}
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
                <span>Back to Stotram</span>
              </button>
            )}
            <div>
              <h1 className="header-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MdAccountTree size={20} />
                Manage Stotram Sub Categories
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: 0 }}>
                Multi-level hierarchy tree (4 nesting levels: Root Level 1, Level 2, Level 3, Level 4).
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => {
                refetchSubs();
                toast.success('Hierarchy refreshed');
              }}
              title="Refresh subcategories"
              disabled={isFetchingSubs}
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
                cursor: isFetchingSubs ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                opacity: isFetchingSubs ? 0.75 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isFetchingSubs) {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(0, 0, 0, 0.08)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isFetchingSubs) {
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
                  backgroundColor: isFetchingSubs ? 'rgba(130, 0, 30, 0.08)' : '#f1f5f9',
                  color: isFetchingSubs ? 'var(--primary-color, #8b1d24)' : '#475569',
                  transition: 'all 0.2s ease',
                }}
              >
                <MdRefresh size={15} className={isFetchingSubs ? 'animate-spin' : ''} />
              </span>
              <span>Refresh</span>
            </button>
            <button className="btn btn-primary" onClick={() => openCreateModal(null)}>
              <MdAdd size={16} /> Add SubCategory
            </button>
          </div>
        </div>
      )}

      {/* Embedded Actions Bar */}
      {embedded && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.85rem',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Stotram SubCategory Hierarchy
            </h2>
            <p style={{ fontSize: '0.76rem', color: '#64748B', margin: 0 }}>
              Build and organize parent-child devotional stotram paths up to 4 levels.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              onClick={() => {
                refetchSubs();
                toast.success('Refreshed');
              }}
              disabled={isFetchingSubs}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.36rem 0.85rem',
                backgroundColor: '#ffffff',
                color: '#1e293b',
                border: '1.5px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: isFetchingSubs ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                opacity: isFetchingSubs ? 0.75 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isFetchingSubs) {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }
              }}
              onMouseLeave={(e) => {
                if (!isFetchingSubs) {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                }
              }}
            >
              <MdRefresh size={14} className={isFetchingSubs ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              className="btn btn-primary"
              onClick={() => openCreateModal(null)}
              style={{ padding: '0.32rem 0.75rem', fontSize: '0.78rem' }}
            >
              <MdAdd size={15} /> Add SubCategory
            </button>
          </div>
        </div>
      )}

      {/* Filter and Control Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '0.65rem 0.85rem',
          marginBottom: '0.85rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.65rem',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Left: Category selector, Level filter, Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', flex: 1 }}>
          {/* Category Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#475569' }}>Category:</span>
            <select
              className="input-field"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem', width: 'auto', minWidth: '160px' }}
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={idOf(c)} value={idOf(c)}>
                  {c.categoryName}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div style={{ position: 'relative', minWidth: '200px', flex: 1, maxWidth: '320px' }}>
            <MdSearch
              size={16}
              style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}
            />
            <input
              type="text"
              placeholder="Search subcategory by name or description..."
              className="input-field"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '28px', paddingRight: '22px', fontSize: '0.78rem', padding: '0.3rem 0.55rem 0.3rem 28px' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '6px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#94A3B8',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <MdClose size={14} />
              </button>
            )}
          </div>

          {/* Level Filter */}
          <select
            className="input-field"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem', width: 'auto' }}
          >
            <option value="all">All Levels</option>
            <option value="1">Level 1 (Roots)</option>
            <option value="2">Level 2</option>
            <option value="3">Level 3</option>
            <option value="4">Level 4 (Max)</option>
          </select>

          {/* Status Filter */}
          <select
            className="input-field"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem', width: 'auto' }}
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        {/* Right: Expand/Collapse & View Toggle */}
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {viewMode === 'tree' && (
            <>
              <button
                type="button"
                className="btn-outline-action"
                style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                onClick={expandAll}
                title="Expand All Nodes"
              >
                <MdUnfoldMore size={14} /> Expand All
              </button>
              <button
                type="button"
                className="btn-outline-action"
                style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                onClick={collapseAll}
                title="Collapse All Nodes"
              >
                <MdUnfoldLess size={14} /> Collapse All
              </button>
            </>
          )}

          {/* View Mode Toggle (List View first by default) */}
          <div className="view-toggle-group" style={{ marginLeft: '0.25rem' }}>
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

      {/* Summary Stat Pills */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '5px', fontSize: '0.74rem', color: '#475569' }}>
          Total SubCategories: <strong style={{ color: '#0F172A' }}>{stats.total}</strong>
        </div>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#EEF2FF', border: '1px solid #C7D2FE', borderRadius: '5px', fontSize: '0.74rem', color: '#4338CA' }}>
          Level 1 (Root): <strong>{stats.l1}</strong>
        </div>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '5px', fontSize: '0.74rem', color: '#15803D' }}>
          Level 2: <strong>{stats.l2}</strong>
        </div>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '5px', fontSize: '0.74rem', color: '#B45309' }}>
          Level 3: <strong>{stats.l3}</strong>
        </div>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#FAF5FF', border: '1px solid #E9D5FF', borderRadius: '5px', fontSize: '0.74rem', color: '#7E22CE' }}>
          Level 4 (Max): <strong>{stats.l4}</strong>
        </div>
        <div style={{ padding: '0.3rem 0.65rem', backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '5px', fontSize: '0.74rem', color: '#047857' }}>
          Final SubCategory Targets: <strong>{stats.leaves}</strong>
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
            <strong>Hierarchy Rule: "Last One is Final, Not All"</strong> — Only leaf subcategories without children can hold Stotram items.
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

      {/* CONTENT AREA: TREE VIEW OR TABLE VIEW */}
      {isLoadingSubs || isLoadingCats ? (
        <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748B' }}>
          <div className="spinner" style={{ margin: '0 auto 0.75rem', borderColor: 'var(--primary-color)', borderTopColor: 'transparent', width: '28px', height: '28px' }} />
          <p style={{ fontSize: '0.85rem', fontWeight: 500, margin: 0 }}>Loading Stotram subcategory hierarchy...</p>
        </div>
      ) : hierarchyTree.length === 0 ? (
        <div className="glass-panel" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
          <MdAccountTree size={40} color="#94A3B8" style={{ marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#1E293B', marginBottom: '0.35rem' }}>
            No Stotram SubCategories Found
          </h3>
          <p style={{ fontSize: '0.82rem', color: '#64748B', maxWidth: '420px', margin: '0 auto 1.25rem' }}>
            {selectedCategory !== 'all'
              ? 'This category does not have any subcategories yet. Start by creating a Level 1 Root subcategory.'
              : 'Your stotram subcategory library is currently empty. Click below to add your first subcategory.'}
          </p>
          <button className="btn btn-primary" onClick={() => openCreateModal(null)}>
            <MdAdd size={16} /> Add First SubCategory
          </button>
        </div>
      ) : viewMode === 'tree' ? (
        /* HIERARCHY TREE VIEW */
        <div className="clean-table-wrap" style={{ padding: '0.65rem 0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', paddingBottom: '0.45rem', borderBottom: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Hierarchy Structure ({hierarchyTree.length} root branches)
            </span>
            <span style={{ fontSize: '0.74rem', color: '#64748B' }}>
              Click arrow to expand/collapse • Use "+ Child" to nest under that node
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {hierarchyTree.map((rootNode, idx) => (
              <TreeNode
                key={String(idOf(rootNode))}
                node={rootNode}
                depth={0}
                isLast={idx === hierarchyTree.length - 1}
                parentRails={[]}
              />
            ))}
          </div>
        </div>
      ) : (
        /* FLAT TABLE VIEW */
        <div className="clean-table-wrap">
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{filteredFlattenedNodes.length}</strong> of <strong>{allFlattenedNodes.length}</strong> subcategories
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>SubCategory Name</th>
                <th>Hierarchy Path</th>
                <th>Level</th>
                <th>Category</th>
                <th>Status</th>
                <th style={{ textAlign: 'right', width: '130px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFlattenedNodes.map((item) => {
                const catName = item.categoryId?.categoryName || 'Unknown';
                const isMax = (item.level || 1) >= 4;
                return (
                  <tr key={String(idOf(item))}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        {item.isLeaf ? (
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#059669', display: 'inline-block' }} />
                        ) : (
                          <MdFolder size={16} color="#D97706" />
                        )}
                        <strong style={{ color: '#1E293B' }}>{item.subCategoryName || item.title}</strong>
                        {item.isLeaf && (
                          <span style={{ fontSize: '0.65rem', color: '#059669', backgroundColor: '#ECFDF5', padding: '0.08rem 0.35rem', borderRadius: '4px', border: '1px solid #A7F3D0' }}>
                            ✓ Final
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '0.75rem', color: '#475569', fontFamily: 'monospace' }}>
                        {item.pathString}
                      </span>
                    </td>
                    <td>{renderLevelBadge(item.level)}</td>
                    <td>
                      <span style={{ fontSize: '0.74rem', color: '#64748B', backgroundColor: '#F1F5F9', padding: '0.12rem 0.45rem', borderRadius: '4px' }}>
                        {catName}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          color: item.isActive ? '#15803D' : '#991B1B',
                          backgroundColor: item.isActive ? '#DCFCE7' : '#FEE2E2',
                          padding: '0.12rem 0.45rem',
                          borderRadius: '4px',
                        }}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
                        {!isMax && (
                          <button
                            type="button"
                            onClick={() => openCreateModal(item)}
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
                            title={`Add Child under "${item.subCategoryName || item.title}"`}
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
                          onClick={() => openEditModal(item)}
                          title="Edit"
                        >
                          <MdEdit size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm delete"
                          onClick={() => handleDeleteClick(item)}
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
        </div>
      )}

      {/* CREATE / EDIT / MOVE MODAL */}
      {modalState.isOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-content glass-panel animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px', width: '92%' }}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MdAccountTree size={20} color="var(--primary-color)" />
                <h2 className="modal-title">
                  {modalState.mode === 'edit'
                    ? 'Edit / Move Stotram SubCategory'
                    : modalState.defaultParentId
                    ? 'Create Nested Stotram Child'
                    : 'Create Stotram SubCategory'}
                </h2>
              </div>
              <button type="button" className="modal-close-btn" onClick={closeModal}>
                <MdClose size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Category Selector */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">
                  Category *
                </label>
                <select
                  className="input-field"
                  value={formValues.categoryId}
                  onChange={(e) => {
                    const newCatId = e.target.value;
                    setFormValues((prev) => ({
                      ...prev,
                      categoryId: newCatId,
                      parentSubCategoryId: '', // Reset parent when category changes
                    }));
                  }}
                  required
                >
                  <option value="" disabled>Select parent category</option>
                  {categories.map((cat) => (
                    <option key={idOf(cat)} value={idOf(cat)}>
                      {cat.categoryName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Parent SubCategory Selector (Nesting Hierarchy) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                  <label className="input-label" style={{ marginBottom: 0 }}>
                    Parent SubCategory (Nesting)
                  </label>
                  <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                    Leave as None for Level 1 Root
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
                  <option value="">— None (Level 1 Root SubCategory) —</option>
                  {parentCandidates.map((p) => {
                    const indent = '— '.repeat((p.level || 1) - 1);
                    return (
                      <option key={String(idOf(p))} value={String(idOf(p))}>
                        {indent}{p.subCategoryName || p.title} (Level {p.level})
                      </option>
                    );
                  })}
                </select>
                <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.25rem' }}>
                  {formValues.parentSubCategoryId ? (
                    <span style={{ color: '#166534', fontWeight: 600 }}>
                      ✓ Child will be created at{' '}
                      {(() => {
                        const sel = parentCandidates.find((c) => String(idOf(c)) === String(formValues.parentSubCategoryId));
                        const nextLevel = sel ? (sel.level || 1) + 1 : 2;
                        return `Level ${nextLevel}`;
                      })()}
                    </span>
                  ) : (
                    <span>This will be a top-level root subcategory under the selected category.</span>
                  )}
                </div>
              </div>

              {/* SubCategory Name */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">
                  SubCategory Name *
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Shiva Stotras, Rudrabhishek, Mahakaal Stotras"
                  value={formValues.subCategoryName}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      subCategoryName: e.target.value,
                    }))
                  }
                  required
                  autoFocus
                />
              </div>

              {/* Description */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">
                  Description (Optional)
                </label>
                <textarea
                  className="input-field"
                  rows="2"
                  placeholder="Brief description of this stotram subcategory..."
                  value={formValues.description}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  style={{ resize: 'vertical' }}
                />
              </div>

              {/* Active Toggle */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem 0.65rem',
                  backgroundColor: '#F8FAFC',
                  borderRadius: '6px',
                  border: '1px solid #E2E8F0',
                }}
              >
                <input
                  type="checkbox"
                  id="isActiveSubCat"
                  checked={formValues.isActive}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      isActive: e.target.checked,
                    }))
                  }
                  style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                />
                <label htmlFor="isActiveSubCat" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', cursor: 'pointer', margin: 0 }}>
                  Active (Visible in Stotram app library & selectors)
                </label>
              </div>

              {/* Modal Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem', borderTop: '1px solid #E2E8F0', paddingTop: '0.75rem' }}>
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
                    ? 'Update SubCategory'
                    : 'Create SubCategory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SAFEGUARDED DELETION WARNING MODAL */}
      {deleteWarningNode && (
        <div className="modal-overlay" onClick={() => setDeleteWarningNode(null)}>
          <div
            className="modal-content glass-panel animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '440px', width: '92%', borderLeft: '4px solid #ef4444' }}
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

            <div className="modal-body" style={{ padding: '1rem 0' }}>
              <p style={{ fontSize: '0.88rem', color: '#334155', lineHeight: 1.5, margin: 0 }}>
                <strong>"{deleteWarningNode.subCategoryName || deleteWarningNode.title}"</strong> has{' '}
                <span style={{ color: '#b91c1c', fontWeight: 700 }}>
                  {deleteWarningNode.children?.length || 0} child subcategories
                </span>.
              </p>
              <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.5rem', lineHeight: 1.5 }}>
                Deleting a parent subcategory may delete or orphan its nested children and could fail if Stotras are currently assigned to them.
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

export default ManageStotramSubCategory;
