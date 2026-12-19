import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MdPerson,
  MdLibraryBooks,
  MdCardMembership,
  MdGroup,
  MdConfirmationNumber,
  MdNotificationsActive,
  MdAutoAwesome,
  MdLocalFireDepartment,
  MdCheckCircle,
  MdWarningAmber,
  MdRefresh,
  MdArrowForward,
  MdTrendingUp,
  MdAdminPanelSettings,
  MdSchedule,
  MdVerified,
} from 'react-icons/md';

import { getAllUsers } from '../api/auth';
import { getAllSubscriptions, getAllSubscriptionPlans } from '../api/subscription';
import { getAllPoojas } from '../api/pooja';
import { getAllAartis } from '../api/aarti';
import { getAllHavanContent } from '../api/havanContent';
import { getAllYajmanEntries } from '../api/yajmanEntry';
import { getAllPoojaSamagri } from '../api/poojaSamagri';
import { getAllStotramCategories } from '../api/stotramCategory';
import { getAllMandalams } from '../api/mandalam';
import { getAllSankalps } from '../api/sankalp';
import { getAllPushpanjalis } from '../api/pushpanjali';
import { getAllPrathnas } from '../api/prathna';
import { getAllCommunityPosts } from '../api/communityPost';
import { getAllSupportTickets } from '../api/supportTicket';
import { getAllNotifications } from '../api/notification';
import { getAllSpiritualCards } from '../api/dailySpiritualCard';
import { usePermissions } from '../contexts/PermissionsContext';

const extractArray = (res, keys = []) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  for (const k of keys) {
    if (Array.isArray(res[k])) return res[k];
  }
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.result)) return res.result;
  return [];
};

const extractTotal = (res, arr) => {
  if (typeof res?.total === 'number') return res.total;
  if (typeof res?.count === 'number') return res.count;
  return arr.length;
};

const formatDateShort = (d) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const formatTimeShort = (iso) => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const Dashboard = () => {
  const { isAdmin } = usePermissions();
  const [range, setRange] = useState('7d'); // 'today' | '7d' | '30d' | 'all'

  const {
    data: dashboardData,
    isLoading,
    isFetching,
    dataUpdatedAt,
    refetch,
  } = useQuery({
    queryKey: ['adminDashboardSnapshot'],
    queryFn: async () => {
      const results = await Promise.allSettled([
        getAllUsers(),
        getAllSubscriptions(),
        getAllSubscriptionPlans(),
        getAllPoojas(),
        getAllAartis(),
        getAllHavanContent({ limit: 500 }),
        getAllYajmanEntries(),
        getAllPoojaSamagri(),
        getAllStotramCategories(),
        getAllMandalams({ limit: 500 }),
        getAllSankalps({ limit: 500 }),
        getAllPushpanjalis({ limit: 500 }),
        getAllPrathnas({ limit: 500 }),
        getAllCommunityPosts(),
        getAllSupportTickets(),
        getAllNotifications(),
        getAllSpiritualCards({ page: 1, limit: 100 }),
      ]);

      const val = (idx) => (results[idx].status === 'fulfilled' ? results[idx].value : null);

      const users = extractArray(val(0), ['auths', 'users']);
      const subscriptions = extractArray(val(1), ['subscriptions']);
      const plans = extractArray(val(2), ['plans']);
      const poojas = extractArray(val(3), ['poojas']);
      const aartis = extractArray(val(4), ['aartis']);
      const havans = extractArray(val(5), ['contents', 'havans']);
      const yajmans = extractArray(val(6), ['yajmans', 'entries']);
      const samagri = extractArray(val(7), ['samagri']);
      const stotrams = extractArray(val(8), ['categories']);
      const mandalams = extractArray(val(9), ['mandalams']);
      const sankalps = extractArray(val(10), ['sankalps']);
      const pushpanjalis = extractArray(val(11), ['pushpanjalis']);
      const prathnas = extractArray(val(12), ['prathnas']);
      const community = extractArray(val(13), ['posts']);
      const tickets = extractArray(val(14), ['tickets']);
      const notifications = extractArray(val(15), ['notifications']);
      const spiritualCards = extractArray(val(16), ['cards']);

      return {
        users,
        subscriptions,
        plans,
        poojasCount: extractTotal(val(3), poojas),
        aartisCount: extractTotal(val(4), aartis),
        havansCount: extractTotal(val(5), havans),
        yajmansCount: extractTotal(val(6), yajmans),
        samagriCount: extractTotal(val(7), samagri),
        stotramsCount: extractTotal(val(8), stotrams),
        mandalamsCount: extractTotal(val(9), mandalams),
        sankalpsCount: extractTotal(val(10), sankalps),
        pushpanjalisCount: extractTotal(val(11), pushpanjalis),
        prathnasCount: extractTotal(val(12), prathnas),
        community,
        tickets,
        notifications,
        spiritualCardsCount: extractTotal(val(16), spiritualCards),
      };
    },
    staleTime: 60000,
  });

  const analytics = useMemo(() => {
    const d = dashboardData || {};
    const allUsers = d.users || [];
    const regularUsers = allUsers.filter((u) => (u.role || 'user').toLowerCase() !== 'admin');
    const adminUsers = allUsers.filter((u) => (u.role || '').toLowerCase() === 'admin');

    const totalUsers = regularUsers.length;
    const activeUsers = regularUsers.filter(
      (u) => u.status !== 'deactive' && u.status !== 'inactive'
    ).length;
    const deactiveUsers = totalUsers - activeUsers;
    const activePct = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 1000) / 10 : 0;

    // Range cutoff
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const cutoff =
      range === 'today'
        ? startOfToday
        : range === '7d'
        ? new Date(startOfToday.getTime() - 6 * 86400000)
        : range === '30d'
        ? new Date(startOfToday.getTime() - 29 * 86400000)
        : null;

    const newUsersInRange = regularUsers.filter((u) => {
      if (!cutoff) return true;
      if (!u.createdAt) return false;
      return new Date(u.createdAt) >= cutoff;
    }).length;

    const todayNewUsers = regularUsers.filter(
      (u) => u.createdAt && new Date(u.createdAt) >= startOfToday
    ).length;

    // Subscriptions breakdown
    const subs = d.subscriptions || [];
    const activeSubs = subs.filter((s) => (s.status || '').toLowerCase() === 'active');
    const activeSubCount = activeSubs.length;

    // Group active subscribers by plan name
    const planCountMap = new Map();
    activeSubs.forEach((s) => {
      const pName = s.plan?.name || 'Paid Plan';
      planCountMap.set(pName, (planCountMap.get(pName) || 0) + 1);
    });
    const freeUsersCount = Math.max(0, totalUsers - activeSubCount);
    const palette = ['#82001E', '#D96B84', '#EAB308', '#F59E0B', '#10B981'];
    const mixSegments = [
      { label: 'Free Users', count: freeUsersCount, color: palette[0] },
      ...Array.from(planCountMap.entries()).map(([name, count], idx) => ({
        label: name,
        count,
        color: palette[(idx + 1) % palette.length],
      })),
    ];

    // 7-day user signup trend
    const trendDays = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(startOfToday.getTime() - i * 86400000);
      const nextDay = new Date(day.getTime() + 86400000);
      const count = regularUsers.filter((u) => {
        if (!u.createdAt) return false;
        const t = new Date(u.createdAt);
        return t >= day && t < nextDay;
      }).length;
      trendDays.push({ label: formatDateShort(day), count });
    }

    // Support tickets
    const tickets = d.tickets || [];
    const openTickets = tickets.filter((t) =>
      ['open', 'pending', 'in_progress', 'in-progress'].includes((t.status || 'open').toLowerCase())
    ).length;

    // Notifications
    const notifications = d.notifications || [];
    const sentNotifications = notifications.filter(
      (n) => (n.status || '').toUpperCase() === 'SENT'
    ).length;

    // Recent Activity merged from real records
    const events = [];
    regularUsers.slice(-6).forEach((u) => {
      if (u.createdAt) {
        events.push({
          text: `User joined: ${u.displayName || u.fullName || u.email || 'New User'}`,
          time: u.createdAt,
          color: '#10B981',
        });
      }
    });
    tickets.slice(-5).forEach((t) => {
      if (t.createdAt) {
        events.push({
          text: `Ticket: ${t.subject || t.title || 'Support Request'}`,
          time: t.createdAt,
          color: '#F59E0B',
        });
      }
    });
    (d.community || []).slice(-5).forEach((p) => {
      if (p.createdAt) {
        events.push({
          text: `Community post: ${(p.title || p.content || 'New Post').slice(0, 34)}`,
          time: p.createdAt,
          color: '#3B82F6',
        });
      }
    });
    notifications.slice(-4).forEach((n) => {
      if (n.createdAt) {
        events.push({
          text: `Notification: ${(n.title || 'Campaign').slice(0, 34)}`,
          time: n.createdAt,
          color: '#82001E',
        });
      }
    });
    events.sort((a, b) => new Date(b.time) - new Date(a.time));

    return {
      totalUsers,
      activeUsers,
      deactiveUsers,
      activePct,
      newUsersInRange,
      todayNewUsers,
      activeSubCount,
      totalPlans: (d.plans || []).length,
      mixSegments,
      trendDays,
      openTickets,
      totalTickets: tickets.length,
      sentNotifications,
      totalNotifications: notifications.length,
      adminCount: adminUsers.length,
      communityCount: (d.community || []).length,
      recentActivity: events.slice(0, 5),
      poojasCount: d.poojasCount || 0,
      samagriCount: d.samagriCount || 0,
      havansCount: d.havansCount || 0,
      stotramsCount: d.stotramsCount || 0,
      aartisCount: d.aartisCount || 0,
      mandalamsCount: d.mandalamsCount || 0,
      sankalpsCount: d.sankalpsCount || 0,
      pushpanjalisCount: d.pushpanjalisCount || 0,
      prathnasCount: d.prathnasCount || 0,
      yajmansCount: d.yajmansCount || 0,
      spiritualCardsCount: d.spiritualCardsCount || 0,
    };
  }, [dashboardData, range]);

  // SVG Donut Calculations
  const donutSegments = useMemo(() => {
    const total = analytics.mixSegments.reduce((acc, s) => acc + s.count, 0);
    if (total === 0) {
      return [{ label: 'No Data', count: 1, color: '#E2E8F0', dashArray: '251.2 0', dashOffset: 0 }];
    }
    const r = 40;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return analytics.mixSegments.map((seg) => {
      const len = (seg.count / total) * circ;
      const item = {
        ...seg,
        pct: ((seg.count / total) * 100).toFixed(1),
        dashArray: `${len} ${circ - len}`,
        dashOffset: -offset,
      };
      offset += len;
      return item;
    });
  }, [analytics.mixSegments]);

  // SVG Line Trend Calculations
  const trendChart = useMemo(() => {
    const days = analytics.trendDays;
    const maxVal = Math.max(4, ...days.map((d) => d.count));
    const width = 300;
    const height = 105;
    const padX = 16;
    const padY = 12;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const points = days.map((d, i) => {
      const x = padX + (i / Math.max(1, days.length - 1)) * plotW;
      const y = padY + plotH - (d.count / maxVal) * plotH;
      return { x, y, ...d };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
        : '';

    return { points, linePath, areaPath, width, height, maxVal };
  }, [analytics.trendDays]);

  const lastUpdatedLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Just now';

  const devotionalMiscTotal =
    analytics.mandalamsCount +
    analytics.sankalpsCount +
    analytics.pushpanjalisCount +
    analytics.prathnasCount;

  const totalLibraryItems =
    analytics.poojasCount +
    analytics.havansCount +
    analytics.stotramsCount +
    analytics.aartisCount +
    analytics.spiritualCardsCount;

  return (
    <div className="dash-compact-root animate-fade-in">
      {/* Top Header */}
      <div className="dash-top-bar">
        <div>
          <h1 className="dash-title">Dashboard Overview</h1>
          <p className="dash-subtitle">
            Real-time snapshot of Vipra Sarthi users, subscriptions, and devotional content.
          </p>
        </div>

        <div className="dash-top-controls">
          <div className="dash-range-group">
            {[
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dash-range-btn ${range === item.id ? 'active' : ''}`}
                onClick={() => setRange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="dash-live-pill">
            <span className="dash-live-dot" />
            <span>Live</span>
            <span className="dash-live-time">Updated {lastUpdatedLabel}</span>
          </div>

          <button
            type="button"
            className="dash-refresh-btn"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh dashboard"
          >
            <MdRefresh size={14} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Row 1: 4 Compact KPI Cards */}
      <div className="dash-kpi-grid">
        <Link to="/manage-users" className="dash-kpi-card">
          <div className="dash-kpi-icon">
            <MdPerson size={17} />
          </div>
          <div className="dash-kpi-body">
            <div className="dash-kpi-label">Total Users</div>
            <div className="dash-kpi-row">
              <strong className="dash-kpi-val">{isLoading ? '—' : analytics.totalUsers}</strong>
              <span className="dash-badge green">{analytics.activePct}% active</span>
            </div>
            <div className="dash-kpi-sub">{analytics.deactiveUsers} inactive accounts</div>
          </div>
        </Link>

        <Link to="/manage-users" className="dash-kpi-card">
          <div className="dash-kpi-icon">
            <MdCheckCircle size={17} />
          </div>
          <div className="dash-kpi-body">
            <div className="dash-kpi-label">Active Users</div>
            <div className="dash-kpi-row">
              <strong className="dash-kpi-val">{isLoading ? '—' : analytics.activeUsers}</strong>
              <span className="dash-badge amber">{analytics.activePct}%</span>
            </div>
            <div className="dash-kpi-sub">of total {analytics.totalUsers} users</div>
          </div>
        </Link>

        <Link to="/manage-users" className="dash-kpi-card">
          <div className="dash-kpi-icon">
            <MdTrendingUp size={17} />
          </div>
          <div className="dash-kpi-body">
            <div className="dash-kpi-label">
              {range === 'today' ? "Today's New Users" : range === '7d' ? '7D New Users' : range === '30d' ? '30D New Users' : 'Registered Users'}
            </div>
            <div className="dash-kpi-row">
              <strong className="dash-kpi-val">{isLoading ? '—' : analytics.newUsersInRange}</strong>
              <span className="dash-badge green">+{analytics.todayNewUsers} today</span>
            </div>
            <div className="dash-kpi-sub">from live user signups</div>
          </div>
        </Link>

        <Link to="/manage-subscriptions" className="dash-kpi-card">
          <div className="dash-kpi-icon">
            <MdCardMembership size={17} />
          </div>
          <div className="dash-kpi-body">
            <div className="dash-kpi-label">Active Subscriptions</div>
            <div className="dash-kpi-row">
              <strong className="dash-kpi-val">{isLoading ? '—' : analytics.activeSubCount}</strong>
              <span className="dash-badge blue">{analytics.totalPlans} plans</span>
            </div>
            <div className="dash-kpi-sub">across active subscribers</div>
          </div>
        </Link>
      </div>

      {/* Row 2: Subscription Mix (Donut) + Platform Growth & Engagement Trend */}
      <div className="dash-two-col">
        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Subscription Mix</h2>
              <p className="dash-panel-sub">User distribution by subscription plan</p>
            </div>
            <Link to="/manage-subscriptions" className="dash-link-btn">
              View Details <MdArrowForward size={13} />
            </Link>
          </div>

          <div className="dash-donut-wrap">
            <div className="dash-donut-svg-box">
              <svg viewBox="0 0 100 100" className="dash-donut-svg">
                {donutSegments.map((seg, idx) => (
                  <circle
                    key={idx}
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 50 50)"
                  />
                ))}
              </svg>
              <div className="dash-donut-center">
                <strong>{analytics.totalUsers}</strong>
                <span>Total Users</span>
              </div>
            </div>

            <div className="dash-donut-legend">
              {analytics.mixSegments.map((seg, idx) => {
                const pct =
                  analytics.totalUsers > 0
                    ? ((seg.count / analytics.totalUsers) * 100).toFixed(1)
                    : '0.0';
                return (
                  <div key={idx} className="dash-legend-row">
                    <span className="dash-legend-left">
                      <span className="dash-legend-dot" style={{ background: seg.color }} />
                      <span>{seg.label}</span>
                    </span>
                    <span className="dash-legend-right">
                      <strong>{seg.count}</strong> <span>({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">User &amp; Engagement Trend</h2>
              <p className="dash-panel-sub">Last 7 days user registrations &amp; community metrics</p>
            </div>
            <Link to="/manage-users" className="dash-link-btn">
              View Users <MdArrowForward size={13} />
            </Link>
          </div>

          <div className="dash-trend-split">
            <div className="dash-trend-metrics">
              <div className="dash-mini-metric">
                <span className="dash-mini-label">New Signups (7D)</span>
                <div className="dash-mini-val-row">
                  <strong>{analytics.trendDays.reduce((a, b) => a + b.count, 0)}</strong>
                  <span className="dash-badge green">+{analytics.todayNewUsers} today</span>
                </div>
              </div>
              <div className="dash-mini-metric">
                <span className="dash-mini-label">Yajman Entries</span>
                <div className="dash-mini-val-row">
                  <strong>{analytics.yajmansCount}</strong>
                  <span className="dash-badge blue">Registered</span>
                </div>
              </div>
              <div className="dash-mini-metric">
                <span className="dash-mini-label">Community Posts</span>
                <div className="dash-mini-val-row">
                  <strong>{analytics.communityCount}</strong>
                  <span className="dash-badge amber">Published</span>
                </div>
              </div>
            </div>

            <div className="dash-chart-box">
              <div className="dash-chart-head">
                <span>Signups (Last 7 Days)</span>
                <strong>Peak: {trendChart.maxVal}</strong>
              </div>
              <svg viewBox={`0 0 ${trendChart.width} ${trendChart.height}`} className="dash-line-svg">
                <defs>
                  <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary-color)" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="var(--primary-color)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {trendChart.areaPath && <path d={trendChart.areaPath} fill="url(#dashAreaGrad)" />}
                {trendChart.linePath && (
                  <path d={trendChart.linePath} fill="none" stroke="var(--primary-color)" strokeWidth="2" />
                )}
                {trendChart.points.map((p, idx) => (
                  <g key={idx}>
                    <circle cx={p.x} cy={p.y} r="3" fill="var(--bg-surface)" stroke="var(--primary-color)" strokeWidth="1.8" />
                  </g>
                ))}
              </svg>
              <div className="dash-chart-xlabels">
                {analytics.trendDays.map((d, i) => (
                  <span key={i}>{d.label}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Devotional Library + Engagement Channels */}
      <div className="dash-two-col-even">
        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Spiritual &amp; Devotional Library</h2>
              <p className="dash-panel-sub">Active content modules across the app</p>
            </div>
          </div>
          <div className="dash-subcard-grid-3">
            <Link to="/manage-pooja" className="dash-subcard">
              <div className="dash-subcard-top">
                <span><MdLibraryBooks size={14} /> Pooja &amp; Samagri</span>
                <span className="dash-status-dot green">Active</span>
              </div>
              <div className="dash-subcard-nums">
                <div><strong>{analytics.poojasCount}</strong><span>Poojas</span></div>
                <div><strong>{analytics.samagriCount}</strong><span>Samagri</span></div>
              </div>
            </Link>

            <Link to="/manage-havan" className="dash-subcard">
              <div className="dash-subcard-top">
                <span><MdLocalFireDepartment size={14} /> Hawan, Stotram &amp; Aarti</span>
                <span className="dash-status-dot green">Active</span>
              </div>
              <div className="dash-subcard-nums">
                <div><strong>{analytics.havansCount}</strong><span>Hawan</span></div>
                <div><strong>{analytics.stotramsCount + analytics.aartisCount}</strong><span>Stotram/Aarti</span></div>
              </div>
            </Link>

            <Link to="/manage-mandalam" className="dash-subcard">
              <div className="dash-subcard-top">
                <span><MdAutoAwesome size={14} /> Mandalam &amp; Prayers</span>
                <span className="dash-status-dot green">Active</span>
              </div>
              <div className="dash-subcard-nums">
                <div><strong>{analytics.mandalamsCount}</strong><span>Mandalams</span></div>
                <div><strong>{devotionalMiscTotal - analytics.mandalamsCount}</strong><span>Sankalp/Prathna</span></div>
              </div>
            </Link>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Engagement &amp; Support Channels</h2>
              <p className="dash-panel-sub">Push broadcasts, daily cards &amp; devotee support</p>
            </div>
          </div>
          <div className="dash-subcard-grid-2">
            <Link to="/manage-notifications" className="dash-subcard">
              <div className="dash-subcard-top">
                <span><MdNotificationsActive size={14} /> Notifications &amp; Cards</span>
                <span className="dash-status-dot green">Active</span>
              </div>
              <div className="dash-subcard-nums">
                <div><strong>{analytics.sentNotifications}/{analytics.totalNotifications}</strong><span>Sent</span></div>
                <div><strong>{analytics.spiritualCardsCount}</strong><span>Spirit Cards</span></div>
              </div>
            </Link>

            <Link to="/manage-support-tickets" className="dash-subcard">
              <div className="dash-subcard-top">
                <span><MdConfirmationNumber size={14} /> Support &amp; Yajmans</span>
                <span className="dash-status-dot amber">{analytics.openTickets} Open</span>
              </div>
              <div className="dash-subcard-nums">
                <div><strong>{analytics.totalTickets}</strong><span>Tickets</span></div>
                <div><strong>{analytics.yajmansCount}</strong><span>Yajmans</span></div>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Row 4: Content Summary + Team & Access + Recent Activity */}
      <div className="dash-bottom-grid">
        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Content Inventory</h2>
              <p className="dash-panel-sub">{totalLibraryItems} published items across libraries</p>
            </div>
            <Link to="/manage-pooja" className="dash-link-btn">
              View All <MdArrowForward size={13} />
            </Link>
          </div>

          <div className="dash-workflow-grid">
            <div className="dash-workflow-tiles">
              <Link to="/manage-pooja" className="dash-wf-tile rose">
                <span>Pooja</span>
                <strong>{analytics.poojasCount}</strong>
              </Link>
              <Link to="/manage-havan" className="dash-wf-tile amber">
                <span>Hawan</span>
                <strong>{analytics.havansCount}</strong>
              </Link>
              <Link to="/manage-aarti" className="dash-wf-tile green">
                <span>Aarti</span>
                <strong>{analytics.aartisCount}</strong>
              </Link>
              <Link to="/manage-spiritual-cards" className="dash-wf-tile slate">
                <span>Cards</span>
                <strong>{analytics.spiritualCardsCount}</strong>
              </Link>
            </div>

            <div className="dash-attention-box">
              <div className="dash-attention-title">
                <MdWarningAmber size={14} color="#D97706" /> Needs Attention
              </div>
              <Link to="/manage-support-tickets" className="dash-attention-row">
                <span><MdConfirmationNumber size={13} /> {analytics.openTickets} Open Support Tickets</span>
                <MdArrowForward size={13} />
              </Link>
              <Link to="/manage-users" className="dash-attention-row">
                <span><MdGroup size={13} /> {analytics.deactiveUsers} Deactive Users</span>
                <MdArrowForward size={13} />
              </Link>
            </div>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Team &amp; Access</h2>
              <p className="dash-panel-sub">Admin &amp; role governance</p>
            </div>
          </div>
          <div className="dash-list-rows">
            <Link to="/viprasaarthi-team" className="dash-info-row">
              <span><MdVerified size={14} color="#D97706" /> Viprasaarthi Team</span>
              <span className="dash-pill-count">{analytics.adminCount} Admins</span>
            </Link>
            <Link to="/manage-notifications" className="dash-info-row">
              <span><MdNotificationsActive size={14} color="var(--primary-color)" /> Push Campaigns</span>
              <span className="dash-pill-count">{analytics.totalNotifications} Total</span>
            </Link>
            <Link to={isAdmin ? '/roles-permissions' : '/update-profile'} className="dash-info-row">
              <span><MdAdminPanelSettings size={14} color="#059669" /> {isAdmin ? 'Roles & Permissions' : 'Account Profile'}</span>
              <span className="dash-status-dot green">Active</span>
            </Link>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2 className="dash-panel-title">Recent Activity</h2>
              <p className="dash-panel-sub">Latest platform events</p>
            </div>
            <Link to="/manage-users" className="dash-link-btn">
              View All <MdArrowForward size={13} />
            </Link>
          </div>
          <div className="dash-activity-list">
            {analytics.recentActivity.length === 0 ? (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '0.75rem 0' }}>
                No recent timestamped activity found.
              </div>
            ) : (
              analytics.recentActivity.map((ev, idx) => (
                <div key={idx} className="dash-activity-row">
                  <span className="dash-activity-left">
                    <span className="dash-activity-dot" style={{ background: ev.color }} />
                    <span className="dash-activity-text">{ev.text}</span>
                  </span>
                  <span className="dash-activity-time">
                    <MdSchedule size={11} /> {formatTimeShort(ev.time)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <style>{`
        .dash-compact-root {
          max-width: 1440px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 0.72rem;
          font-size: 12.5px;
        }
        .dash-top-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.6rem;
        }
        .dash-title {
          font-size: 1.08rem;
          font-weight: 700;
          margin: 0;
          color: var(--text-primary);
        }
        .dash-subtitle {
          font-size: 0.74rem;
          color: var(--text-secondary);
          margin: 0.1rem 0 0 0;
        }
        .dash-top-controls {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .dash-range-group {
          display: inline-flex;
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          border-radius: 7px;
          padding: 2px;
          gap: 2px;
        }
        .dash-range-btn {
          border: none;
          background: transparent;
          color: var(--text-secondary);
          font-size: 0.72rem;
          font-weight: 600;
          padding: 0.25rem 0.55rem;
          border-radius: 5px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .dash-range-btn.active {
          background: var(--primary-color);
          color: #FFFFFF;
        }
        .dash-live-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
          padding: 0.26rem 0.55rem;
          border-radius: 7px;
          background: rgba(16, 185, 129, 0.1);
          border: 1px solid rgba(16, 185, 129, 0.25);
          font-size: 0.71rem;
          font-weight: 600;
          color: #059669;
        }
        .dash-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #10B981;
        }
        .dash-live-time {
          color: var(--text-secondary);
          font-weight: 500;
        }
        .dash-refresh-btn {
          width: 28px;
          height: 28px;
          border-radius: 7px;
          border: 1px solid var(--border-color);
          background: var(--bg-surface);
          color: var(--text-primary);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        /* KPI Grid */
        .dash-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.7rem;
        }
        .dash-kpi-card {
          text-decoration: none;
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          border-radius: 10px;
          padding: 0.72rem 0.85rem;
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        }
        .dash-kpi-card:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 14px rgba(0, 0, 0, 0.07);
        }
        .dash-kpi-icon {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: rgba(var(--primary-rgb), 0.1);
          color: var(--primary-color);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dash-kpi-body {
          flex: 1;
          min-width: 0;
        }
        .dash-kpi-label {
          font-size: 0.73rem;
          font-weight: 600;
          color: var(--text-secondary);
        }
        .dash-kpi-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.35rem;
          margin: 0.12rem 0;
        }
        .dash-kpi-val {
          font-size: 1.28rem;
          font-weight: 700;
          color: var(--text-primary);
          line-height: 1.15;
        }
        .dash-kpi-sub {
          font-size: 0.68rem;
          color: var(--text-secondary);
        }
        .dash-badge {
          font-size: 0.67rem;
          font-weight: 700;
          padding: 0.12rem 0.42rem;
          border-radius: 999px;
          white-space: nowrap;
        }
        .dash-badge.green { background: rgba(16, 185, 129, 0.12); color: #059669; }
        .dash-badge.amber { background: rgba(245, 158, 11, 0.14); color: #B45309; }
        .dash-badge.blue { background: rgba(59, 130, 246, 0.12); color: #2563EB; }

        /* Panels */
        .dash-two-col {
          display: grid;
          grid-template-columns: 0.9fr 1.35fr;
          gap: 0.7rem;
        }
        .dash-two-col-even {
          display: grid;
          grid-template-columns: 1.25fr 1fr;
          gap: 0.7rem;
        }
        .dash-bottom-grid {
          display: grid;
          grid-template-columns: 1.35fr 0.85fr 1fr;
          gap: 0.7rem;
        }
        .dash-panel {
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          border-radius: 10px;
          padding: 0.75rem 0.88rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
          min-width: 0;
        }
        .dash-panel-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.5rem;
          margin-bottom: 0.6rem;
        }
        .dash-panel-title {
          font-size: 0.86rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
        }
        .dash-panel-sub {
          font-size: 0.7rem;
          color: var(--text-secondary);
          margin: 0.08rem 0 0 0;
        }
        .dash-link-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
          font-size: 0.72rem;
          font-weight: 600;
          color: #B45309;
          text-decoration: none;
          white-space: nowrap;
        }
        .dash-link-btn:hover { text-decoration: underline; }

        /* Donut */
        .dash-donut-wrap {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }
        .dash-donut-svg-box {
          position: relative;
          width: 118px;
          height: 118px;
          flex-shrink: 0;
        }
        .dash-donut-svg { width: 100%; height: 100%; }
        .dash-donut-center {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }
        .dash-donut-center strong { font-size: 1rem; color: var(--text-primary); line-height: 1.1; }
        .dash-donut-center span { font-size: 0.65rem; color: var(--text-secondary); }
        .dash-donut-legend {
          flex: 1;
          min-width: 150px;
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .dash-legend-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.75rem;
          color: var(--text-primary);
        }
        .dash-legend-left { display: inline-flex; align-items: center; gap: 0.4rem; }
        .dash-legend-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .dash-legend-right span { color: var(--text-secondary); font-size: 0.7rem; }

        /* Trend Split */
        .dash-trend-split {
          display: grid;
          grid-template-columns: 0.95fr 1.25fr;
          gap: 0.75rem;
          align-items: stretch;
        }
        .dash-trend-metrics {
          display: flex;
          flex-direction: column;
          gap: 0.42rem;
        }
        .dash-mini-metric {
          background: var(--bg-elevated);
          border: 1px solid var(--border-color);
          border-radius: 7px;
          padding: 0.42rem 0.6rem;
        }
        .dash-mini-label { font-size: 0.68rem; color: var(--text-secondary); display: block; }
        .dash-mini-val-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 0.1rem;
        }
        .dash-mini-val-row strong { font-size: 0.92rem; color: var(--text-primary); }
        .dash-chart-box {
          background: var(--bg-elevated);
          border: 1px solid var(--border-color);
          border-radius: 8px;
          padding: 0.5rem 0.6rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .dash-chart-head {
          display: flex;
          justify-content: space-between;
          font-size: 0.71rem;
          color: var(--text-secondary);
        }
        .dash-chart-head strong { color: var(--text-primary); }
        .dash-line-svg { width: 100%; height: 96px; }
        .dash-chart-xlabels {
          display: flex;
          justify-content: space-between;
          font-size: 0.64rem;
          color: var(--text-secondary);
        }

        /* Subcards */
        .dash-subcard-grid-3 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.55rem;
        }
        .dash-subcard-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.55rem;
        }
        .dash-subcard {
          text-decoration: none;
          background: var(--bg-elevated);
          border: 1px solid var(--border-color);
          border-radius: 8px;
          padding: 0.55rem 0.65rem;
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          transition: border-color 0.15s ease;
        }
        .dash-subcard:hover { border-color: var(--primary-color); }
        .dash-subcard-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.35rem;
          font-size: 0.73rem;
          font-weight: 600;
          color: var(--text-primary);
        }
        .dash-subcard-top span:first-child {
          display: inline-flex;
          align-items: center;
          gap: 0.28rem;
          min-width: 0;
        }
        .dash-status-dot {
          font-size: 0.65rem;
          font-weight: 700;
          padding: 0.1rem 0.4rem;
          border-radius: 999px;
          white-space: nowrap;
        }
        .dash-status-dot.green { background: rgba(16, 185, 129, 0.14); color: #059669; }
        .dash-status-dot.amber { background: rgba(245, 158, 11, 0.14); color: #B45309; }
        .dash-subcard-nums {
          display: flex;
          justify-content: space-between;
          gap: 0.5rem;
        }
        .dash-subcard-nums div { display: flex; flex-direction: column; }
        .dash-subcard-nums strong { font-size: 0.92rem; color: var(--text-primary); }
        .dash-subcard-nums span { font-size: 0.65rem; color: var(--text-secondary); }

        /* Workflow & Attention */
        .dash-workflow-grid {
          display: grid;
          grid-template-columns: 1.25fr 0.95fr;
          gap: 0.6rem;
        }
        .dash-workflow-tiles {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.42rem;
        }
        .dash-wf-tile {
          text-decoration: none;
          border-radius: 8px;
          padding: 0.55rem 0.45rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 0.2rem;
          border: 1px solid var(--border-color);
        }
        .dash-wf-tile span { font-size: 0.68rem; font-weight: 600; color: var(--text-secondary); }
        .dash-wf-tile strong { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
        .dash-wf-tile.rose { background: rgba(225, 29, 72, 0.06); }
        .dash-wf-tile.amber { background: rgba(245, 158, 11, 0.08); }
        .dash-wf-tile.green { background: rgba(16, 185, 129, 0.08); }
        .dash-wf-tile.slate { background: var(--bg-elevated); }

        .dash-attention-box {
          background: rgba(239, 68, 68, 0.06);
          border: 1px solid rgba(239, 68, 68, 0.22);
          border-radius: 8px;
          padding: 0.5rem 0.6rem;
          display: flex;
          flex-direction: column;
          gap: 0.32rem;
        }
        .dash-attention-title {
          font-size: 0.74rem;
          font-weight: 700;
          color: #B91C1C;
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }
        .dash-attention-row {
          text-decoration: none;
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          border-radius: 6px;
          padding: 0.28rem 0.48rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.71rem;
          font-weight: 600;
          color: var(--text-primary);
        }
        .dash-attention-row span { display: inline-flex; align-items: center; gap: 0.28rem; }

        /* Team & Recent Activity */
        .dash-list-rows,
        .dash-activity-list {
          display: flex;
          flex-direction: column;
          gap: 0.38rem;
        }
        .dash-info-row {
          text-decoration: none;
          background: var(--bg-elevated);
          border: 1px solid var(--border-color);
          border-radius: 7px;
          padding: 0.42rem 0.58rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.74rem;
          font-weight: 600;
          color: var(--text-primary);
        }
        .dash-info-row span:first-child { display: inline-flex; align-items: center; gap: 0.35rem; }
        .dash-pill-count {
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.1rem 0.45rem;
          border-radius: 999px;
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          color: var(--text-secondary);
        }
        .dash-activity-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.45rem;
          font-size: 0.72rem;
          padding: 0.26rem 0;
          border-bottom: 1px dashed var(--border-color);
        }
        .dash-activity-row:last-child { border-bottom: none; }
        .dash-activity-left {
          display: inline-flex;
          align-items: center;
          gap: 0.38rem;
          min-width: 0;
          flex: 1;
        }
        .dash-activity-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
        .dash-activity-text {
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-activity-time {
          color: var(--text-secondary);
          font-size: 0.67rem;
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          gap: 0.18rem;
        }

        /* Responsive Breakpoints */
        @media (max-width: 1200px) {
          .dash-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .dash-two-col,
          .dash-two-col-even,
          .dash-bottom-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 768px) {
          .dash-trend-split,
          .dash-workflow-grid,
          .dash-subcard-grid-3,
          .dash-subcard-grid-2 { grid-template-columns: 1fr; }
          .dash-workflow-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 480px) {
          .dash-kpi-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
};

export default Dashboard;
