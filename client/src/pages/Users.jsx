import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import axios from "axios";
import {
  Link,
  useNavigate
} from "react-router-dom";

import { API_BASE_URL } from "../config";

import {
  FiUsers,
  FiUser,
  FiMail,
  FiPhone,
  FiSearch,
  FiRefreshCw,
  FiCalendar,
  FiShield,
  FiCheckCircle,
  FiAlertCircle,
  FiXCircle,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiPower,
  FiLogOut,
  FiMenu,
  FiX,
  FiHome,
  FiBox,
  FiShoppingCart,
  FiDollarSign,
  FiBarChart2,
  FiSettings
} from "react-icons/fi";

// =====================================================
// CONFIGURATION
// =====================================================

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const PAGE_SIZE = 8;

const COLORS = {
  background: "#F8F7F4",
  dark: "#201F1B",
  gold: "#D9A85A"
};

// =====================================================
// HELPERS
// =====================================================

const getToken = () =>
  localStorage.getItem("authToken") ||
  localStorage.getItem("accessToken") ||
  localStorage.getItem("token");

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const getInitials = (firstName, lastName) => {
  return (
    `${firstName?.[0] || ""}${lastName?.[0] || ""}`
      .toUpperCase() || "SK"
  );
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Not available";
  }

  return parsed.toLocaleDateString("en-TZ", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const getErrorMessage = (error) => {
  return (
    error.response?.data?.error ||
    error.response?.data?.message ||
    error.message ||
    "Something went wrong."
  );
};

// IMPORTANT:
// Always normalize the status received from the database.
// Do not assume a missing status is active.

const normalizeStatus = (status) => {
  const normalized = String(status || "")
    .trim()
    .toLowerCase();

  if (normalized === "active") return "active";
  if (normalized === "inactive") return "inactive";

  return "unknown";
};

// =====================================================
// STATUS BADGE
// =====================================================

const StatusBadge = ({ status }) => {
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "unknown") {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-700">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        Unknown
      </span>
    );
  }

  const active = normalizedStatus === "active";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
        active
          ? "bg-emerald-100 text-emerald-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          active ? "bg-emerald-500" : "bg-red-500"
        }`}
      />

      {active ? "Active" : "Inactive"}
    </span>
  );
};

// =====================================================
// STAT CARD
// =====================================================

const StatCard = ({
  title,
  value,
  description,
  icon: Icon,
  color
}) => {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-stone-500">
            {title}
          </p>

          <h3 className="mt-2 text-3xl font-extrabold text-[#201F1B]">
            {value}
          </h3>

          <p className="mt-2 text-xs text-stone-400">
            {description}
          </p>
        </div>

        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl"
          style={{
            backgroundColor: `${color}18`,
            color
          }}
        >
          <Icon size={23} />
        </div>
      </div>
    </div>
  );
};

// =====================================================
// MAIN COMPONENT
// =====================================================

const Users = () => {
  const navigate = useNavigate();

  // ===================================================
  // AUTHENTICATION
  // ===================================================

  const [currentUser] = useState(getStoredUser);
  const [token] = useState(getToken);

  const ownerId = currentUser?.id;

  // ===================================================
  // STATES
  // ===================================================

  const [shopkeepers, setShopkeepers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [updatingId, setUpdatingId] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const [currentPage, setCurrentPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const [notification, setNotification] = useState(null);

  // ===================================================
  // NOTIFICATIONS
  // ===================================================

  const showNotification = useCallback((message, type = "success") => {
    setNotification({
      message,
      type
    });
  }, []);

  useEffect(() => {
    if (!notification) return;

    const timer = window.setTimeout(() => {
      setNotification(null);
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [notification]);

  // ===================================================
  // AUTH HEADERS
  // ===================================================

  const getHeaders = useCallback(() => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  }), [token]);

  // ===================================================
  // LOGOUT
  // ===================================================

  const handleLogout = useCallback(() => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login", {
      replace: true
    });
  }, [navigate]);

  // ===================================================
  // FETCH SHOPKEEPERS
  // GET /users/shopkeepers/:ownerId
  // ===================================================

  const fetchShopkeepers = useCallback(async (showLoader = true) => {
    if (!ownerId || !token) {
      setLoading(false);
      return;
    }

    if (showLoader) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const response = await axios.get(
        `${API_URL}/users/shopkeepers/${ownerId}`,
        {
          headers: getHeaders()
        }
      );

      const records =
        response.data?.shopkeepers ||
        response.data?.users ||
        [];

      if (!Array.isArray(records)) {
        throw new Error(
          "Invalid server response. Expected a shopkeepers array."
        );
      }

      const normalized = records
        .filter(user => user.role === "shopkeeper")
        .map(user => ({
          ...user,

          // Read the actual status returned by Sequelize.
          status: normalizeStatus(user.status)
        }));

      setShopkeepers(normalized);

      // Helpful debugging:
      console.log(
        "Shopkeepers received from database:",
        normalized.map(user => ({
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          databaseStatus: user.status
        }))
      );

    } catch (error) {
      console.error("Fetch shopkeepers error:", error);

      if (error.response?.status === 401) {
        showNotification(
          "Your session has expired. Please log in again.",
          "error"
        );

        handleLogout();
        return;
      }

      showNotification(
        getErrorMessage(error),
        "error"
      );

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [
    ownerId,
    token,
    getHeaders,
    showNotification,
    handleLogout
  ]);

  // ===================================================
  // AUTH CHECK + INITIAL FETCH
  // ===================================================

  useEffect(() => {
    if (
      !token ||
      !currentUser ||
      currentUser.role !== "owner"
    ) {
      navigate("/login", {
        replace: true
      });

      return;
    }

    fetchShopkeepers(true);

  }, [
    token,
    currentUser,
    navigate,
    fetchShopkeepers
  ]);

  // ===================================================
  // UPDATE SHOPKEEPER STATUS
  // PATCH /users/shopkeeper/:id/status
  // ===================================================

  const handleStatusChange = async (shopkeeper) => {
    if (updatingId !== null) return;

    const currentStatus = normalizeStatus(shopkeeper.status);

    if (
      currentStatus !== "active" &&
      currentStatus !== "inactive"
    ) {
      showNotification(
        "Shopkeeper status is missing. Check the backend GET route and refresh.",
        "error"
      );

      return;
    }

    const newStatus =
      currentStatus === "active"
        ? "inactive"
        : "active";

    const action =
      newStatus === "active"
        ? "activate"
        : "deactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${shopkeeper.firstName} ${shopkeeper.lastName}?`
    );

    if (!confirmed) return;

    setUpdatingId(shopkeeper.id);

    try {
      const response = await axios.patch(
        `${API_URL}/users/shopkeeper/${shopkeeper.id}/status`,
        {
          status: newStatus
        },
        {
          headers: getHeaders()
        }
      );

      const returnedStatus = normalizeStatus(
        response.data?.shopkeeper?.status
      );

      if (
        !response.data?.success ||
        returnedStatus !== newStatus
      ) {
        throw new Error(
          response.data?.message ||
          "The server did not confirm the status update."
        );
      }

      // Update local list only after server confirmation.
      setShopkeepers(previous =>
        previous.map(user =>
          String(user.id) === String(shopkeeper.id)
            ? {
                ...user,
                status: returnedStatus
              }
            : user
        )
      );

      setSelectedUser(previous => {
        if (
          previous &&
          String(previous.id) === String(shopkeeper.id)
        ) {
          return {
            ...previous,
            status: returnedStatus
          };
        }

        return previous;
      });

      showNotification(
        response.data?.message ||
          `Shopkeeper ${returnedStatus} successfully.`,
        "success"
      );

    } catch (error) {
      console.error("Update shopkeeper status:", error);

      showNotification(
        getErrorMessage(error),
        "error"
      );

    } finally {
      setUpdatingId(null);
    }
  };

  // ===================================================
  // STATISTICS
  // ===================================================

  const statistics = useMemo(() => {
    const total = shopkeepers.length;

    const active = shopkeepers.filter(
      user => user.status === "active"
    ).length;

    const inactive = shopkeepers.filter(
      user => user.status === "inactive"
    ).length;

    const unknown = shopkeepers.filter(
      user => user.status === "unknown"
    ).length;

    const now = new Date();

    const joinedThisMonth = shopkeepers.filter(user => {
      if (!user.createdAt) return false;

      const date = new Date(user.createdAt);

      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    }).length;

    return {
      total,
      active,
      inactive,
      unknown,
      joinedThisMonth
    };
  }, [shopkeepers]);

  // ===================================================
  // SEARCH + FILTER + SORT
  // ===================================================

  const filteredUsers = useMemo(() => {
    let result = [...shopkeepers];

    if (search.trim()) {
      const query = search.toLowerCase().trim();

      result = result.filter(user => {
        const fullName =
          `${user.firstName || ""} ${user.lastName || ""}`
            .toLowerCase();

        return (
          fullName.includes(query) ||
          (user.email || "").toLowerCase().includes(query) ||
          (user.phoneNumber || "").toLowerCase().includes(query)
        );
      });
    }

    if (statusFilter !== "all") {
      result = result.filter(
        user => user.status === statusFilter
      );
    }

    result.sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
        );
      }

      if (sortBy === "oldest") {
        return (
          new Date(a.createdAt || 0) -
          new Date(b.createdAt || 0)
        );
      }

      if (sortBy === "name") {
        return `${a.firstName} ${a.lastName}`.localeCompare(
          `${b.firstName} ${b.lastName}`
        );
      }

      return 0;
    });

    return result;
  }, [
    shopkeepers,
    search,
    statusFilter,
    sortBy
  ]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / PAGE_SIZE)
  );

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;

    return filteredUsers.slice(
      start,
      start + PAGE_SIZE
    );
  }, [filteredUsers, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, sortBy]);

  // ===================================================
  // DETAILS
  // ===================================================

  const openDetails = (user) => {
    setSelectedUser(user);
    setShowDetails(true);
  };

  // ===================================================
  // LOADING SCREEN
  // ===================================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4]">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-stone-200 border-t-[#D9A85A]" />

          <p className="mt-4 font-semibold text-stone-600">
            Loading shopkeepers...
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#201F1B]">

      {/* MOBILE OVERLAY */}

      {showMobileMenu && (
        <div
          onClick={() => setShowMobileMenu(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#201F1B] text-white transition-transform duration-300 ${
          showMobileMenu
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div>
            <h1 className="text-2xl font-black tracking-widest">
              BIE<span className="text-[#D9A85A]">.</span>STORE
            </h1>

            <p className="mt-1 text-[10px] tracking-[3px] text-stone-400">
              MANAGEMENT SYSTEM
            </p>
          </div>

          <button
            onClick={() => setShowMobileMenu(false)}
            className="rounded-lg p-2 hover:bg-white/10 lg:hidden"
          >
            <FiX size={21} />
          </button>
        </div>

        <div className="border-b border-white/10 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D9A85A] font-bold text-[#201F1B]">
              {getInitials(
                currentUser?.firstName,
                currentUser?.lastName
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate font-bold">
                {currentUser?.firstName} {currentUser?.lastName}
              </p>

              <p className="text-xs text-stone-400">
                Store Owner
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Main Menu
          </p>

          {[
            {
              name: "Dashboard",
              path: "/owner-dashboard",
              icon: FiHome
            },
            {
              name: "Products",
              path: "/owner/products",
              icon: FiBox
            },
            {
              name: "Sales",
              path: "/owner/sales",
              icon: FiShoppingCart
            },
            {
              name: "Expenses",
              path: "/owner/expenses",
              icon: FiDollarSign
            },
            {
              name: "Reports",
              path: "/owner/reports",
              icon: FiBarChart2
            },
            {
              name: "Shopkeepers",
              path: "/owner/users",
              icon: FiUsers,
              active: true
            }
          ].map(item => {
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setShowMobileMenu(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  item.active
                    ? "bg-[#D9A85A] text-[#201F1B] shadow-lg"
                    : "text-stone-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={19} />
                {item.name}
              </Link>
            );
          })}

          <p className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Account
          </p>

          <Link
            to="/owner/settings"
            onClick={() => setShowMobileMenu(false)}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10"
          >
            <FiSettings size={19} />
            Settings
          </Link>
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
          >
            <FiLogOut size={19} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="min-h-screen lg:ml-72">

        {/* HEADER */}

        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowMobileMenu(true)}
              className="rounded-lg p-2 hover:bg-stone-100 lg:hidden"
            >
              <FiMenu size={23} />
            </button>

            <div>
              <h2 className="text-lg font-extrabold md:text-xl">
                Shopkeeper Management
              </h2>

              <p className="hidden text-xs text-stone-500 sm:block">
                Manage your store team and account access.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchShopkeepers(false)}
              disabled={refreshing}
              title="Refresh"
              className="rounded-xl border border-stone-200 p-3 text-stone-600 transition hover:bg-stone-100 disabled:opacity-50"
            >
              <FiRefreshCw
                size={18}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <div className="hidden items-center gap-3 border-l border-stone-200 pl-4 sm:flex">
              <div className="text-right">
                <p className="text-sm font-bold">
                  {currentUser?.firstName}
                </p>

                <p className="text-xs text-stone-400">
                  Owner Account
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#201F1B] font-bold text-[#D9A85A]">
                {getInitials(
                  currentUser?.firstName,
                  currentUser?.lastName
                )}
              </div>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <div className="space-y-7 p-4 md:p-8">

          {/* PAGE INTRO */}

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
                <span>Dashboard</span>
                <span>/</span>
                <span className="text-[#D9A85A]">
                  Shopkeepers
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-black md:text-3xl">
                Your Shopkeepers
              </h1>

              <p className="mt-2 text-sm text-stone-500">
                View, manage and control shopkeeper accounts.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#D9A85A]/30 bg-[#D9A85A]/10 px-4 py-3">
              <FiShield className="text-[#B17D2E]" />

              <span className="text-xs font-bold text-[#805A25]">
                Owner Account Control
              </span>
            </div>
          </div>

          {/* STATISTICS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Shopkeepers"
              value={statistics.total}
              description="All registered shopkeepers"
              icon={FiUsers}
              color="#D9A85A"
            />

            <StatCard
              title="Active Accounts"
              value={statistics.active}
              description="Can access the system"
              icon={FiCheckCircle}
              color="#10B981"
            />

            <StatCard
              title="Inactive Accounts"
              value={statistics.inactive}
              description="Login access disabled"
              icon={FiXCircle}
              color="#EF4444"
            />

            <StatCard
              title="Joined This Month"
              value={statistics.joinedThisMonth}
              description="Recently registered"
              icon={FiCalendar}
              color="#6366F1"
            />
          </div>

          {/* UNKNOWN STATUS WARNING */}

          {statistics.unknown > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <FiAlertCircle className="mt-0.5 shrink-0 text-amber-600" />

              <div>
                <p className="font-bold text-amber-800">
                  Some account statuses are missing
                </p>

                <p className="mt-1 text-sm text-amber-700">
                  {statistics.unknown} account(s) did not return a valid
                  status from the server. Check that your GET route
                  includes the status column.
                </p>
              </div>
            </div>
          )}

          {/* MANAGEMENT TABLE */}

          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">

            {/* SECTION HEADER */}

            <div className="flex flex-col justify-between gap-4 border-b border-stone-100 p-5 md:flex-row md:items-center">
              <div>
                <h3 className="text-lg font-extrabold">
                  Shopkeeper Accounts
                </h3>

                <p className="mt-1 text-xs text-stone-400">
                  {filteredUsers.length} shopkeeper(s) found
                </p>
              </div>

              <button
                onClick={() => fetchShopkeepers(false)}
                disabled={refreshing}
                className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-50"
              >
                <FiRefreshCw
                  className={refreshing ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>

            {/* SEARCH + FILTER */}

            <div className="grid grid-cols-1 gap-3 border-b border-stone-100 p-5 md:grid-cols-3">
              <div className="relative">
                <FiSearch
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={18}
                />

                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search name, email or phone..."
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                />
              </div>

              <div className="relative">
                <FiFilter
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={17}
                />

                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#D9A85A]"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              <div>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-4 py-3 text-sm outline-none focus:border-[#D9A85A]"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="name">Name A-Z</option>
                </select>
              </div>
            </div>

            {/* DESKTOP TABLE */}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#F8F7F4]">
                  <tr className="text-xs uppercase tracking-wider text-stone-500">
                    <th className="px-6 py-4">Shopkeeper</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Joined Date</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-stone-100">
                  {paginatedUsers.map(user => (
                    <tr
                      key={user.id}
                      className="transition hover:bg-[#F8F7F4]/70"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#201F1B] text-sm font-bold text-[#D9A85A]">
                            {getInitials(
                              user.firstName,
                              user.lastName
                            )}
                          </div>

                          <div>
                            <p className="font-bold text-[#201F1B]">
                              {user.firstName} {user.lastName}
                            </p>

                            <p className="mt-1 text-xs text-stone-400">
                              ID: #{user.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <p className="flex items-center gap-2 text-sm text-stone-600">
                          <FiMail className="text-stone-400" />
                          {user.email}
                        </p>

                        <p className="mt-2 flex items-center gap-2 text-xs text-stone-400">
                          <FiPhone />
                          {user.phoneNumber}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <span className="text-sm text-stone-600">
                          {formatDate(user.createdAt)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge status={user.status} />
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openDetails(user)}
                            title="View details"
                            className="rounded-lg border border-stone-200 p-2.5 text-stone-500 transition hover:border-[#D9A85A] hover:text-[#B17D2E]"
                          >
                            <FiEye size={17} />
                          </button>

                          <button
                            onClick={() => handleStatusChange(user)}
                            disabled={
                              updatingId === user.id ||
                              user.status === "unknown"
                            }
                            className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              user.status === "active"
                                ? "bg-red-50 text-red-600 hover:bg-red-100"
                                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {updatingId === user.id ? (
                              <FiRefreshCw className="animate-spin" />
                            ) : (
                              <FiPower />
                            )}

                            {updatingId === user.id
                              ? "Updating..."
                              : user.status === "active"
                                ? "Deactivate"
                                : user.status === "inactive"
                                  ? "Activate"
                                  : "Unavailable"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}

            <div className="space-y-3 p-4 lg:hidden">
              {paginatedUsers.map(user => (
                <div
                  key={user.id}
                  className="rounded-xl border border-stone-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#201F1B] font-bold text-[#D9A85A]">
                        {getInitials(
                          user.firstName,
                          user.lastName
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate font-bold">
                          {user.firstName} {user.lastName}
                        </p>

                        <p className="mt-1 truncate text-xs text-stone-400">
                          #{user.id}
                        </p>
                      </div>
                    </div>

                    <StatusBadge status={user.status} />
                  </div>

                  <div className="mt-4 space-y-2 border-t border-stone-100 pt-3">
                    <p className="flex items-center gap-2 break-all text-xs text-stone-500">
                      <FiMail className="shrink-0" />
                      {user.email}
                    </p>

                    <p className="flex items-center gap-2 text-xs text-stone-500">
                      <FiPhone />
                      {user.phoneNumber}
                    </p>

                    <p className="flex items-center gap-2 text-xs text-stone-500">
                      <FiCalendar />
                      Joined: {formatDate(user.createdAt)}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => openDetails(user)}
                      className="flex items-center justify-center gap-2 rounded-lg border border-stone-200 py-2.5 text-xs font-bold text-stone-600"
                    >
                      <FiEye />
                      Details
                    </button>

                    <button
                      onClick={() => handleStatusChange(user)}
                      disabled={
                        updatingId === user.id ||
                        user.status === "unknown"
                      }
                      className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold disabled:opacity-50 ${
                        user.status === "active"
                          ? "bg-red-50 text-red-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {updatingId === user.id ? (
                        <FiRefreshCw className="animate-spin" />
                      ) : (
                        <FiPower />
                      )}

                      {user.status === "active"
                        ? "Deactivate"
                        : user.status === "inactive"
                          ? "Activate"
                          : "Unavailable"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* EMPTY STATE */}

            {filteredUsers.length === 0 && (
              <div className="px-5 py-16 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-stone-100 text-stone-400">
                  <FiUsers size={28} />
                </div>

                <h3 className="mt-4 font-bold">
                  No shopkeepers found
                </h3>

                <p className="mt-2 text-sm text-stone-400">
                  {search || statusFilter !== "all"
                    ? "Try changing your search or filters."
                    : "You haven't registered any shopkeepers yet."}
                </p>

                {(search || statusFilter !== "all") && (
                  <button
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                    className="mt-4 rounded-lg bg-[#201F1B] px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            )}

            {/* PAGINATION */}

            {filteredUsers.length > 0 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-stone-100 px-5 py-4 sm:flex-row">
                <p className="text-xs text-stone-500">
                  Showing{" "}
                  {(currentPage - 1) * PAGE_SIZE + 1}
                  {" - "}
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredUsers.length
                  )}
                  {" of "}
                  {filteredUsers.length} shopkeepers
                </p>

                <div className="flex items-center gap-2">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(p => p - 1)}
                    className="rounded-lg border border-stone-200 p-2 disabled:opacity-30"
                  >
                    <FiChevronLeft />
                  </button>

                  <span className="px-3 text-sm font-bold">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(p => p + 1)}
                    className="rounded-lg border border-stone-200 p-2 disabled:opacity-30"
                  >
                    <FiChevronRight />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* ACCOUNT ACCESS INFORMATION */}

          <div className="rounded-2xl border border-[#D9A85A]/30 bg-[#D9A85A]/10 p-5">
            <div className="flex items-start gap-3">
              <FiShield
                className="mt-1 shrink-0 text-[#B17D2E]"
                size={22}
              />

              <div>
                <h3 className="font-bold text-[#201F1B]">
                  Account Access Management
                </h3>

                <p className="mt-2 text-sm leading-6 text-stone-600">
                  Deactivating a shopkeeper prevents them from
                  logging into DukaFasta, provided your backend
                  checks the account status during login.
                  Their account details and existing sales
                  records remain saved. You can activate the
                  account again whenever you need.
                </p>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* DETAILS MODAL */}

      {showDetails && selectedUser && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowDetails(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#201F1B] p-5 text-white">
              <div>
                <h3 className="text-lg font-bold">
                  Shopkeeper Details
                </h3>

                <p className="mt-1 text-xs text-stone-400">
                  Account information
                </p>
              </div>

              <button
                onClick={() => setShowDetails(false)}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <FiX size={21} />
              </button>
            </div>

            <div className="p-6">
              <div className="flex flex-col items-center border-b border-stone-100 pb-6">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#201F1B] text-2xl font-black text-[#D9A85A]">
                  {getInitials(
                    selectedUser.firstName,
                    selectedUser.lastName
                  )}
                </div>

                <h3 className="mt-4 text-xl font-extrabold">
                  {selectedUser.firstName} {selectedUser.lastName}
                </h3>

                <p className="mt-1 text-sm text-stone-400">
                  Shopkeeper #{selectedUser.id}
                </p>

                <div className="mt-3">
                  <StatusBadge status={selectedUser.status} />
                </div>
              </div>

              <div className="space-y-4 py-5">
                {[
                  {
                    label: "First Name",
                    value: selectedUser.firstName,
                    icon: FiUser
                  },
                  {
                    label: "Last Name",
                    value: selectedUser.lastName,
                    icon: FiUser
                  },
                  {
                    label: "Email Address",
                    value: selectedUser.email,
                    icon: FiMail
                  },
                  {
                    label: "Phone Number",
                    value: selectedUser.phoneNumber,
                    icon: FiPhone
                  },
                  {
                    label: "Role",
                    value: selectedUser.role,
                    icon: FiShield
                  },
                  {
                    label: "Registration Date",
                    value: formatDate(selectedUser.createdAt),
                    icon: FiCalendar
                  }
                ].map(item => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 text-stone-400">
                        <Icon size={17} />
                        <span className="text-xs">
                          {item.label}
                        </span>
                      </div>

                      <span className="break-all text-right text-sm font-semibold text-[#201F1B]">
                        {item.value || "Not available"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShowDetails(false)}
                  className="rounded-xl border border-stone-200 py-3 text-sm font-bold text-stone-600 hover:bg-stone-50"
                >
                  Close
                </button>

                <button
                  onClick={() => handleStatusChange(selectedUser)}
                  disabled={
                    updatingId === selectedUser.id ||
                    selectedUser.status === "unknown"
                  }
                  className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-50 ${
                    selectedUser.status === "active"
                      ? "bg-red-500 text-white hover:bg-red-600"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  <FiPower />

                  {updatingId === selectedUser.id
                    ? "Updating..."
                    : selectedUser.status === "active"
                      ? "Deactivate"
                      : selectedUser.status === "inactive"
                        ? "Activate"
                        : "Unavailable"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATION */}

      {notification && (
        <div className="fixed bottom-5 right-5 z-[100] w-[calc(100%-40px)] max-w-sm">
          <div
            className={`flex items-center gap-3 rounded-xl p-4 text-white shadow-xl ${
              notification.type === "success"
                ? "bg-emerald-600"
                : "bg-red-600"
            }`}
          >
            {notification.type === "success" ? (
              <FiCheckCircle size={21} />
            ) : (
              <FiAlertCircle size={21} />
            )}

            <p className="flex-1 text-sm font-semibold">
              {notification.message}
            </p>

            <button
              onClick={() => setNotification(null)}
              className="rounded-lg p-1 hover:bg-white/10"
            >
              <FiX />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default Users;