import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAllUsers } from "../api/auth";
import {
  getYajmanEntriesByUserId,
  updateYajmanEntry,
} from "../api/yajmanEntry";
import toast from "react-hot-toast";
import ManageYajmanCategory from "./ManageYajmanCategory";
import {
  MdPerson,
  MdOutlineErrorOutline,
  MdSearch,
  MdClose,
  MdArrowBack,
  MdEmail,
  MdPhone,
  MdChevronRight,
} from "react-icons/md";

const idOf = (item) => {
  if (!item) return "";
  if (typeof item === "string") return item;
  return item._id || item.id || "";
};

const ManageYajman = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("yajmans");

  // User list state
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);

  // Selected user's Yajman list state
  const [yajmanSearchQuery, setYajmanSearchQuery] = useState("");
  const [yajmanStatusFilter, setYajmanStatusFilter] = useState("all");

  const selectedUserId = idOf(selectedUser);

  // Fetch all users (excluding admins in UI)
  const {
    data: usersData,
    isLoading: isUsersLoading,
    isError: isUsersError,
    error: usersError,
  } = useQuery({
    queryKey: ["users"],
    queryFn: getAllUsers,
  });

  // Fetch selected user's Yajman entries via /yajman-entry/get-by-userId/:userId
  const {
    data: yajmanData,
    isLoading: isYajmanLoading,
    isError: isYajmanError,
    error: yajmanError,
  } = useQuery({
    queryKey: ["yajman-entries", selectedUserId],
    queryFn: () => getYajmanEntriesByUserId(selectedUserId),
    enabled: Boolean(selectedUserId),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, data }) => updateYajmanEntry(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["yajman-entries", selectedUserId],
      });
      toast.success("Yajman status updated successfully");
    },
    onError: () => {
      toast.error("Failed to update yajman status");
    },
  });

  // Extract non-admin users
  const nonAdminUsers = useMemo(() => {
    const raw =
      usersData?.data ||
      usersData?.auths ||
      usersData?.users ||
      (Array.isArray(usersData) ? usersData : []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((u) => (u.role || "user").toLowerCase() !== "admin");
  }, [usersData]);

  const getUserStatus = (u) =>
    u?.status === "deactive" || u?.status === "inactive" ? "deactive" : "active";

  const userStats = useMemo(() => {
    const total = nonAdminUsers.length;
    const active = nonAdminUsers.filter((u) => getUserStatus(u) === "active").length;
    const deactive = total - active;
    return { total, active, deactive };
  }, [nonAdminUsers]);

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return nonAdminUsers.filter((u) => {
      const status = getUserStatus(u);
      if (userStatusFilter !== "all" && status !== userStatusFilter) return false;
      if (!q) return true;
      const name = (u.fullName || u.displayName || u.name || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      const phone = (u.mobileNumber || u.phone || "").toLowerCase();
      return name.includes(q) || email.includes(q) || phone.includes(q);
    });
  }, [nonAdminUsers, userSearchQuery, userStatusFilter]);

  // Extract selected user's Yajman list
  const yajmanList = useMemo(() => {
    const raw =
      yajmanData?.data ||
      yajmanData?.yajmans ||
      yajmanData?.entries ||
      yajmanData ||
      [];
    return Array.isArray(raw) ? raw : [];
  }, [yajmanData]);

  const getCategoryName = (yajman) => {
    const category = yajman.category || yajman.categoryId;
    if (typeof category === "object" && category !== null) {
      return category.name || category.categoryName || "General";
    }
    return category || "General";
  };
  const getPhone = (yajman) =>
    yajman.mobile || yajman.phone || yajman.mobileNumber || "";
  const getLocation = (yajman) =>
    yajman.city || yajman.location || yajman.address || "";

  const filteredYajmans = useMemo(() => {
    const q = yajmanSearchQuery.trim().toLowerCase();
    return yajmanList.filter((yajman) => {
      const itemStatus = (yajman.status || "active").toLowerCase();
      if (yajmanStatusFilter !== "all" && itemStatus !== yajmanStatusFilter) {
        return false;
      }
      if (!q) return true;
      const searchableText = [
        yajman.name,
        yajman.fullName,
        getCategoryName(yajman),
        getPhone(yajman),
        getLocation(yajman),
        yajman.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchableText.includes(q);
    });
  }, [yajmanList, yajmanSearchQuery, yajmanStatusFilter]);

  const yajmanStats = useMemo(() => {
    const total = yajmanList.length;
    const active = yajmanList.filter(
      (y) => (y.status || "active").toLowerCase() === "active"
    ).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [yajmanList]);

  const handleStatusToggle = (yajman) => {
    const yajmanId = idOf(yajman);
    if (!yajmanId) return;
    const currentStatus = (yajman.status || "active").toLowerCase();
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    statusMutation.mutate({ id: yajmanId, data: { status: newStatus } });
  };

  const handleSelectUser = (user) => {
    setSelectedUser(user);
    setYajmanSearchQuery("");
    setYajmanStatusFilter("all");
  };

  const renderSelectedUserName = (u) =>
    u?.fullName || u?.displayName || u?.name || u?.email?.split("@")[0] || "User";

  return (
    <div className="page-content animate-fade-in">
      <div
        className="top-header"
        style={{
          marginBottom: "0.75rem",
          padding: 0,
          borderBottom: "none",
          minHeight: "unset",
        }}
      >
        <div>
          <h1
            className="page-title"
            style={{
              color: "var(--text-primary)",
              marginBottom: "0.15rem",
              fontSize: "1.15rem",
            }}
          >
            Manage Yajman
          </h1>
          <p
            className="page-subtitle"
            style={{
              color: "var(--text-secondary)",
              fontSize: "0.8rem",
              margin: 0,
            }}
          >
            {selectedUser && activeTab === "yajmans"
              ? `Viewing Yajman entries for ${renderSelectedUserName(selectedUser)}`
              : "Select a user to view their Yajman entries, or manage Yajman categories"}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          marginBottom: "0.85rem",
          borderBottom: "1px solid var(--border-color)",
        }}
      >
        <button
          className={`tab-btn ${activeTab === "yajmans" ? "active" : ""}`}
          onClick={() => setActiveTab("yajmans")}
          style={{
            padding: "0.45rem 0.9rem",
            background: "none",
            border: "none",
            borderBottom:
              activeTab === "yajmans"
                ? "2px solid var(--primary-color)"
                : "2px solid transparent",
            color:
              activeTab === "yajmans"
                ? "var(--primary-color)"
                : "var(--text-secondary)",
            fontWeight: activeTab === "yajmans" ? 600 : 400,
            cursor: "pointer",
            fontSize: "0.84rem",
          }}
        >
          Yajmans
        </button>
        <button
          className={`tab-btn ${activeTab === "categories" ? "active" : ""}`}
          onClick={() => setActiveTab("categories")}
          style={{
            padding: "0.45rem 0.9rem",
            background: "none",
            border: "none",
            borderBottom:
              activeTab === "categories"
                ? "2px solid var(--primary-color)"
                : "2px solid transparent",
            color:
              activeTab === "categories"
                ? "var(--primary-color)"
                : "var(--text-secondary)",
            fontWeight: activeTab === "categories" ? 600 : 400,
            cursor: "pointer",
            fontSize: "0.84rem",
          }}
        >
          Categories
        </button>
      </div>

      {activeTab === "yajmans" ? (
        !selectedUser ? (
          /* STEP 1: NON-ADMIN USERS LIST */
          isUsersLoading ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: "45vh",
              }}
            >
              <div
                className="spinner"
                style={{
                  width: "36px",
                  height: "36px",
                  borderTopColor: "var(--primary-color)",
                }}
              />
            </div>
          ) : isUsersError ? (
            <div
              className="glass-panel"
              style={{
                padding: "2rem",
                textAlign: "center",
                color: "var(--error-color)",
              }}
            >
              <MdOutlineErrorOutline size={44} style={{ marginBottom: "0.65rem" }} />
              <h3>Error Loading Users</h3>
              <p style={{ fontSize: "0.84rem" }}>
                {usersError?.message || "Unable to fetch users list."}
              </p>
            </div>
          ) : (
            <>
              <div className="compact-controls-bar">
                <div className="compact-stat-pills">
                  <button
                    type="button"
                    className={`compact-stat-pill clickable ${
                      userStatusFilter === "all" ? "active-primary" : ""
                    }`}
                    onClick={() => setUserStatusFilter("all")}
                  >
                    <span className="compact-stat-pill-label">Total Users</span>
                    <strong className="compact-stat-pill-val">
                      {userStats.total}
                    </strong>
                  </button>
                  <button
                    type="button"
                    className={`compact-stat-pill clickable ${
                      userStatusFilter === "active" ? "active-success" : ""
                    }`}
                    onClick={() =>
                      setUserStatusFilter((prev) =>
                        prev === "active" ? "all" : "active"
                      )
                    }
                  >
                    <span className="compact-stat-pill-label">Active</span>
                    <strong
                      className="compact-stat-pill-val"
                      style={{ color: "#047857" }}
                    >
                      {userStats.active}
                    </strong>
                  </button>
                  <button
                    type="button"
                    className={`compact-stat-pill clickable ${
                      userStatusFilter === "deactive" ? "active-warning" : ""
                    }`}
                    onClick={() =>
                      setUserStatusFilter((prev) =>
                        prev === "deactive" ? "all" : "deactive"
                      )
                    }
                  >
                    <span className="compact-stat-pill-label">Deactive</span>
                    <strong
                      className="compact-stat-pill-val"
                      style={{ color: "#DC2626" }}
                    >
                      {userStats.deactive}
                    </strong>
                  </button>
                </div>

                <div className="compact-filter-toolbar">
                  <div className="compact-search-wrap" style={{ maxWidth: "280px" }}>
                    <MdSearch size={16} className="compact-search-icon" />
                    <input
                      type="search"
                      className="compact-search-input"
                      aria-label="Search users"
                      placeholder="Search user name, email, phone..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                    />
                    {userSearchQuery && (
                      <button
                        className="compact-search-clear"
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setUserSearchQuery("")}
                      >
                        <MdClose size={14} />
                      </button>
                    )}
                  </div>

                  <select
                    className="compact-filter-select"
                    aria-label="Filter users by status"
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="deactive">Deactive</option>
                  </select>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div
                  className="glass-panel"
                  style={{ padding: "1.85rem", textAlign: "center" }}
                >
                  <MdPerson
                    size={44}
                    style={{ color: "var(--border-color)", marginBottom: "0.65rem" }}
                  />
                  <h3 style={{ fontSize: "1rem", marginBottom: "0.25rem" }}>
                    No Users Found
                  </h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                    No non-admin users matched your current filter.
                  </p>
                </div>
              ) : (
                <div className="clean-table-wrap">
                  <div className="clean-table-header">
                    <span className="clean-table-count">
                      Showing <strong>{filteredUsers.length}</strong> of{" "}
                      <strong>{nonAdminUsers.length}</strong> users (click a user to view Yajmans)
                    </span>
                  </div>
                  <table className="clean-table" style={{ minWidth: "660px" }}>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>Yajmans</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user, index) => {
                        const uName = renderSelectedUserName(user);
                        const uStatus = getUserStatus(user);
                        const uid = idOf(user);
                        return (
                          <tr
                            key={uid || index}
                            onClick={() => handleSelectUser(user)}
                            style={{ cursor: "pointer" }}
                            title={`View Yajmans for ${uName}`}
                          >
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "0.55rem",
                                  minWidth: "160px",
                                }}
                              >
                                <div className="yajman-avatar">
                                  {user.profileImage ? (
                                    <img
                                      src={user.profileImage}
                                      alt=""
                                      className="avatar-img"
                                    />
                                  ) : (
                                    <span>{uName.charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <span
                                  style={{
                                    fontWeight: 600,
                                    color: "var(--text-primary)",
                                  }}
                                >
                                  {uName}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.3rem",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                <MdEmail size={14} />
                                {user.email || "—"}
                              </span>
                            </td>
                            <td>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.3rem",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                <MdPhone size={14} />
                                {user.mobileNumber || user.phone || "—"}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`yajman-status-badge ${
                                  uStatus === "active" ? "active" : "inactive"
                                }`}
                              >
                                {uStatus === "active" ? "Active" : "Deactive"}
                              </span>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                type="button"
                                className="yajman-view-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectUser(user);
                                }}
                              >
                                <span className="yajman-view-btn-icon">
                                  <MdPerson size={13} />
                                </span>
                                <span>View Yajmans</span>
                                <MdChevronRight size={15} className="yajman-view-btn-arrow" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )
        ) : (
          /* STEP 2: SELECTED USER'S YAJMAN LIST */
          <>
            <div
              className="glass-panel"
              style={{
                padding: "0.65rem 0.9rem",
                marginBottom: "0.8rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.65rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <button
                  type="button"
                  className="yajman-back-btn"
                  onClick={() => setSelectedUser(null)}
                >
                  <span className="yajman-back-btn-icon">
                    <MdArrowBack size={14} />
                  </span>
                  <span>Back to Users</span>
                </button>
                <div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: "0.92rem",
                      color: "var(--text-primary)",
                    }}
                  >
                    {renderSelectedUserName(selectedUser)}
                  </div>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {[selectedUser.email, selectedUser.mobileNumber || selectedUser.phone]
                      .filter(Boolean)
                      .join(" • ") || "User Yajman Directory"}
                  </div>
                </div>
              </div>
            </div>

            {isYajmanLoading ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  minHeight: "40vh",
                }}
              >
                <div
                  className="spinner"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderTopColor: "var(--primary-color)",
                  }}
                />
              </div>
            ) : isYajmanError ? (
              <div
                className="glass-panel"
                style={{
                  padding: "2rem",
                  textAlign: "center",
                  color: "var(--error-color)",
                }}
              >
                <MdOutlineErrorOutline size={44} style={{ marginBottom: "0.65rem" }} />
                <h3>Error Loading Yajman Entries</h3>
                <p style={{ fontSize: "0.84rem" }}>
                  {yajmanError?.message ||
                    "An unexpected error occurred while fetching user yajman data."}
                </p>
              </div>
            ) : (
              <>
                <div className="compact-controls-bar">
                  <div className="compact-stat-pills">
                    <button
                      type="button"
                      className={`compact-stat-pill clickable ${
                        yajmanStatusFilter === "all" ? "active-primary" : ""
                      }`}
                      onClick={() => setYajmanStatusFilter("all")}
                    >
                      <span className="compact-stat-pill-label">Total</span>
                      <strong className="compact-stat-pill-val">
                        {yajmanStats.total}
                      </strong>
                    </button>
                    <button
                      type="button"
                      className={`compact-stat-pill clickable ${
                        yajmanStatusFilter === "active" ? "active-success" : ""
                      }`}
                      onClick={() =>
                        setYajmanStatusFilter((prev) =>
                          prev === "active" ? "all" : "active"
                        )
                      }
                    >
                      <span className="compact-stat-pill-label">Active</span>
                      <strong
                        className="compact-stat-pill-val"
                        style={{ color: "#047857" }}
                      >
                        {yajmanStats.active}
                      </strong>
                    </button>
                    <button
                      type="button"
                      className={`compact-stat-pill clickable ${
                        yajmanStatusFilter === "inactive" ? "active-warning" : ""
                      }`}
                      onClick={() =>
                        setYajmanStatusFilter((prev) =>
                          prev === "inactive" ? "all" : "inactive"
                        )
                      }
                    >
                      <span className="compact-stat-pill-label">Inactive</span>
                      <strong
                        className="compact-stat-pill-val"
                        style={{ color: "#B45309" }}
                      >
                        {yajmanStats.inactive}
                      </strong>
                    </button>
                  </div>

                  <div className="compact-filter-toolbar">
                    <div
                      className="compact-search-wrap"
                      style={{ maxWidth: "280px" }}
                    >
                      <MdSearch
                        size={16}
                        aria-hidden="true"
                        className="compact-search-icon"
                      />
                      <input
                        type="search"
                        className="compact-search-input"
                        aria-label="Search Yajman entries"
                        placeholder="Search name, category, phone, city..."
                        value={yajmanSearchQuery}
                        onChange={(event) =>
                          setYajmanSearchQuery(event.target.value)
                        }
                      />
                      {yajmanSearchQuery && (
                        <button
                          className="compact-search-clear"
                          type="button"
                          aria-label="Clear search"
                          title="Clear search"
                          onClick={() => setYajmanSearchQuery("")}
                        >
                          <MdClose size={14} />
                        </button>
                      )}
                    </div>

                    <select
                      className="compact-filter-select"
                      aria-label="Filter Yajmans by status"
                      value={yajmanStatusFilter}
                      onChange={(e) => setYajmanStatusFilter(e.target.value)}
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                {yajmanList.length === 0 ? (
                  <div
                    className="glass-panel"
                    style={{ padding: "1.85rem", textAlign: "center" }}
                  >
                    <MdPerson
                      size={44}
                      style={{
                        color: "var(--border-color)",
                        marginBottom: "0.65rem",
                      }}
                    />
                    <h3 style={{ fontSize: "1rem", marginBottom: "0.25rem" }}>
                      No Yajman Entries Found
                    </h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                      This user has not registered any yajman entries yet.
                    </p>
                  </div>
                ) : filteredYajmans.length === 0 ? (
                  <div
                    className="glass-panel"
                    style={{
                      padding: "1.65rem",
                      textAlign: "center",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <h3
                      style={{
                        color: "var(--text-primary)",
                        fontSize: "1rem",
                        marginBottom: "0.25rem",
                      }}
                    >
                      No matching Yajman entries
                    </h3>
                    <p style={{ fontSize: "0.84rem" }}>
                      Try a different name, category, phone number, location, or status.
                    </p>
                  </div>
                ) : (
                  <div className="clean-table-wrap">
                    <div className="clean-table-header">
                      <span className="clean-table-count">
                        Showing <strong>{filteredYajmans.length}</strong> of{" "}
                        <strong>{yajmanList.length}</strong> yajman entries
                      </span>
                    </div>
                    <table className="clean-table" style={{ minWidth: "680px" }}>
                      <thead>
                        <tr>
                          <th>Yajman</th>
                          <th>Category</th>
                          <th>Phone</th>
                          <th>Location</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredYajmans.map((yajman, index) => {
                          const name =
                            yajman.name || yajman.fullName || "Unknown Yajman";
                          const image = yajman.image || yajman.photo;
                          const status = yajman.status || "Active";
                          return (
                            <tr key={idOf(yajman) || index}>
                              <td>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.55rem",
                                    minWidth: "160px",
                                  }}
                                >
                                  <div className="yajman-avatar">
                                    {image ? (
                                      <img
                                        src={image}
                                        alt=""
                                        className="avatar-img"
                                      />
                                    ) : (
                                      <span>{name.charAt(0).toUpperCase()}</span>
                                    )}
                                  </div>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "var(--text-primary)",
                                    }}
                                  >
                                    {name}
                                  </span>
                                </div>
                              </td>
                              <td>{getCategoryName(yajman)}</td>
                              <td>{getPhone(yajman) || "—"}</td>
                              <td>{getLocation(yajman) || "—"}</td>
                              <td>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.45rem",
                                  }}
                                >
                                  <label
                                    className="toggle-switch"
                                    style={{ transform: "scale(0.85)" }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={status.toLowerCase() === "active"}
                                      onChange={() => handleStatusToggle(yajman)}
                                      disabled={statusMutation.isPending}
                                    />
                                    <span className="toggle-slider"></span>
                                  </label>
                                  <span
                                    className={`yajman-status-badge ${
                                      status.toLowerCase() === "active"
                                        ? "active"
                                        : "inactive"
                                    }`}
                                    style={{ display: "inline-block" }}
                                  >
                                    {status.charAt(0).toUpperCase() +
                                      status.slice(1).toLowerCase()}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )
      ) : (
        <ManageYajmanCategory isEmbedded={true} />
      )}

      <style>{`
        .yajman-avatar {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: rgba(245, 166, 35, 0.15);
          color: var(--secondary-color);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          font-weight: 700;
          overflow: hidden;
          flex: 0 0 30px;
        }

        .avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .yajman-status-badge {
          background-color: rgba(230, 126, 34, 0.1);
          color: var(--primary-color);
          padding: 0.18rem 0.48rem;
          border-radius: 4px;
          font-size: 0.7rem;
          font-weight: 600;
          text-transform: uppercase;
        }

        .yajman-status-badge.active {
          background-color: rgba(16, 185, 129, 0.12);
          color: #059669;
        }

        .yajman-status-badge.inactive {
          background-color: rgba(239, 68, 68, 0.12);
          color: #DC2626;
        }

        .yajman-view-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.28rem 0.65rem 0.28rem 0.35rem;
          border-radius: 999px;
          border: 1.5px solid rgba(var(--primary-rgb), 0.25);
          background: rgba(var(--primary-rgb), 0.06);
          color: var(--primary-color);
          font-size: 0.74rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
        }

        .yajman-view-btn-icon {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: rgba(var(--primary-rgb), 0.14);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        }

        .yajman-view-btn-arrow {
          transition: transform 0.2s ease;
        }

        .yajman-view-btn:hover {
          background: linear-gradient(135deg, #A8002B, #82001E);
          border-color: transparent;
          color: #FFFFFF;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(var(--primary-rgb), 0.28);
        }

        .yajman-view-btn:hover .yajman-view-btn-icon {
          background: rgba(255, 255, 255, 0.22);
          color: #FFFFFF;
        }

        .yajman-view-btn:hover .yajman-view-btn-arrow {
          transform: translateX(2px);
        }

        .yajman-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.32rem 0.8rem 0.32rem 0.38rem;
          border-radius: 999px;
          border: 1px solid var(--border-color);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }

        .yajman-back-btn-icon {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: rgba(var(--primary-rgb), 0.1);
          color: var(--primary-color);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.2s ease, background-color 0.2s ease, color 0.2s ease;
        }

        .yajman-back-btn:hover {
          border-color: var(--primary-color);
          color: var(--primary-color);
          background: rgba(var(--primary-rgb), 0.05);
          box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
        }

        .yajman-back-btn:hover .yajman-back-btn-icon {
          background: var(--primary-color);
          color: #FFFFFF;
          transform: translateX(-2px);
        }

        [data-theme="dark"] .yajman-view-btn {
          background: rgba(225, 29, 72, 0.14);
          border-color: rgba(225, 29, 72, 0.38);
          color: #FDA4AF;
        }

        [data-theme="dark"] .yajman-view-btn-icon {
          background: rgba(225, 29, 72, 0.24);
          color: #FDA4AF;
        }

        [data-theme="dark"] .yajman-back-btn {
          background: var(--bg-elevated);
          border-color: #334155;
          color: var(--text-primary);
        }

        [data-theme="dark"] .yajman-back-btn:hover {
          border-color: var(--primary-color);
          color: #FDA4AF;
          background: rgba(225, 29, 72, 0.14);
        }
      `}</style>
    </div>
  );
};

export default ManageYajman;
