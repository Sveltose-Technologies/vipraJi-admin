import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  MdAdd,
  MdEdit,
  MdDeleteOutline,
  MdSearch,
  MdRefresh,
  MdCheckCircle,
  MdVisibility,
  MdCalendarToday,
  MdFormatQuote,
  MdSelfImprovement,
  MdTempleHindu,
  MdAutoAwesome,
  MdViewModule,
  MdViewList,
  MdClose,
  MdSave,
  MdArrowBack,
  MdArrowForward,
  MdContentCopy,
  MdStar,
  MdStarBorder,
  MdEventAvailable,
} from 'react-icons/md';

import {
  getAllSpiritualCards,
  createSpiritualCard,
  updateSpiritualCard,
  deleteSpiritualCard,
  setDefaultSpiritualThought,
  publishOrAssignDailyThought,
  getActiveDefaultThought,
  getTodayPublicSpiritualCard,
} from '../api/dailySpiritualCard';
import { useConfirmModal } from '../contexts/ConfirmModalContext';
import Modal from '../components/Modal';

const LANGUAGE_OPTIONS = [
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'en', label: 'English' },
  { value: 'sa', label: 'Sanskrit (संस्कृत)' },
  { value: 'gu', label: 'Gujarati (ગુજરાતી)' },
];

const INITIAL_FORM_STATE = {
  date: new Date().toISOString().split('T')[0],
  language: 'hi',
  status: 'published',
  isDefault: false,
  thought: {
    title: '',
    content: '',
  },
  mantra: {
    title: '',
    text: '',
    meaning: '',
  },
  quote: {
    text: '',
    author: '',
  },
  festival: {
    isFestival: false,
    name: '',
    description: '',
  },
};

const SAMPLE_TEMPLATES = [
  {
    label: 'Gayatri Mantra & Bhagavad Gita',
    data: {
      thought: {
        title: 'आन्तरिक शुद्धि (Inner Purity)',
        content: 'सच्ची भक्ति और आध्यात्मिक उन्नति अहंकार और द्वेष से मुक्त शुद्ध मन से प्रारम्भ होती है।',
      },
      mantra: {
        title: 'गायत्री मन्त्र (Gayatri Mantra)',
        text: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
        meaning: 'हम उस प्राणस्वरूप, दुःखनाशक, सुखस्वरूप, श्रेष्ठ, तेजस्वी, पापनाशक, देवस्वरूप परमात्मा का ध्यान करते हैं। वह परमात्मा हमारी बुद्धि को सन्मार्ग पर प्रेरित करे।',
      },
      quote: {
        text: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥',
        author: 'श्रीमद्भगवद्गीता २.४७',
      },
      festival: {
        isFestival: false,
        name: '',
        description: '',
      },
    },
  },
  {
    label: 'Maha Mrityunjaya & Shiva Tattva',
    data: {
      thought: {
        title: 'शिव तत्व और वैराग्य (Divine Detachment)',
        content: 'भगवान शिव का स्मरण हमें भौतिक बंधनों से मुक्त कर आत्म-साक्षात्कार और परम शान्ति की ओर ले जाता है।',
      },
      mantra: {
        title: 'महामृत्युंजय मन्त्र (Maha Mrityunjaya Mantra)',
        text: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
        meaning: 'हम त्रिनेत्रधारी भगवान शिव की आराधना करते हैं, जो प्रत्येक श्वास में जीवन शक्ति का संचार करते हैं और हमें सांसारिक बंधनों व भय से मुक्त करते हैं।',
      },
      quote: {
        text: 'शान्तं पद्मासनस्थं शशिधरमुकुटं पञ्चवक्त्रं त्रिनेत्रम्।',
        author: 'शिव स्तुति',
      },
      festival: {
        isFestival: true,
        name: 'मासिक शिवरात्रि (Masik Shivaratri)',
        description: 'भगवान शिव एवं माता पार्वती की आराधना का पावन अवसर।',
      },
    },
  },
];

const ManageSpiritualCards = () => {
  const queryClient = useQueryClient();
  const { showConfirm } = useConfirmModal();

  // Filters & Pagination State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  // Modals State
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [formErrors, setFormErrors] = useState({});

  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewCard, setPreviewCard] = useState(null);

  // Assign to Date Modal State
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignCard, setAssignCard] = useState(null);
  const [assignDate, setAssignDate] = useState(new Date().toISOString().split('T')[0]);

  // Today's ISO date string
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Fetch Cards with React Query
  const {
    data: cardsResponse,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['spiritualCards', page, limit, statusFilter, languageFilter, searchQuery, startDate, endDate],
    queryFn: () =>
      getAllSpiritualCards({
        page,
        limit,
        status: statusFilter,
        language: languageFilter,
        search: searchQuery,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    keepPreviousData: true,
  });

  // Fetch Active Default Thought with React Query
  const {
    data: defaultThoughtResponse,
    refetch: refetchDefaultThought,
  } = useQuery({
    queryKey: ['activeDefaultSpiritualThought'],
    queryFn: getActiveDefaultThought,
    retry: 1,
  });

  // Fetch what the Public App currently receives from /daily-spiritual-card/today
  const {
    data: publicTodayResponse,
    refetch: refetchPublicToday,
  } = useQuery({
    queryKey: ['publicTodaySpiritualCard'],
    queryFn: getTodayPublicSpiritualCard,
    retry: 1,
  });

  const publicTodayCard = useMemo(
    () => publicTodayResponse?.data || publicTodayResponse || null,
    [publicTodayResponse]
  );

  const activeDefaultThought = useMemo(() => {
    const d =
      defaultThoughtResponse?.data ||
      defaultThoughtResponse?.thought ||
      defaultThoughtResponse?.record ||
      defaultThoughtResponse;
    if (!d || d.isFallback) return null;
    return d._id || d.id ? d : null;
  }, [defaultThoughtResponse]);

  const cards = useMemo(() => cardsResponse?.data || [], [cardsResponse]);
  const totalCount = cardsResponse?.total || cards.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const activeDefaultId = useMemo(() => {
    if (activeDefaultThought && (activeDefaultThought._id || activeDefaultThought.id)) {
      return activeDefaultThought._id || activeDefaultThought.id;
    }
    const defCard = cards.find((c) => c.isDefault === true);
    return defCard ? (defCard._id || defCard.id) : null;
  }, [activeDefaultThought, cards]);

  const isCardDefault = (card) => {
    if (!card) return false;
    const cId = card._id || card.id;
    return Boolean(activeDefaultId && String(cId) === String(activeDefaultId));
  };

  // Compute summary stats (1 Default, rest all Active)
  const stats = useMemo(() => {
    let hasTodayCard = false;

    cards.forEach((c) => {
      if (c.date === todayStr) hasTodayCard = true;
    });

    const activeCount = totalCount > 0 ? (activeDefaultId ? totalCount - 1 : totalCount) : 0;

    return {
      total: totalCount,
      active: activeCount,
      hasTodayCard,
    };
  }, [cards, totalCount, todayStr, activeDefaultId]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: createSpiritualCard,
    onSuccess: async (res) => {
      const createdId = res?.data?._id || res?._id || res?.data?.id || res?.id;
      let defaultFailed = false;
      if (formData.isDefault && createdId) {
        try {
          await setDefaultSpiritualThought(createdId);
        } catch (err) {
          defaultFailed = true;
          toast.error(err?.response?.data?.message || 'Card created, but failed to set as Default on server');
        }
      }
      queryClient.invalidateQueries(['spiritualCards']);
      queryClient.invalidateQueries(['activeDefaultSpiritualThought']);
      queryClient.invalidateQueries(['publicTodaySpiritualCard']);
      if (!defaultFailed) {
        toast.success(
          formData.isDefault
            ? 'Card created & set as the 1 Default thought! All others are Active.'
            : 'Spiritual card created successfully as Active!'
        );
      }
      setFormModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0] || 'Failed to create card';
      toast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateSpiritualCard(id, data),
    onSuccess: async (_res, variables) => {
      let defaultFailed = false;
      if (formData.isDefault && variables.id) {
        try {
          await setDefaultSpiritualThought(variables.id);
        } catch (err) {
          defaultFailed = true;
          toast.error(err?.response?.data?.message || 'Card updated, but failed to set as Default on server');
        }
      }
      queryClient.invalidateQueries(['spiritualCards']);
      queryClient.invalidateQueries(['activeDefaultSpiritualThought']);
      queryClient.invalidateQueries(['publicTodaySpiritualCard']);
      if (!defaultFailed) {
        toast.success(
          formData.isDefault
            ? 'Card updated & set as the 1 Default thought! All others are Active.'
            : 'Spiritual card updated successfully!'
        );
      }
      setFormModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0] || 'Failed to update card';
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSpiritualCard,
    onSuccess: () => {
      queryClient.invalidateQueries(['spiritualCards']);
      queryClient.invalidateQueries(['activeDefaultSpiritualThought']);
      queryClient.invalidateQueries(['publicTodaySpiritualCard']);
      toast.success('Spiritual card deleted successfully');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete card');
    },
  });

  // Set Default Thought Mutation (Ensures strictly 1 Default, others are Active)
  const setDefaultMutation = useMutation({
    mutationFn: setDefaultSpiritualThought,
    onSuccess: () => {
      queryClient.invalidateQueries(['spiritualCards']);
      queryClient.invalidateQueries(['activeDefaultSpiritualThought']);
      queryClient.invalidateQueries(['publicTodaySpiritualCard']);
      toast.success('Set as the 1 Default thought! All other cards are now Active.');
    },
    onError: (err) => {
      const msg = err?.response?.data?.message || err?.response?.data?.errors?.[0] || 'Failed to set Default thought on server';
      toast.error(msg);
    },
  });

  // Publish or Assign to Date Mutation
  const publishOrAssignMutation = useMutation({
    mutationFn: publishOrAssignDailyThought,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries(['spiritualCards']);
      queryClient.invalidateQueries(['activeDefaultSpiritualThought']);
      queryClient.invalidateQueries(['publicTodaySpiritualCard']);
      toast.success(`Thought successfully scheduled & published for ${variables.publishDate}!`);
      setAssignModalOpen(false);
      setAssignCard(null);
    },
    onError: (err) => {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0] || 'Failed to assign thought to date';
      toast.error(msg);
    },
  });

  const handleSetDefault = (card) => {
    const cardId = card._id || card.id;
    const title = card.thought?.title || card.mantra?.title || card.date || 'this card';
    showConfirm(
      `Set "${title}" as the single Default spiritual thought? Only this card will have Default status, and all other cards will be Active.`,
      () => {
        setDefaultMutation.mutate(cardId);
      }
    );
  };

  const handleOpenAssignModal = (card) => {
    setAssignCard(card);
    setAssignDate(card.date ? card.date.substring(0, 10) : todayStr);
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!assignCard) return;
    const cardId = assignCard._id || assignCard.id;
    if (!assignDate || !/^\d{4}-\d{2}-\d{2}$/.test(assignDate)) {
      toast.error('Please enter a valid date in YYYY-MM-DD format');
      return;
    }
    publishOrAssignMutation.mutate({
      thoughtId: cardId,
      publishDate: assignDate,
    });
  };

  const resetForm = () => {
    setFormData(INITIAL_FORM_STATE);
    setEditingCardId(null);
    setFormErrors({});
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setFormModalOpen(true);
  };

  const handleOpenEditModal = (card) => {
    setEditingCardId(card._id || card.id);
    setFormData({
      date: card.date ? card.date.substring(0, 10) : todayStr,
      language: card.language || 'hi',
      isDefault: isCardDefault(card),
      thought: {
        title: card.thought?.title || '',
        content: card.thought?.content || '',
      },
      mantra: {
        title: card.mantra?.title || '',
        text: card.mantra?.text || '',
        meaning: card.mantra?.meaning || '',
      },
      quote: {
        text: card.quote?.text || '',
        author: card.quote?.author || '',
      },
      festival: {
        isFestival: !!card.festival?.isFestival,
        name: card.festival?.name || '',
        description: card.festival?.description || '',
      },
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.date || !/^\d{4}-\d{2}-\d{2}$/.test(formData.date)) {
      errors.date = 'Date is required in YYYY-MM-DD format';
    }
    if (!formData.thought?.content?.trim()) {
      errors.thoughtContent = 'Thought content is required';
    }
    if (!formData.mantra?.text?.trim()) {
      errors.mantraText = 'Mantra text/shloka is required';
    }
    if (!formData.quote?.text?.trim()) {
      errors.quoteText = 'Quote text is required';
    }
    if (formData.festival?.isFestival && !formData.festival?.name?.trim()) {
      errors.festivalName = 'Festival name is required when marked as a festival';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix the highlighted validation errors');
      return;
    }

    const payload = {
      date: formData.date,
      language: formData.language,
      status: 'published',
      isDefault: Boolean(formData.isDefault),
      thought: {
        title: formData.thought.title?.trim() || null,
        content: formData.thought.content.trim(),
      },
      mantra: {
        title: formData.mantra.title?.trim() || null,
        text: formData.mantra.text.trim(),
        meaning: formData.mantra.meaning?.trim() || null,
      },
      quote: {
        text: formData.quote.text.trim(),
        author: formData.quote.author?.trim() || null,
      },
      festival: {
        isFestival: Boolean(formData.festival.isFestival),
        name: formData.festival.isFestival ? formData.festival.name?.trim() || null : null,
        description: formData.festival.isFestival ? formData.festival.description?.trim() || null : null,
      },
    };

    if (editingCardId) {
      updateMutation.mutate({ id: editingCardId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (card) => {
    const cardId = card._id || card.id;
    showConfirm(`Are you sure you want to delete the spiritual card for ${card.date}?`, () => {
      deleteMutation.mutate(cardId);
    });
  };

  const handleApplyTemplate = (tpl) => {
    setFormData((prev) => ({
      ...prev,
      thought: { ...tpl.data.thought },
      mantra: { ...tpl.data.mantra },
      quote: { ...tpl.data.quote },
      festival: { ...tpl.data.festival },
    }));
    toast.success(`Loaded "${tpl.label}" template`);
  };

  const handleQuickTodayFilter = () => {
    setStartDate(todayStr);
    setEndDate(todayStr);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setLanguageFilter('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const hasActiveFilters =
    searchQuery !== '' ||
    statusFilter !== 'all' ||
    languageFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  return (
    <div style={{ width: '100%', margin: 0 }}>
      {/* Clean Compact Header */}
      <div
        className="compact-header"
        style={{
          background: '#FFFFFF',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '0.7rem 1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: 'rgba(130, 0, 30, 0.08)',
              color: 'var(--primary-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <MdSelfImprovement size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontWeight: 700, fontSize: '1.08rem', color: 'var(--primary-color)' }}>
                Daily Spiritual Cards
              </h1>
              <span
                style={{
                  backgroundColor: 'rgba(240, 190, 60, 0.25)',
                  color: '#7A5C12',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  padding: '0.12rem 0.45rem',
                  borderRadius: '12px',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Daily Feed
              </span>
            </div>
            <p style={{ margin: '0.1rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.76rem' }}>
              Curate daily sacred mantras, thoughts, festival alerts, and quotes.
            </p>
          </div>
        </div>

        <div className="compact-header-actions">
          <button
            onClick={() => {
              refetch();
              refetchDefaultThought();
              refetchPublicToday();
            }}
            disabled={isFetching}
            style={{
              backgroundColor: '#FFFFFF',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.32rem',
              padding: '0.38rem 0.7rem',
              borderRadius: '7px',
              fontSize: '0.79rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
            title="Refresh list"
          >
            <MdRefresh size={16} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          {/* View mode toggle: List first */}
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

          <button
            onClick={handleOpenCreateModal}
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.42rem 0.85rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: '7px',
            }}
          >
            <MdAdd size={17} />
            <span>Create Card</span>
          </button>
        </div>
      </div>

      {/* Compact Stat Pills + Filter Toolbar (Pooja Library style) */}
      <div className="compact-controls-bar">
        <div className="compact-stat-pills">
          <button
            type="button"
            className={`compact-stat-pill clickable ${statusFilter === 'all' && !startDate ? 'active-primary' : ''}`}
            onClick={() => {
              setStatusFilter('all');
              setStartDate('');
              setEndDate('');
              setPage(1);
            }}
          >
            <span className="compact-stat-pill-label">Total</span>
            <strong className="compact-stat-pill-val">{stats.total}</strong>
          </button>

          <button
            type="button"
            className={`compact-stat-pill clickable ${statusFilter === 'published' ? 'active-success' : ''}`}
            onClick={() => {
              setStatusFilter((prev) => (prev === 'published' ? 'all' : 'published'));
              setPage(1);
            }}
            title="Active Cards"
          >
            <MdCheckCircle size={14} color="#059669" />
            <span className="compact-stat-pill-label">Active</span>
            <strong className="compact-stat-pill-val" style={{ color: '#047857' }}>{stats.active}</strong>
          </button>

          <button
            type="button"
            className={`compact-stat-pill clickable ${stats.hasTodayCard ? 'active-success' : 'active-warning'}`}
            onClick={() => {
              if (stats.hasTodayCard) {
                handleQuickTodayFilter();
              } else {
                resetForm();
                setFormData((prev) => ({ ...prev, date: todayStr, isDefault: false }));
                setFormModalOpen(true);
              }
            }}
            title={stats.hasTodayCard ? "Filter to today's card" : "Create today's card"}
          >
            <MdCalendarToday size={13} color={stats.hasTodayCard ? '#059669' : '#D97706'} />
            <span className="compact-stat-pill-label">Today</span>
            <strong
              className="compact-stat-pill-val"
              style={{ color: stats.hasTodayCard ? '#047857' : '#B45309', fontSize: '0.76rem' }}
            >
              {stats.hasTodayCard ? 'Live' : '+ Add'}
            </strong>
          </button>

          <button
            type="button"
            className={`compact-stat-pill clickable ${activeDefaultThought ? 'active-warning' : ''}`}
            onClick={() => {
              if (activeDefaultThought) {
                setPreviewCard(activeDefaultThought);
                setPreviewModalOpen(true);
              } else {
                toast('1 card is set as Default fallback; all other cards are Active.', { icon: 'ℹ️' });
              }
            }}
            title="1 card is set as Default fallback; all other cards are Active"
          >
            <MdStar size={14} color="#D97706" />
            <span className="compact-stat-pill-label">Default (1)</span>
            <strong
              className="compact-stat-pill-val"
              style={{ color: '#B45309', fontSize: '0.76rem' }}
            >
              {activeDefaultThought ? (activeDefaultThought.thought?.title || '1 Active ★') : '1 Active ★'}
            </strong>
          </button>
        </div>

        <div className="compact-filter-toolbar">
          <div className="compact-search-wrap" style={{ minWidth: '180px', maxWidth: '240px' }}>
            <MdSearch size={16} className="compact-search-icon" />
            <input
              type="text"
              placeholder="Search mantra, thought, quote..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="compact-search-input"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="compact-search-clear" title="Clear search">
                <MdClose size={14} />
              </button>
            )}
          </div>

          <select
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value);
              setPage(1);
            }}
            className="compact-filter-select"
            aria-label="Language filter"
          >
            <option value="all">All Languages</option>
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="compact-filter-select"
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="compact-filter-select"
            title="End Date"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              style={{
                padding: '0.36rem 0.6rem',
                borderRadius: '7px',
                border: '1px solid #FECACA',
                background: '#FEF2F2',
                color: '#DC2626',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
              }}
            >
              <MdClose size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Public App Live /today Verification Banner */}
      {publicTodayCard && (
        <div
          style={{
            background: publicTodayCard.isFallback ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.09)',
            border: `1px solid ${publicTodayCard.isFallback ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.32)'}`,
            borderRadius: '9px',
            padding: '0.55rem 0.9rem',
            marginBottom: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            fontSize: '0.78rem',
          }}
        >
          <div style={{ color: 'var(--text-primary)' }}>
            <strong style={{ color: publicTodayCard.isFallback ? '#DC2626' : '#059669' }}>
              {publicTodayCard.isFallback ? 'Public App (/today) Using System Fallback:' : 'Public App (/today) Live Card:'}
            </strong>{' '}
            <span>
              {publicTodayCard.thought?.title || 'Untitled'} — {publicTodayCard.mantra?.text || ''}
            </span>
            {publicTodayCard.isFallback && (
              <span style={{ color: 'var(--text-secondary)', marginLeft: '0.35rem' }}>
                (No Default or Today card is set on backend — click <strong>Set Default</strong> or <strong>Assign to Date</strong> on a card below.)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Active Default Fallback Thought Card */}
      {activeDefaultThought ? (
        <div
          style={{
            background: 'linear-gradient(90deg, #FFFBEB 0%, #FEF3C7 100%)',
            border: '1px solid #FDE68A',
            borderRadius: '9px',
            padding: '0.65rem 0.95rem',
            marginBottom: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.65rem',
            boxShadow: '0 2px 6px rgba(245, 158, 11, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: '260px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#F59E0B',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 2px 5px rgba(245, 158, 11, 0.35)',
              }}
            >
              <MdStar size={18} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.85rem', color: '#92400E' }}>
                  Active Default Fallback Thought
                </strong>
                <span
                  style={{
                    background: '#FEF3C7',
                    border: '1px solid #F59E0B',
                    color: '#B45309',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  Always Live as Fallback
                </span>
                <span style={{ fontSize: '0.73rem', color: '#78350F' }}>
                  (Shown to devotees whenever current date has no scheduled thought)
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#451A03', marginTop: '0.15rem', lineHeight: 1.35 }}>
                <b>{activeDefaultThought.thought?.title || 'Thought'}:</b>{' '}
                <span style={{ color: '#78350F' }}>
                  {activeDefaultThought.thought?.content?.substring(0, 110)}
                  {(activeDefaultThought.thought?.content?.length || 0) > 110 ? '...' : ''}
                </span>
                {activeDefaultThought.mantra?.text && (
                  <span style={{ marginLeft: '0.5rem', fontStyle: 'italic', color: '#82001E', fontWeight: 600 }}>
                    🕉️ {activeDefaultThought.mantra.title || 'Mantra'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setPreviewCard(activeDefaultThought);
                setPreviewModalOpen(true);
              }}
              style={{
                background: '#FFFFFF',
                border: '1px solid #FDE68A',
                color: '#92400E',
                fontSize: '0.76rem',
                fontWeight: 600,
                padding: '0.3rem 0.65rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <MdVisibility size={14} />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenAssignModal(activeDefaultThought)}
              style={{
                background: '#FFFFFF',
                border: '1px solid #FDE68A',
                color: '#1D4ED8',
                fontSize: '0.76rem',
                fontWeight: 600,
                padding: '0.3rem 0.65rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <MdEventAvailable size={14} />
              <span>Assign to Date</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenEditModal(activeDefaultThought)}
              style={{
                background: '#FFFFFF',
                border: '1px solid #FDE68A',
                color: 'var(--primary-color)',
                fontSize: '0.76rem',
                fontWeight: 600,
                padding: '0.3rem 0.65rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <MdEdit size={14} />
              <span>Edit</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content: Grid View or Table View */}
      {isLoading ? (
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <div className="spinner" style={{ margin: '0 auto 0.75rem auto' }} />
          <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>Loading Spiritual Cards...</p>
        </div>
      ) : cards.length === 0 ? (
        <div
          className="glass-panel"
          style={{
            padding: '2rem 1.25rem',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            background: '#FFFFFF',
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              backgroundColor: 'rgba(130, 0, 30, 0.05)',
              color: 'var(--primary-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 0.85rem auto',
            }}
          >
            <MdSelfImprovement size={28} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
            No Daily Spiritual Cards Found
          </h3>
          <p style={{ maxWidth: '460px', margin: '0 auto 1rem auto', fontSize: '0.84rem' }}>
            {hasActiveFilters
              ? 'No spiritual cards match your current search and filter criteria. Try adjusting your filters.'
              : 'Start inspiring devotees every day by creating the first Daily Spiritual Card with a sacred mantra, thought, and quote.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="btn"
                style={{
                  backgroundColor: '#F3F4F6',
                  color: 'var(--text-primary)',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  fontWeight: 600,
                }}
              >
                Reset Filters
              </button>
            )}
            <button
              onClick={handleOpenCreateModal}
              className="btn"
              style={{
                backgroundColor: 'var(--primary-color)',
                color: '#FFFFFF',
                padding: '0.45rem 0.95rem',
                borderRadius: '7px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <MdAdd size={17} />
              <span>Create Spiritual Card</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW: Visual Devotee Cards */
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(275px, 100%), 1fr))',
            gap: '0.9rem',
            marginBottom: '1rem',
          }}
        >
          {cards.map((card) => {
            const cardId = card._id || card.id;
            const isToday = card.date === todayStr;

            return (
              <div
                key={cardId}
                className="glass-panel"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: isToday
                    ? '2px solid var(--secondary-color)'
                    : isCardDefault(card)
                    ? '2px solid #F59E0B'
                    : '1px solid var(--border-color)',
                  backgroundColor: '#FFFFFF',
                  boxShadow: isToday
                    ? '0 6px 16px -4px rgba(240, 190, 60, 0.22)'
                    : isCardDefault(card)
                    ? '0 6px 16px -4px rgba(245, 158, 11, 0.2)'
                    : '0 2px 8px -2px rgba(0, 0, 0, 0.04)',
                  position: 'relative',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                }}
              >
                {/* Festival Gold Banner if marked as festival */}
                {card.festival?.isFestival && (
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)',
                      color: '#FFFFFF',
                      padding: '0.32rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      letterSpacing: '0.02em',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MdTempleHindu size={15} />
                      <span>{card.festival.name || 'Festival / Special Occasion'}</span>
                    </div>
                    <span style={{ fontSize: '0.7rem', opacity: 0.9 }}>पर्व विशेष</span>
                  </div>
                )}

                {/* Card Header */}
                <div
                  style={{
                    padding: '0.65rem 0.9rem 0.55rem 0.9rem',
                    borderBottom: '1px dashed var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: isToday ? 'rgba(253, 249, 241, 0.8)' : '#FFFFFF',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <div
                      style={{
                        backgroundColor: isToday ? 'var(--primary-color)' : '#F3F4F6',
                        color: isToday ? '#FFFFFF' : 'var(--text-primary)',
                        padding: '0.25rem 0.55rem',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <MdCalendarToday size={12} />
                      <span>{card.date}</span>
                    </div>
                    {isToday && (
                      <span
                        style={{
                          backgroundColor: 'var(--secondary-color)',
                          color: '#4A2C10',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '0.14rem 0.42rem',
                          borderRadius: '10px',
                        }}
                      >
                        TODAY
                      </span>
                    )}
                    <span
                      style={{
                        backgroundColor: '#EDE9FE',
                        color: '#6D28D9',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '0.14rem 0.42rem',
                        borderRadius: '5px',
                        textTransform: 'uppercase',
                      }}
                    >
                      {card.language || 'hi'}
                    </span>
                  </div>

                  {/* Status Badge: 1 is Default, all others are Active */}
                  {isCardDefault(card) ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                        padding: '0.18rem 0.55rem',
                        borderRadius: '16px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: '#FEF3C7',
                        color: '#92400E',
                        border: '1px solid #FDE68A',
                      }}
                      title="1 Default fallback thought"
                    >
                      <MdStar size={11} color="#D97706" />
                      <span>Default</span>
                    </span>
                  ) : (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                        padding: '0.18rem 0.55rem',
                        borderRadius: '16px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: '#ECFDF5',
                        color: '#065F46',
                        border: '1px solid #A7F3D0',
                      }}
                      title="Active thought"
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: '#059669',
                        }}
                      />
                      <span>Active</span>
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div style={{ padding: '0.8rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: 1 }}>
                  {/* Thought Section */}
                  <div>
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: 'var(--primary-color)',
                        letterSpacing: '0.04em',
                        marginBottom: '0.18rem',
                      }}
                    >
                      {card.thought?.title || 'Daily Spiritual Thought (दैनिक विचार)'}
                    </div>
                    <p
                      style={{
                        fontSize: '0.82rem',
                        lineHeight: '1.42',
                        color: 'var(--text-primary)',
                        margin: 0,
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {card.thought?.content}
                    </p>
                  </div>

                  {/* Mantra Section in ornamental box */}
                  <div
                    style={{
                      backgroundColor: '#FFFDF7',
                      border: '1px solid #F5E6CC',
                      borderRadius: '8px',
                      padding: '0.6rem 0.75rem',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '0.25rem',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: '#82001E',
                          textTransform: 'uppercase',
                        }}
                      >
                        {card.mantra?.title || "Today's Sacred Mantra"}
                      </span>
                      <span style={{ fontSize: '0.88rem', color: '#82001E' }}>🕉️</span>
                    </div>
                    <div
                      style={{
                        fontFamily: 'serif',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: '#4A2C10',
                        lineHeight: '1.4',
                        marginBottom: card.mantra?.meaning ? '0.3rem' : 0,
                      }}
                    >
                      {card.mantra?.text}
                    </div>
                    {card.mantra?.meaning && (
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)',
                          fontStyle: 'italic',
                          borderTop: '1px dashed #F5E6CC',
                          paddingTop: '0.28rem',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {card.mantra.meaning}
                      </div>
                    )}
                  </div>

                  {/* Quote Section */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.4rem',
                      backgroundColor: '#F9FAFB',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '8px',
                    }}
                  >
                    <MdFormatQuote size={17} style={{ color: 'var(--primary-color)', flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <p
                        style={{
                          fontSize: '0.78rem',
                          fontStyle: 'italic',
                          color: 'var(--text-primary)',
                          margin: 0,
                          lineHeight: '1.38',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        "{card.quote?.text}"
                      </p>
                      {card.quote?.author && (
                        <div
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            color: 'var(--text-secondary)',
                            textAlign: 'right',
                            marginTop: '0.15rem',
                          }}
                        >
                          — {card.quote.author}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div
                  style={{
                    padding: '0.55rem 0.85rem',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: '#FAFAFA',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <button
                    onClick={() => {
                      setPreviewCard(card);
                      setPreviewModalOpen(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      padding: '0.25rem 0.45rem',
                      borderRadius: '6px',
                    }}
                    title="Devotee Preview"
                  >
                    <MdVisibility size={15} />
                    <span>Preview</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {/* Assign to Date Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenAssignModal(card)}
                      style={{
                        padding: '0.26rem 0.5rem',
                        borderRadius: '6px',
                        border: '1px solid #DBEAFE',
                        backgroundColor: '#EFF6FF',
                        color: '#1D4ED8',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.22rem',
                      }}
                      title="Assign or publish this thought to a specific date"
                    >
                      <MdEventAvailable size={13} />
                      <span>Assign</span>
                    </button>

                    {/* Set Default / Default Indicator */}
                    {isCardDefault(card) ? (
                      <span
                        style={{
                          padding: '0.26rem 0.5rem',
                          borderRadius: '6px',
                          border: '1px solid #FDE68A',
                          backgroundColor: '#FEF3C7',
                          color: '#B45309',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                        }}
                        title="Active default fallback thought"
                      >
                        <MdStar size={13} color="#D97706" />
                        <span>Default</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(card)}
                        disabled={setDefaultMutation.isPending}
                        style={{
                          padding: '0.26rem 0.5rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--text-secondary)',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: setDefaultMutation.isPending ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                        }}
                        title="Set as the 1 Default thought (all others become Active)"
                      >
                        <MdStarBorder size={13} />
                        <span>Set Default</span>
                      </button>
                    )}

                    {/* Edit Button */}
                    <button
                      onClick={() => handleOpenEditModal(card)}
                      style={{
                        padding: '0.26rem 0.52rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: '#FFFFFF',
                        color: 'var(--primary-color)',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                      }}
                      title="Edit Card"
                    >
                      <MdEdit size={13} />
                      <span>Edit</span>
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDelete(card)}
                      style={{
                        padding: '0.28rem 0.42rem',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        color: 'var(--error-color)',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      title="Delete Card"
                    >
                      <MdDeleteOutline size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW: Clean List View matching Pooja Library */
        <div className="clean-table-wrap" style={{ marginBottom: '0.85rem' }}>
          <div className="clean-table-header">
            <span className="clean-table-count">
              Showing <strong>{cards.length}</strong> of <strong>{totalCount}</strong> spiritual cards • Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
          </div>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Status</th>
                <th>Default</th>
                <th>Lang</th>
                <th>Festival</th>
                <th>Thought</th>
                <th>Mantra</th>
                <th>Quote</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((card) => {
                const cardId = card._id || card.id;
                const isToday = card.date === todayStr;

                return (
                  <tr key={cardId}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{card.date}</div>
                      {isToday && (
                        <span
                          style={{
                            backgroundColor: 'var(--secondary-color)',
                            color: '#4A2C10',
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            padding: '0.08rem 0.38rem',
                            borderRadius: '8px',
                          }}
                        >
                          TODAY
                        </span>
                      )}
                    </td>

                    <td>
                      {isCardDefault(card) ? (
                        <span
                          className="clean-flag-pill is-fav"
                          style={{
                            background: '#FEF3C7',
                            color: '#92400E',
                            borderColor: '#FDE68A',
                            cursor: 'default',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontWeight: 700,
                          }}
                          title="1 Default fallback thought (devotees fallback)"
                        >
                          <MdStar size={12} color="#D97706" />
                          <span>Default</span>
                        </span>
                      ) : (
                        <span
                          className="clean-flag-pill is-active"
                          style={{
                            background: '#ECFDF5',
                            color: '#065F46',
                            borderColor: '#A7F3D0',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                          title="Active card"
                        >
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              backgroundColor: '#059669',
                            }}
                          />
                          <span>Active</span>
                        </span>
                      )}
                    </td>

                    <td>
                      {isCardDefault(card) ? (
                        <span
                          className="clean-flag-pill is-fav"
                          style={{
                            background: '#FEF3C7',
                            color: '#92400E',
                            borderColor: '#FDE68A',
                            cursor: 'default',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                          }}
                          title="Active 1 Default Thought"
                        >
                          <MdStar size={12} color="#D97706" />
                          <span>Current Default</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(card)}
                          disabled={setDefaultMutation.isPending}
                          className="clean-flag-pill"
                          style={{
                            cursor: setDefaultMutation.isPending ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                          }}
                          title="Set as the 1 Default thought (all other cards will be Active)"
                        >
                          <MdStarBorder size={12} />
                          <span>Set Default</span>
                        </button>
                      )}
                    </td>

                    <td>
                      <span
                        style={{
                          backgroundColor: '#EDE9FE',
                          color: '#6D28D9',
                          fontSize: '0.69rem',
                          fontWeight: 700,
                          padding: '0.14rem 0.42rem',
                          borderRadius: '5px',
                          textTransform: 'uppercase',
                        }}
                      >
                        {card.language || 'hi'}
                      </span>
                    </td>

                    <td>
                      {card.festival?.isFestival ? (
                        <span
                          style={{
                            backgroundColor: '#FEF3C7',
                            color: '#B45309',
                            padding: '0.14rem 0.45rem',
                            borderRadius: '5px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <MdTempleHindu size={13} />
                          <span>{card.festival.name || 'Festival'}</span>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>—</span>
                      )}
                    </td>

                    <td style={{ maxWidth: '220px' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.78rem', color: 'var(--primary-color)' }}>
                        {card.thought?.title || 'Daily Thought'}
                      </div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {card.thought?.content}
                      </div>
                    </td>

                    <td style={{ maxWidth: '220px' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.78rem', color: '#4A2C10' }}>
                        {card.mantra?.title || 'Mantra'}
                      </div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {card.mantra?.text}
                      </div>
                    </td>

                    <td style={{ maxWidth: '180px' }}>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          fontStyle: 'italic',
                        }}
                      >
                        "{card.quote?.text}"
                      </div>
                      {card.quote?.author && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                          — {card.quote.author}
                        </div>
                      )}
                    </td>

                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(card)}
                          className="btn-icon-sm"
                          style={{ color: '#1D4ED8' }}
                          title="Publish or Assign to Date"
                        >
                          <MdEventAvailable size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewCard(card);
                            setPreviewModalOpen(true);
                          }}
                          className="btn-icon-sm"
                          title="Preview"
                        >
                          <MdVisibility size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(card)}
                          className="btn-icon-sm edit"
                          title="Edit"
                        >
                          <MdEdit size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(card)}
                          className="btn-icon-sm delete"
                          title="Delete"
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

      {/* Pagination Bar */}
      {cards.length > 0 && (
        <div
          className="glass-panel"
          style={{
            padding: '0.6rem 1rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
            <span>
              Showing {cards.length} cards (Page {page} of {totalPages}) &bull; Total {totalCount}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span>Per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                style={{
                  padding: '0.22rem 0.45rem',
                  borderRadius: '5px',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.78rem',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.35rem 0.7rem',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                backgroundColor: page <= 1 ? '#F9FAFB' : '#FFFFFF',
                color: page <= 1 ? '#9CA3AF' : 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '0.78rem',
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
              }}
            >
              <MdArrowBack size={14} />
              <span>Previous</span>
            </button>

            <span style={{ padding: '0 0.4rem', fontSize: '0.78rem', fontWeight: 600, color: 'var(--primary-color)' }}>
              {page} / {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.35rem 0.7rem',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                backgroundColor: page >= totalPages ? '#F9FAFB' : '#FFFFFF',
                color: page >= totalPages ? '#9CA3AF' : 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '0.78rem',
                cursor: page >= totalPages ? 'not-allowed' : 'pointer',
              }}
            >
              <span>Next</span>
              <MdArrowForward size={14} />
            </button>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingCardId ? 'Edit Daily Spiritual Card' : 'Create Daily Spiritual Card'}
        maxWidth="880px"
      >
        <div style={{ maxWidth: '980px', width: '100%' }}>
          {/* Quick template loader for fast drafting */}
          {!editingCardId && (
            <div
              style={{
                backgroundColor: '#FFFBEB',
                border: '1px dashed #F59E0B',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#92400E', fontSize: '0.85rem' }}>
                <MdAutoAwesome size={18} />
                <span style={{ fontWeight: 600 }}>Quick Starter Templates:</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {SAMPLE_TEMPLATES.map((tpl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    style={{
                      background: '#FFFFFF',
                      border: '1px solid #F59E0B',
                      color: '#92400E',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Top Row: Date, Language, Status */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.7rem',
                backgroundColor: '#F9FAFB',
                padding: '0.75rem',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
              }}
            >
              <div>
                <label className="input-label" style={{ fontWeight: 600, marginBottom: '0.35rem', display: 'block' }}>
                  Card Date (YYYY-MM-DD) <span style={{ color: 'var(--error-color)' }}>*</span>
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.8rem',
                    borderRadius: '8px',
                    border: formErrors.date ? '1px solid var(--error-color)' : '1px solid var(--border-color)',
                    backgroundColor: '#FFFFFF',
                    fontSize: '0.9rem',
                  }}
                  required
                />
                {formErrors.date && (
                  <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.2rem', display: 'block' }}>
                    {formErrors.date}
                  </span>
                )}
              </div>

              <div>
                <label className="input-label" style={{ fontWeight: 600, marginBottom: '0.35rem', display: 'block' }}>
                  Language <span style={{ color: 'var(--error-color)' }}>*</span>
                </label>
                <select
                  value={formData.language}
                  onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.8rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: '#FFFFFF',
                    fontSize: '0.9rem',
                  }}
                  required
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="input-label" style={{ fontWeight: 600, marginBottom: '0.35rem', display: 'block' }}>
                  Default Fallback Option
                </label>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: formData.isDefault ? '#FFFBEB' : '#F9FAFB',
                    border: formData.isDefault ? '1.5px solid #F59E0B' : '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.5rem 0.75rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    minHeight: '42px',
                  }}
                  onClick={() => setFormData({ ...formData, isDefault: !formData.isDefault })}
                >
                  <input
                    type="checkbox"
                    id="isDefaultCheckbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                    style={{
                      width: '18px',
                      height: '18px',
                      accentColor: '#D97706',
                      cursor: 'pointer',
                      marginRight: '0.65rem',
                      flexShrink: 0,
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div>
                    <label
                      htmlFor="isDefaultCheckbox"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        color: formData.isDefault ? '#B45309' : 'var(--text-primary)',
                        cursor: 'pointer',
                        marginBottom: '0.05rem',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MdStar size={15} color={formData.isDefault ? '#D97706' : '#9CA3AF'} />
                      <span>Set as 1 Default Thought</span>
                    </label>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      {formData.isDefault
                        ? 'This card will be the 1 Default thought. All others will be Active.'
                        : 'Default is unchecked (card will be Active). Check to set as Default.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Festival / Special Occasion Section */}
            <div
              style={{
                backgroundColor: formData.festival.isFestival ? '#FFFBEB' : '#FFFFFF',
                border: formData.festival.isFestival ? '1px solid #F59E0B' : '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '1rem 1.25rem',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: formData.festival.isFestival ? '0.75rem' : 0 }}>
                <input
                  type="checkbox"
                  id="isFestivalCheckbox"
                  checked={formData.festival.isFestival}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      festival: { ...formData.festival, isFestival: e.target.checked },
                    })
                  }
                  style={{ width: '18px', height: '18px', accentColor: 'var(--primary-color)', cursor: 'pointer' }}
                />
                <label
                  htmlFor="isFestivalCheckbox"
                  style={{ fontWeight: 700, color: '#4A2C10', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <MdTempleHindu size={18} style={{ color: '#D97706' }} />
                  <span>Mark as a Festival / Special Tithi Occasion</span>
                </label>
              </div>

              {formData.festival.isFestival && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginTop: '0.75rem' }}>
                  <div>
                    <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                      Festival / Tithi Name <span style={{ color: 'var(--error-color)' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Vijaya Dashami / Maha Shivaratri / Ekadashi"
                      value={formData.festival.name}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          festival: { ...formData.festival, name: e.target.value },
                        })
                      }
                      style={{
                        width: '100%',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '8px',
                        border: formErrors.festivalName ? '1px solid var(--error-color)' : '1px solid var(--border-color)',
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                    {formErrors.festivalName && (
                      <span style={{ color: 'var(--error-color)', fontSize: '0.75rem' }}>
                        {formErrors.festivalName}
                      </span>
                    )}
                  </div>
                  <div>
                    <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                      Festival Significance / Short Description
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Celebration of triumph of dharma and light over darkness"
                      value={formData.festival.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          festival: { ...formData.festival, description: e.target.value },
                        })
                      }
                      style={{
                        width: '100%',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Thought of the Day */}
            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '0.85rem',
                backgroundColor: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <span style={{ color: 'var(--primary-color)' }}>💡</span>
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--primary-color)' }}>
                  Daily Spiritual Thought (दैनिक विचार)
                </h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Thought Title (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Purity in Thought / सत्य और धर्म का मार्ग"
                    value={formData.thought.title}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        thought: { ...formData.thought, title: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                    }}
                  />
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Thought Content <span style={{ color: 'var(--error-color)' }}>*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Write an inspirational reflection to uplift the devotee's day..."
                    value={formData.thought.content}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        thought: { ...formData.thought, content: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: formErrors.thoughtContent ? '1px solid var(--error-color)' : '1px solid var(--border-color)',
                      resize: 'vertical',
                      fontSize: '0.9rem',
                    }}
                    required
                  />
                  {formErrors.thoughtContent && (
                    <span style={{ color: 'var(--error-color)', fontSize: '0.75rem' }}>
                      {formErrors.thoughtContent}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Mantra of the Day */}
            <div
              style={{
                border: '1px solid #F5E6CC',
                borderRadius: '10px',
                padding: '0.85rem',
                backgroundColor: '#FFFDF9',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <span style={{ color: 'var(--primary-color)' }}>🕉️</span>
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--primary-color)' }}>
                  Sacred Mantra (दैनिक मन्त्र)
                </h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                  <div>
                    <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                      Mantra Title / Deity
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Gayatri Mantra / ॐ नमः शिवाय"
                      value={formData.mantra.title}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          mantra: { ...formData.mantra, title: e.target.value },
                        })
                      }
                      style={{
                        width: '100%',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Mantra Text / Shloka <span style={{ color: 'var(--error-color)' }}>*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter Sanskrit / Hindi mantra text (e.g. ॐ भूर्भुवः स्वः...)"
                    value={formData.mantra.text}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        mantra: { ...formData.mantra, text: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: formErrors.mantraText ? '1px solid var(--error-color)' : '1px solid var(--border-color)',
                      resize: 'vertical',
                      fontFamily: 'serif',
                      fontSize: '0.95rem',
                      backgroundColor: '#FFFFFF',
                    }}
                    required
                  />
                  {formErrors.mantraText && (
                    <span style={{ color: 'var(--error-color)', fontSize: '0.75rem' }}>
                      {formErrors.mantraText}
                    </span>
                  )}
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Mantra Meaning & Spiritual Significance
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Explain the meaning and essence for devotees..."
                    value={formData.mantra.meaning}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        mantra: { ...formData.mantra, meaning: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      resize: 'vertical',
                      backgroundColor: '#FFFFFF',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Sacred Quote */}
            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '0.85rem',
                backgroundColor: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <MdFormatQuote size={18} style={{ color: 'var(--primary-color)' }} />
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--primary-color)' }}>
                  Sacred Quote / Subhashita (सुभाषित / अनमोल वचन)
                </h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.7rem' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Quote Text <span style={{ color: 'var(--error-color)' }}>*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter sacred quote or spiritual proverb..."
                    value={formData.quote.text}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        quote: { ...formData.quote, text: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: formErrors.quoteText ? '1px solid var(--error-color)' : '1px solid var(--border-color)',
                      resize: 'vertical',
                      fontStyle: 'italic',
                    }}
                    required
                  />
                  {formErrors.quoteText && (
                    <span style={{ color: 'var(--error-color)', fontSize: '0.75rem' }}>
                      {formErrors.quoteText}
                    </span>
                  )}
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    Author / Source Scripture
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bhagavad Gita 2.47 / Swami Vivekananda / Upanishads"
                    value={formData.quote.author}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        quote: { ...formData.quote, author: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '0.65rem',
                borderTop: '1px solid var(--border-color)',
                paddingTop: '0.8rem',
                marginTop: '0.25rem',
              }}
            >
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="btn"
                style={{
                  backgroundColor: '#F3F4F6',
                  color: 'var(--text-primary)',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={createMutation.isLoading || updateMutation.isLoading}
                className="btn"
                style={{
                  backgroundColor: 'var(--primary-color)',
                  color: '#FFFFFF',
                  padding: '0.45rem 1.1rem',
                  borderRadius: '7px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 2px 8px rgba(130, 0, 30, 0.22)',
                }}
              >
                <MdSave size={18} />
                <span>
                  {createMutation.isLoading || updateMutation.isLoading
                    ? 'Saving Card...'
                    : editingCardId
                    ? 'Update Card'
                    : 'Save & Create Card'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* DEVOTEE MOBILE PREVIEW MODAL */}
      <Modal
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title="Devotee Mobile App Preview"
      >
        {previewCard && (
          <div style={{ maxWidth: '370px', margin: '0 auto', textAlign: 'left' }}>
            <div
              style={{
                backgroundColor: '#FFFDF9',
                border: '1.5px solid #E6D5B8',
                borderRadius: '18px',
                padding: '1.15rem 1rem',
                boxShadow: '0 14px 28px -8px rgba(74, 44, 16, 0.14)',
                position: 'relative',
              }}
            >
              {/* Header with Temple Motif */}
              <div style={{ textAlign: 'center', marginBottom: '0.85rem' }}>
                <div style={{ fontSize: '1.35rem', color: 'var(--primary-color)', marginBottom: '0.15rem' }}>🕉️</div>
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: 'var(--primary-color)',
                    letterSpacing: '0.07em',
                  }}
                >
                  Vipra Saarthi &bull; दैनिक आध्यात्मिक विचार
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {previewCard.date}
                </div>
              </div>

              {/* Festival Banner if any */}
              {previewCard.festival?.isFestival && (
                <div
                  style={{
                    backgroundColor: '#FEF3C7',
                    border: '1px solid #F59E0B',
                    borderRadius: '8px',
                    padding: '0.45rem 0.65rem',
                    marginBottom: '0.85rem',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', color: '#B45309', fontWeight: 700, fontSize: '0.82rem' }}>
                    <MdTempleHindu size={15} />
                    <span>{previewCard.festival.name}</span>
                  </div>
                  {previewCard.festival.description && (
                    <div style={{ fontSize: '0.72rem', color: '#92400E', marginTop: '0.15rem' }}>
                      {previewCard.festival.description}
                    </div>
                  )}
                </div>
              )}

              {/* Thought */}
              <div style={{ marginBottom: '0.85rem' }}>
                {previewCard.thought?.title && (
                  <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: 'var(--primary-color)', marginBottom: '0.25rem' }}>
                    {previewCard.thought.title}
                  </h4>
                )}
                <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: '1.48', color: 'var(--text-primary)' }}>
                  {previewCard.thought?.content}
                </p>
              </div>

              {/* Mantra in special sacred card frame */}
              <div
                style={{
                  backgroundColor: '#FFF8EE',
                  border: '1px solid #F0BE3C',
                  borderRadius: '12px',
                  padding: '0.8rem',
                  marginBottom: '0.85rem',
                  textAlign: 'center',
                  boxShadow: 'inset 0 1px 2px rgba(240, 190, 60, 0.2)',
                }}
              >
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#82001E',
                    letterSpacing: '0.05em',
                    marginBottom: '0.35rem',
                  }}
                >
                  {previewCard.mantra?.title || 'आज का दिव्य मन्त्र'}
                </div>
                <div
                  style={{
                    fontFamily: 'serif',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    color: '#82001E',
                    lineHeight: '1.45',
                    marginBottom: previewCard.mantra?.meaning ? '0.45rem' : 0,
                  }}
                >
                  {previewCard.mantra?.text}
                </div>
                {previewCard.mantra?.meaning && (
                  <div
                    style={{
                      fontSize: '0.76rem',
                      color: '#4A2C10',
                      borderTop: '1px dashed #E5D5BA',
                      paddingTop: '0.4rem',
                      lineHeight: '1.4',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>अर्थ: </span>
                    {previewCard.mantra.meaning}
                  </div>
                )}
              </div>

              {/* Quote */}
              <div
                style={{
                  backgroundColor: '#F9FAFB',
                  borderRadius: '10px',
                  padding: '0.7rem 0.85rem',
                  borderLeft: '3px solid var(--secondary-color)',
                }}
              >
                <p style={{ margin: 0, fontStyle: 'italic', fontSize: '0.82rem', lineHeight: '1.45', color: 'var(--text-primary)' }}>
                  "{previewCard.quote?.text}"
                </p>
                {previewCard.quote?.author && (
                  <div style={{ textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    — {previewCard.quote.author}
                  </div>
                )}
              </div>

              {/* Devotee Action bar mock */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '0.75rem',
                  marginTop: '0.95rem',
                  paddingTop: '0.7rem',
                  borderTop: '1px solid #E6D5B8',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    const text = `${previewCard.thought?.content}\n\n🕉️ ${previewCard.mantra?.text}\n\n"${previewCard.quote?.text}" — ${previewCard.quote?.author || ''}\n\n- Via Vipra Saarthi`;
                    navigator.clipboard.writeText(text);
                    toast.success('Card text copied to clipboard!');
                  }}
                  style={{
                    background: 'none',
                    border: '1px solid var(--border-color)',
                    padding: '0.38rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <MdContentCopy size={14} />
                  <span>Copy Devotee Text</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* PUBLISH OR ASSIGN DAILY THOUGHT TO DATE MODAL */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => {
          if (!publishOrAssignMutation.isPending) {
            setAssignModalOpen(false);
            setAssignCard(null);
          }
        }}
        title="Publish or Assign Daily Thought to Date"
        maxWidth="500px"
      >
        {assignCard && (
          <form onSubmit={handleAssignSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div
              style={{
                backgroundColor: '#FFFDF7',
                border: '1px solid #F5E6CC',
                borderRadius: '8px',
                padding: '0.75rem 0.9rem',
              }}
            >
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--primary-color)',
                  marginBottom: '0.2rem',
                }}
              >
                Selected Spiritual Thought
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                {assignCard.thought?.title || 'Daily Spiritual Thought'}
              </div>
              <div
                style={{
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: '1.4',
                  maxHeight: '60px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {assignCard.thought?.content}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginTop: '0.45rem',
                  fontSize: '0.74rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  Currently on: <strong>{assignCard.date}</strong>
                </span>
                <span>•</span>
                <span>
                  Language: <strong>{(assignCard.language || 'hi').toUpperCase()}</strong>
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="publish-date-input"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '0.35rem',
                }}
              >
                Target Publish Date *
              </label>
              <input
                id="publish-date-input"
                type="date"
                value={assignDate}
                onChange={(e) => setAssignDate(e.target.value)}
                required
                className="form-input"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '7px',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              />
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setAssignDate(todayStr)}
                  className="btn-pill-compact"
                  style={{
                    backgroundColor: assignDate === todayStr ? 'var(--primary-color)' : '#F3F4F6',
                    color: assignDate === todayStr ? '#FFFFFF' : 'var(--text-primary)',
                    fontSize: '0.72rem',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() + 1);
                    setAssignDate(d.toISOString().split('T')[0]);
                  }}
                  className="btn-pill-compact"
                  style={{
                    backgroundColor: '#F3F4F6',
                    color: 'var(--text-primary)',
                    fontSize: '0.72rem',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() + 7);
                    setAssignDate(d.toISOString().split('T')[0]);
                  }}
                  className="btn-pill-compact"
                  style={{
                    backgroundColor: '#F3F4F6',
                    color: 'var(--text-primary)',
                    fontSize: '0.72rem',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  +7 Days
                </button>
              </div>
            </div>

            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                backgroundColor: '#F9FAFB',
                padding: '0.55rem 0.75rem',
                borderRadius: '6px',
                borderLeft: '3px solid var(--primary-color)',
                lineHeight: '1.4',
              }}
            >
              <strong>API:</strong> Calls <code>POST /daily-spiritual-card/admin/publish</code> with <code>thoughtId</code> and <code>publishDate</code>. The thought will immediately become visible to devotees for this selected date.
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.5rem',
                marginTop: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAssignModalOpen(false);
                  setAssignCard(null);
                }}
                disabled={publishOrAssignMutation.isPending}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: '#FFFFFF',
                  color: 'var(--text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: publishOrAssignMutation.isPending ? 'not-allowed' : 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={publishOrAssignMutation.isPending}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: 'var(--primary-color)',
                  color: '#FFFFFF',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: publishOrAssignMutation.isPending ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <MdEventAvailable size={15} />
                <span>{publishOrAssignMutation.isPending ? 'Publishing...' : 'Publish to Date'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default ManageSpiritualCards;
