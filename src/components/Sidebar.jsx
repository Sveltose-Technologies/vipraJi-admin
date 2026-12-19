import React, { useState, useRef, useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  MdDashboard,
  MdPerson,
  MdGroup,
  MdManageAccounts,
  MdNotificationsActive,
  MdLibraryBooks,
  MdShoppingBasket,
  MdMenuBook,
  MdMusicNote,
  MdCardMembership,
  MdForum,
  MdConfirmationNumber,
  MdClose,
  MdSelfImprovement,
  MdWavingHand,
  MdLocalFireDepartment,
  MdAdminPanelSettings,
  MdCollections,
  MdAutoAwesome,
  MdLocalFlorist,
  MdVolunteerActivism,
  MdVerifiedUser,
  MdPushPin,
} from "react-icons/md";
import { usePermissions } from "../contexts/PermissionsContext";

const Sidebar = ({ isOpen, toggleSidebar, isPinned, togglePin }) => {
  const { hasPermission, isAdmin } = usePermissions();
  const [isHovered, setIsHovered] = useState(false);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (window.innerWidth <= 1024) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (window.innerWidth <= 1024) return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    // Grace delay so moving cursor slightly doesn't snap the sidebar shut before clicking
    closeTimerRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 280);
  };

  const handleNavClick = () => {
    if (window.innerWidth <= 1024 && isOpen) {
      toggleSidebar();
    }
  };

  const renderLink = (sectionKey, to, title, icon, label) => {
    if (sectionKey !== "roles_permissions" && !hasPermission(sectionKey, "view")) {
      return null;
    }
    return (
      <NavLink
        key={to}
        to={to}
        title={title}
        onClick={handleNavClick}
        className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }
      >
        <span className="sidebar-icon">{icon}</span>
        <span className="sidebar-label">{label}</span>
      </NavLink>
    );
  };

  const sections = [
    {
      title: "Main",
      links: [
        renderLink("dashboard", "/dashboard", "Dashboard", <MdDashboard size={18} />, "Dashboard"),
        renderLink("users", "/manage-users", "Manage Users", <MdPerson size={18} />, "Manage Users"),
        renderLink("viprasaarthi_team", "/viprasaarthi-team", "Viprasaarthi Team", <MdVerifiedUser size={18} />, "Viprasaarthi Team"),
        renderLink("notifications", "/manage-notifications", "Notifications", <MdNotificationsActive size={18} />, "Notifications"),
      ],
    },
    {
      title: "Pooja & Content",
      links: [
        renderLink("welcome_screen", "/manage-welcome-screen", "Welcome Screen", <MdWavingHand size={18} />, "Welcome Screen"),
        renderLink("spiritual_cards", "/manage-spiritual-cards", "Spiritual Cards", <MdSelfImprovement size={18} />, "Spiritual Cards"),
        renderLink("pooja", "/manage-pooja", "Manage Pooja", <MdLibraryBooks size={18} />, "Manage Pooja"),
        renderLink("pooja_samagri", "/manage-pooja-samagri", "Pooja Samagri", <MdShoppingBasket size={18} />, "Pooja Samagri"),
        renderLink("havan", "/manage-havan", "Manage Hawan", <MdLocalFireDepartment size={18} />, "Manage Hawan"),
        renderLink("stotram", "/manage-stotram", "Manage Stotram", <MdMenuBook size={18} />, "Manage Stotram"),
        renderLink("aarti", "/manage-aarti", "Manage Aarti", <MdMusicNote size={18} />, "Manage Aarti"),
        renderLink("mandalam", "/manage-mandalam", "Manage Mandalam", <MdCollections size={18} />, "Manage Mandalam"),
        renderLink("sankalp", "/manage-sankalp", "Manage Sankalp", <MdAutoAwesome size={18} />, "Manage Sankalp"),
        renderLink("pushpanjali", "/manage-pushpanjali", "Manage Pushpanjali", <MdLocalFlorist size={18} />, "Manage Pushpanjali"),
        renderLink("prathna", "/manage-prathna", "Manage Prathna", <MdVolunteerActivism size={18} />, "Manage Prathna"),
      ],
    },
    {
      title: "Yajman",
      links: [
        renderLink("yajman", "/manage-yajman", "Manage Yajman", <MdGroup size={18} />, "Manage Yajman"),
      ],
    },
    {
      title: "Community",
      links: [
        renderLink("community", "/manage-community", "Manage Community", <MdForum size={18} />, "Manage Community"),
      ],
    },
    {
      title: "Subscriptions & Billing",
      links: [
        renderLink("subscriptions", "/manage-subscriptions", "Manage Subscriptions", <MdCardMembership size={18} />, "Manage Subscriptions"),
      ],
    },
    {
      title: "System & Settings",
      links: [
        renderLink("support_tickets", "/manage-support-tickets", "Support Tickets", <MdConfirmationNumber size={18} />, "Support Tickets"),
        renderLink("profile", "/update-profile", "Update Profile", <MdManageAccounts size={18} />, "Update Profile"),
      ],
    },
    ...(isAdmin
      ? [
          {
            title: "Access Control",
            links: [
              renderLink(
                "roles_permissions",
                "/roles-permissions",
                "Roles & Permissions",
                <MdAdminPanelSettings size={18} />,
                "Roles & Permissions"
              ),
            ],
          },
        ]
      : []),
  ];

  const isExpanded = isOpen || isPinned || isHovered;

  return (
    <aside
      className={`sidebar ${isOpen ? "open" : ""} ${isExpanded ? "expanded" : ""}`}
      aria-label="Main navigation"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="sidebar-header">
        <div className="sidebar-brand-mark">
          <img
            src="/logo.png"
            alt="Vipra Sarthi"
            className="sidebar-brand-icon"
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
        </div>
        <div className="sidebar-brand-full">
          <img
            src="/sidebar-logo.png?v=2"
            alt="Vipra Sarthi Typography Logo"
            className="sidebar-brand-wordmark"
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
        </div>
        <button
          type="button"
          className={`sidebar-pin-btn desktop-only ${isPinned ? "pinned" : ""}`}
          onClick={togglePin}
          title={isPinned ? "Unpin Sidebar (Auto-collapse)" : "Pin Sidebar Open"}
          aria-label={isPinned ? "Unpin Sidebar" : "Pin Sidebar"}
        >
          <MdPushPin size={15} />
        </button>
        <button
          type="button"
          className="sidebar-close-btn mobile-only"
          onClick={toggleSidebar}
          aria-label="Close sidebar"
          style={{
            background: "none",
            border: "none",
            color: "var(--primary-color)",
            cursor: "pointer",
            marginLeft: "auto",
            padding: "0 0.75rem",
          }}
        >
          <MdClose size={20} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {sections.map((section) => {
          const visibleLinks = section.links.filter(Boolean);
          if (visibleLinks.length === 0) return null;
          return (
            <div key={section.title} className="sidebar-section">
              <div className="sidebar-section-title">{section.title}</div>
              {visibleLinks}
            </div>
          );
        })}
      </nav>
    </aside>
  );
};

export default Sidebar;
