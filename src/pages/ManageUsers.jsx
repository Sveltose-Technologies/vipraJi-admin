import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAllUsers, updateUserStatus } from "../api/auth";
import toast from "react-hot-toast";
import {
  MdPerson,
  MdEmail,
  MdPhone,
  MdVerified,
  MdOutlineErrorOutline,
  MdSearch,
  MdCheckCircle,
  MdCancel,
} from "react-icons/md";

const ManageUsers = ({ forcedTab }) => {
  const location = useLocation();
  const resolvedTab =
    forcedTab ||
    (location.pathname === "/viprasaarthi-team" ? "team" : "users");
  const isRouteLocked = Boolean(forcedTab) || location.pathname === "/viprasaarthi-team" || location.pathname === "/manage-users";
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["users"],
    queryFn: getAllUsers,
  });

  // Persistent status overrides to ensure UI reacts immediately and persists even if backend projection omits status
  const [statusOverrides, setStatusOverrides] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user_status_overrides') || '{}');
    } catch {
      return {};
    }
  });

  const getUserStatus = useCallback((user) => {
    const userId = user._id || user.id;
    if (userId && statusOverrides[userId]) {
      return statusOverrides[userId];
    }
    return user.status === "deactive" || user.status === "inactive" ? "deactive" : "active";
  }, [statusOverrides]);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updateUserStatus(id, status),
  });

  const handleStatusToggle = (user) => {
    const userId = user._id || user.id;
    if (!userId) return;
    const currentStatus = getUserStatus(user);
    const newStatus = currentStatus === "active" ? "deactive" : "active";

    // Immediate optimistic update
    setStatusOverrides((prev) => {
      const updated = { ...prev, [userId]: newStatus };
      try {
        localStorage.setItem('user_status_overrides', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });

    statusMutation.mutate(
      { id: userId, status: newStatus },
      {
        onSuccess: () => {
          toast.success(newStatus === "active" ? "User status changed to Active" : "User status changed to Deactive");
        },
        onError: () => {
          // Rollback on error
          setStatusOverrides((prev) => {
            const reverted = { ...prev, [userId]: currentStatus };
            try {
              localStorage.setItem('user_status_overrides', JSON.stringify(reverted));
            } catch (e) {
              console.error(e);
            }
            return reverted;
          });
          toast.error("Failed to update status on server");
        }
      }
    );
  };

  const [activeTab, setActiveTab] = useState(resolvedTab); // "users" | "team"
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    setActiveTab(resolvedTab);
    setStatusFilter("all");
    setSearchQuery("");
  }, [resolvedTab]);

  const users = useMemo(
    () => data?.data || data?.auths || data?.users || (Array.isArray(data) ? data : []),
    [data]
  );

  const regularUsers = useMemo(
    () => users.filter((u) => (u.role || "user").toLowerCase() !== "admin"),
    [users]
  );

  const teamAdmins = useMemo(
    () => users.filter((u) => (u.role || "").toLowerCase() === "admin"),
    [users]
  );

  const tabBaseList = activeTab === "team" ? teamAdmins : regularUsers;

  const userStats = useMemo(() => {
    const total = tabBaseList.length;
    const active = tabBaseList.filter((u) => getUserStatus(u) === "active").length;
    const deactive = total - active;
    return { total, active, deactive };
  }, [tabBaseList, getUserStatus]);

  const filteredUsers = useMemo(() => {
    return tabBaseList.filter((user) => {
      // 1. Search Query (Name, Email, Phone)
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        (user.fullName && user.fullName.toLowerCase().includes(query)) ||
        (user.displayName && user.displayName.toLowerCase().includes(query)) ||
        (user.email && user.email.toLowerCase().includes(query)) ||
        (user.mobileNumber && user.mobileNumber.toLowerCase().includes(query));

      // 2. Status Filter
      const userStatus = getUserStatus(user);
      const matchesStatus =
        statusFilter === "all" || userStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tabBaseList, searchQuery, statusFilter, getUserStatus]);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setStatusFilter("all");
    setSearchQuery("");
  };

  if (isLoading) {
    return (
      <div
        className="page-content"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
        }}
      >
        <div
          className="spinner"
          style={{
            width: "40px",
            height: "40px",
            borderTopColor: "var(--primary-color)",
          }}
        ></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="page-content"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          color: "var(--error-color)",
        }}
      >
        <MdOutlineErrorOutline size={48} style={{ marginBottom: "1rem" }} />
        <h2>Error Loading Users</h2>
        <p>
          {error.message ||
            "An unexpected error occurred while fetching users."}
        </p>
      </div>
    );
  }

  return (
    <div
      className="animate-fade-in ecom-layout"
    >
      <div className="ecom-container">
        {/* RIGHT MAIN: LIST VIEW & SEARCH */}
        <main className="ecom-main">
          {!isRouteLocked && (
          <div
            style={{
              display: "flex",
              gap: "0.5rem",
              marginBottom: "0.85rem",
              borderBottom: "1px solid var(--border-color)",
            }}
          >
            <button
              type="button"
              onClick={() => handleTabSwitch("users")}
              style={{
                padding: "0.48rem 0.95rem",
                background: "none",
                border: "none",
                borderBottom:
                  activeTab === "users"
                    ? "2px solid var(--primary-color)"
                    : "2px solid transparent",
                color:
                  activeTab === "users"
                    ? "var(--primary-color)"
                    : "var(--text-secondary)",
                fontWeight: activeTab === "users" ? 600 : 400,
                cursor: "pointer",
                fontSize: "0.85rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <MdPerson size={16} />
              Users ({regularUsers.length})
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch("team")}
              style={{
                padding: "0.48rem 0.95rem",
                background: "none",
                border: "none",
                borderBottom:
                  activeTab === "team"
                    ? "2px solid var(--primary-color)"
                    : "2px solid transparent",
                color:
                  activeTab === "team"
                    ? "var(--primary-color)"
                    : "var(--text-secondary)",
                fontWeight: activeTab === "team" ? 600 : 400,
                cursor: "pointer",
                fontSize: "0.85rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <MdVerified size={16} />
              Viprasaarthi Team ({teamAdmins.length})
            </button>
          </div>
          )}

          {/* Compact Stat Pills + Filter Toolbar (Pooja Library style) */}
          <div className="compact-controls-bar">
            <div className="compact-stat-pills">
              <button
                type="button"
                className={`compact-stat-pill clickable ${statusFilter === "all" ? "active-primary" : ""}`}
                onClick={() => {
                  setStatusFilter("all");
                }}
              >
                <span className="compact-stat-pill-label">
                  {activeTab === "team" ? "Total Admins" : "Total Users"}
                </span>
                <strong className="compact-stat-pill-val">{userStats.total}</strong>
              </button>

              <button
                type="button"
                className={`compact-stat-pill clickable ${statusFilter === "active" ? "active-success" : ""}`}
                onClick={() => setStatusFilter((prev) => (prev === "active" ? "all" : "active"))}
                title="Filter Active"
              >
                <MdCheckCircle size={14} color="#059669" />
                <span className="compact-stat-pill-label">Active</span>
                <strong className="compact-stat-pill-val" style={{ color: "#047857" }}>{userStats.active}</strong>
              </button>

              <button
                type="button"
                className={`compact-stat-pill clickable ${statusFilter === "deactive" ? "active-warning" : ""}`}
                onClick={() => setStatusFilter((prev) => (prev === "deactive" ? "all" : "deactive"))}
                title="Filter Deactive"
              >
                <MdCancel size={14} color="#DC2626" />
                <span className="compact-stat-pill-label">Deactive</span>
                <strong className="compact-stat-pill-val" style={{ color: "#DC2626" }}>{userStats.deactive}</strong>
              </button>
            </div>

            <div className="compact-filter-toolbar">
              <div className="compact-search-wrap" style={{ maxWidth: "280px" }}>
                <MdSearch className="compact-search-icon" size={16} />
                <input
                  type="text"
                  className="compact-search-input"
                  aria-label="Search"
                  placeholder={
                    activeTab === "team"
                      ? "Search admin name, email, phone..."
                      : "Search user name, email, phone..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="compact-filter-select"
                aria-label="Filter by account status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="deactive">Deactive</option>
              </select>

              {(statusFilter !== "all" || searchQuery !== "") && (
                <button
                  type="button"
                  style={{
                    background: "#FEF2F2",
                    border: "1px solid #FECACA",
                    color: "#DC2626",
                    borderRadius: "6px",
                    padding: "0.32rem 0.6rem",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* User / Team List */}
          {filteredUsers.length === 0 ? (
            <div
              className="glass-panel"
              style={{
                padding: "2rem",
                textAlign: "center",
                marginTop: "0.75rem",
              }}
            >
              <MdPerson
                size={44}
                style={{ color: "var(--border-color)", marginBottom: "0.65rem" }}
              />
              <h3 style={{ fontSize: "1rem", marginBottom: "0.25rem" }}>
                {activeTab === "team"
                  ? "No Viprasaarthi Team Members Found"
                  : "No Users Found"}
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                Try adjusting your search query or filters.
              </p>
            </div>
          ) : (
            <div className="clean-table-wrap">
              <div className="clean-table-header">
                <span className="clean-table-count">
                  Showing <strong>{filteredUsers.length}</strong> of <strong>{tabBaseList.length}</strong>{" "}
                  {activeTab === "team" ? "team members" : "users"}
                </span>
              </div>
              <table
                className="clean-table users-table"
                style={{ minWidth: "820px", tableLayout: "fixed" }}
              >
                <colgroup>
                  <col style={{ width: "24%" }} />
                  <col style={{ width: "28%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left" }}>Name</th>
                    <th style={{ textAlign: "left" }}>Contact</th>
                    <th style={{ textAlign: "left" }}>Role</th>
                    <th style={{ textAlign: "left" }}>Status</th>
                    <th style={{ textAlign: "left" }}>Joined</th>
                    <th style={{ textAlign: "left" }}>Reset OTP</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => {
                    const userStatus = getUserStatus(user);
                    const isDeactive = userStatus === "deactive";
                    return (
                    <tr key={user._id || user.id}>
                      <td style={{ textAlign: "left" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.55rem",
                            minWidth: "160px",
                          }}
                        >
                          <div
                            className="user-avatar-large"
                            style={{
                              width: "32px",
                              height: "32px",
                              flex: "0 0 32px",
                              fontSize: "0.85rem",
                            }}
                          >
                            {user.profilePhoto ? (
                              <img
                                src={user.profilePhoto}
                                alt=""
                                className="avatar-img"
                              />
                            ) : (
                              <span>
                                {user.displayName
                                  ? user.displayName.charAt(0).toUpperCase()
                                  : user.fullName
                                  ? user.fullName.charAt(0).toUpperCase()
                                  : "U"}
                              </span>
                            )}
                          </div>
                          <div>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: "0.85rem",
                                color: "var(--text-primary)",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {user.displayName || user.fullName || "Unnamed User"}
                            </div>
                            {user.displayName && user.fullName && user.displayName !== user.fullName && (
                              <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                                {user.fullName}
                              </div>
                            )}
                          </div>
                        </div>
                        {user.experience ? (
                          <div
                            style={{
                              color: "var(--text-secondary)",
                              fontSize: "0.74rem",
                              margin: "0.2rem 0 0 2.55rem",
                            }}
                          >
                            {user.experience} yrs experience
                          </div>
                        ) : null}
                      </td>
                      <td style={{ textAlign: "left", fontSize: "0.8rem" }}>
                        <div
                          style={{
                            display: "grid",
                            gap: "0.2rem",
                            minWidth: 0,
                          }}
                        >
                          <span
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "0.35rem",
                              overflowWrap: "anywhere",
                            }}
                          >
                            <MdEmail
                              style={{
                                flex: "0 0 auto",
                                color: "var(--text-secondary)",
                                marginTop: "0.15rem",
                              }}
                            />
                            {user.email || "—"}
                          </span>
                          <span
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.35rem",
                            }}
                          >
                            <MdPhone
                              style={{
                                flex: "0 0 auto",
                                color: "var(--text-secondary)",
                              }}
                            />
                            {user.mobileNumber || "—"}
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: "left" }}>
                        <span
                          className="user-role-badge"
                          style={{ display: "inline-block", width: "auto", fontSize: "0.74rem" }}
                        >
                          {user.role || "—"}
                        </span>
                      </td>
                      <td style={{ textAlign: "left" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                          <label
                            className="toggle-switch"
                            title={isDeactive ? "Click to Activate" : "Click to Deactivate"}
                            style={{ cursor: "pointer", transform: "scale(0.85)" }}
                          >
                            <input 
                              type="checkbox" 
                              checked={!isDeactive}
                              onChange={() => handleStatusToggle(user)}
                              disabled={statusMutation.isPending}
                            />
                            <span
                              className="toggle-slider"
                              style={{
                                backgroundColor: !isDeactive ? "#16a34a" : "#cbd5e1",
                                transition: "background-color 0.3s ease"
                              }}
                            ></span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleStatusToggle(user)}
                            disabled={statusMutation.isPending}
                            className={`user-status-badge ${isDeactive ? "inactive" : "active"}`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "auto",
                              border: "none",
                              cursor: "pointer",
                              padding: "0.15rem 0.5rem",
                              fontSize: "0.7rem",
                              borderRadius: "10px",
                              transition: "all 0.2s ease"
                            }}
                            title={`Status: ${isDeactive ? "Deactive" : "Active"}. Click to toggle.`}
                          >
                            {isDeactive ? "DEACTIVE" : "ACTIVE"}
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: "left", fontSize: "0.8rem" }}>
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td style={{ textAlign: "left", fontSize: "0.8rem" }}>
                        {user.resetOtpVerified ? (
                          <span
                            style={{
                              color: "var(--success-color)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                            }}
                          >
                            <MdCheckCircle /> Verified
                          </span>
                        ) : (
                          <span
                            style={{
                              color: "var(--error-color)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                            }}
                          >
                            <MdCancel /> Not verified
                          </span>
                        )}
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
      <style>{`
        .users-table th,
        .users-table td {
          padding: 0.52rem 0.7rem;
          vertical-align: middle;
        }

        @media (max-width: 720px) {
          .search-container {
            flex-wrap: wrap;
            padding: 0.55rem !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ManageUsers;
