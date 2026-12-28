
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
  useLocation,
} from "react-router-dom";

import axios from "axios";
import { API_BASE_URL } from "../config";

import {
  FiHome,
  FiShoppingCart,
  FiBox,
  FiUsers,
  FiHelpCircle,
  FiLogOut,
  FiMenu,
  FiX,
  FiPlus,
  FiSearch,
  FiRefreshCw,
  FiEdit2,
  FiTrash2,
  FiDollarSign,
  FiTrendingDown,
  FiCalendar,
  FiCreditCard,
  FiFilter,
  FiDownload,
  FiAlertCircle,
  FiCheckCircle,
  FiFileText,
  FiChevronLeft,
  FiChevronRight,
  FiShoppingBag,
  FiPieChart,
} from "react-icons/fi";

// =====================================================
// CONSTANTS
// =====================================================

const PAGE_SIZE = 8;

const CATEGORIES = [
  "Rent",
  "Transport",
  "Electricity",
  "Water",
  "Internet",
  "Salaries",
  "Stock Transportation",
  "Maintenance",
  "Marketing",
  "Packaging",
  "Food",
  "Other",
];

const PAYMENT_METHODS = [
  "Cash",
  "M-Pesa",
  "Tigo Pesa",
  "Airtel Money",
  "Bank Transfer",
  "Other",
];

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const getToday = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const EMPTY_FORM = {
  title: "",
  category: "Other",
  amount: "",
  paymentMethod: "Cash",
  expenseDate: getToday(),
  description: "",
};

// =====================================================
// HELPERS
// =====================================================

const getExpenseId = (expense) =>
  expense?.id ??
  expense?.expenseId ??
  expense?._id;

const getExpenseName = (expense) =>
  expense?.title ||
  expense?.expenseName ||
  "Unnamed Expense";

const getExpenseDate = (date) => {
  if (!date) return "";

  return String(date).split("T")[0].split(" ")[0];
};

const getMonth = (date) => {
  const value = getExpenseDate(date);

  return value ? value.slice(0, 7) : "";
};

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDate = (date) => {
  if (!date) return "N/A";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "N/A";
  }

  return parsed.toLocaleDateString("en-TZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const normalizeExpenses = (data) => {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.expenses)) {
    return data.expenses;
  }

  if (Array.isArray(data?.data?.expenses)) {
    return data.data.expenses;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
};

const getStoredUser = () => {
  try {
    return JSON.parse(
      localStorage.getItem("user") || "null"
    );
  } catch {
    return null;
  }
};

const getStoredToken = () => {
  const user = getStoredUser();

  return (
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token") ||
    user?.authToken ||
    user?.accessToken ||
    user?.token ||
    ""
  );
};

// =====================================================
// MAIN EXPENSES COMPONENT
// =====================================================

const Expenses = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // ===================================================
  // AUTHENTICATION
  // ===================================================

  const [userData, setUserData] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const getToken = useCallback(() => {
    return getStoredToken();
  }, []);

  const clearUserData = useCallback(() => {
    [
      "authToken",
      "accessToken",
      "token",
      "user",
      "userId",
      "firstName",
      "lastName",
      "email",
      "userType",
    ].forEach((key) => {
      localStorage.removeItem(key);
    });

    setUserData(null);
  }, []);

  useEffect(() => {
    const token = getToken();
    const savedUser = getStoredUser();

    if (!token || !savedUser) {
      setAuthLoading(false);
      navigate("/login", { replace: true });
      return;
    }

    const role = String(
      savedUser.role ||
      savedUser.userType ||
      ""
    ).trim().toLowerCase();

    if (role !== "owner") {
      setAuthLoading(false);
      navigate("/login", { replace: true });
      return;
    }

    setUserData({
      ...savedUser,

      firstName:
        savedUser.firstName ||
        localStorage.getItem("firstName") ||
        "",

      lastName:
        savedUser.lastName ||
        localStorage.getItem("lastName") ||
        "",

      email:
        savedUser.email ||
        localStorage.getItem("email") ||
        "",

      userType: role,

      id:
        savedUser.id ||
        savedUser.userId ||
        localStorage.getItem("userId") ||
        "",
    });

    setAuthLoading(false);
  }, [getToken, navigate]);

  // ===================================================
  // USER INFORMATION
  // ===================================================

  const getUserFullName = () => {
    if (!userData) return "";

    return [
      userData.firstName,
      userData.lastName,
    ]
      .filter(Boolean)
      .join(" ");
  };

  const getUserDisplayName = () =>
    getUserFullName() ||
    userData?.businessName ||
    userData?.email?.split("@")[0] ||
    "Admin";

  const getUserRole = () => {
    const role = String(
      userData?.userType ||
      userData?.role ||
      "owner"
    ).toLowerCase();

    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  const getUserInitials = () => {
    const name = getUserFullName();

    if (name) {
      return name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .substring(0, 2)
        .toUpperCase();
    }

    return userData?.email?.[0]?.toUpperCase() || "B";
  };

  // ===================================================
  // EXPENSE STATES
  // ===================================================

  const [expenses, setExpenses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showModal, setShowModal] = useState(false);

  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");

  const [currentPage, setCurrentPage] = useState(1);

  const [notification, setNotification] = useState(null);

  const today = getToday();
  const thisMonth = getMonth(today);

  // ===================================================
  // API HEADERS
  // ===================================================

  const getHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    }),
    [getToken]
  );

  // ===================================================
  // NOTIFICATIONS
  // ===================================================

  const notify = useCallback(
    (message, type = "success") => {
      setNotification({
        message,
        type,
      });
    },
    []
  );

  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(() => {
      setNotification(null);
    }, 3500);

    return () => clearTimeout(timer);
  }, [notification]);

  // ===================================================
  // FETCH EXPENSES
  // ===================================================

  const fetchExpenses = useCallback(async () => {
    if (!getToken()) return;

    try {
      setLoading(true);

      const response = await axios.get(
        `${API_URL}/expenses`,
        {
          headers: getHeaders(),
        }
      );

      const records = normalizeExpenses(response.data);

      setExpenses(
        records.filter(
          (expense) => expense && getExpenseId(expense) != null
        )
      );

    } catch (error) {
      console.error("Fetching expenses failed:", error);

      if (error.response?.status === 401) {
        notify(
          "Your session has expired. Please log in again.",
          "error"
        );

        clearUserData();
        navigate("/login", { replace: true });

        return;
      }

      if (error.response?.status === 403) {
        notify(
          "You are not authorized to access expenses.",
          "error"
        );

        return;
      }

      notify(
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to load expenses. Check your API connection.",
        "error"
      );

    } finally {
      setLoading(false);
    }
  }, [
    getToken,
    getHeaders,
    notify,
    clearUserData,
    navigate,
  ]);

  useEffect(() => {
    if (userData) {
      fetchExpenses();
    }
  }, [userData, fetchExpenses]);

  // ===================================================
  // OPEN ADD EXPENSE MODAL
  // ===================================================

  const openAddModal = () => {
    setEditingExpense(null);

    setForm({
      ...EMPTY_FORM,
      expenseDate: getToday(),
    });

    setShowModal(true);
  };

  // ===================================================
  // OPEN EDIT EXPENSE MODAL
  // ===================================================

  const openEditModal = (expense) => {
    setEditingExpense(expense);

    setForm({
      title: expense.title || expense.expenseName || "",
      category: expense.category || "Other",
      amount: expense.amount ?? "",
      paymentMethod: expense.paymentMethod || "Cash",

      expenseDate:
        getExpenseDate(expense.expenseDate) || getToday(),

      description: expense.description || "",
    });

    setShowModal(true);
  };

  // ===================================================
  // FORM CHANGE
  // ===================================================

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ===================================================
  // CLOSE MODAL
  // ===================================================

  const closeModal = () => {
    if (saving) return;

    setShowModal(false);
    setEditingExpense(null);
    setForm({
      ...EMPTY_FORM,
      expenseDate: getToday(),
    });
  };

  // ===================================================
  // SAVE / UPDATE EXPENSE
  // ===================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.title.trim()) {
      notify("Please enter the expense name.", "error");
      return;
    }

    if (
      !form.amount ||
      !Number.isFinite(Number(form.amount)) ||
      Number(form.amount) <= 0
    ) {
      notify("Please enter a valid expense amount.", "error");
      return;
    }

    if (!form.expenseDate) {
      notify("Please select the expense date.", "error");
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category,
      amount: Number(form.amount),
      paymentMethod: form.paymentMethod,
      expenseDate: form.expenseDate,
      description: form.description.trim(),
    };

    try {
      setSaving(true);

      if (editingExpense) {
        const expenseId = getExpenseId(editingExpense);

        if (!expenseId) {
          notify(
            "Expense ID is missing. Cannot update this record.",
            "error"
          );
          return;
        }

        await axios.put(
          `${API_URL}/expenses/${expenseId}`,
          payload,
          {
            headers: getHeaders(),
          }
        );

        notify("Expense updated successfully!");

      } else {
        await axios.post(
          `${API_URL}/expenses`,
          payload,
          {
            headers: getHeaders(),
          }
        );

        notify("Expense recorded successfully!");
      }

      setShowModal(false);
      setEditingExpense(null);

      setForm({
        ...EMPTY_FORM,
        expenseDate: getToday(),
      });

      await fetchExpenses();

    } catch (error) {
      console.error("Saving expense failed:", error);

      notify(
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Unable to save expense.",
        "error"
      );

    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // DELETE EXPENSE
  // ===================================================

  const handleDelete = async () => {
    if (!deleteTarget) return;

    const expenseId = getExpenseId(deleteTarget);

    if (!expenseId) {
      notify(
        "Expense ID is missing. Cannot delete this record.",
        "error"
      );
      return;
    }

    try {
      setDeleting(true);

      await axios.delete(
        `${API_URL}/expenses/${expenseId}`,
        {
          headers: getHeaders(),
        }
      );

      notify("Expense deleted successfully!");

      setDeleteTarget(null);

      await fetchExpenses();

    } catch (error) {
      console.error("Deleting expense failed:", error);

      notify(
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete expense.",
        "error"
      );

    } finally {
      setDeleting(false);
    }
  };

  // ===================================================
  // EXPENSE ANALYTICS
  // ===================================================

  const analytics = useMemo(() => {
    const total = expenses.reduce(
      (sum, item) =>
        sum + Number(item.amount || 0),
      0
    );

    const todayTotal = expenses
      .filter(
        (item) =>
          getExpenseDate(item.expenseDate) === today
      )
      .reduce(
        (sum, item) =>
          sum + Number(item.amount || 0),
        0
      );

    const monthlyTotal = expenses
      .filter(
        (item) =>
          getMonth(item.expenseDate) === thisMonth
      )
      .reduce(
        (sum, item) =>
          sum + Number(item.amount || 0),
        0
      );

    return {
      total,
      todayTotal,
      monthlyTotal,
      count: expenses.length,
    };
  }, [expenses, today, thisMonth]);

  // ===================================================
  // CATEGORY ANALYTICS
  // ===================================================

  const categoryAnalytics = useMemo(() => {
    const groups = {};

    expenses.forEach((expense) => {
      const category = expense.category || "Other";

      groups[category] =
        (groups[category] || 0) +
        Number(expense.amount || 0);
    });

    return Object.entries(groups)
      .map(([category, amount]) => ({
        category,
        amount,

        percentage: analytics.total
          ? (amount / analytics.total) * 100
          : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

  }, [expenses, analytics.total]);

  // ===================================================
  // SEARCH AND FILTER
  // ===================================================

  const filteredExpenses = useMemo(() => {
    const searchValue = search.toLowerCase().trim();

    return expenses
      .filter((expense) => {
        const title = getExpenseName(expense).toLowerCase();

        const description = String(
          expense.description || ""
        ).toLowerCase();

        const matchesSearch =
          title.includes(searchValue) ||
          description.includes(searchValue);

        const matchesCategory =
          categoryFilter === "All" ||
          expense.category === categoryFilter;

        const expenseDate = getExpenseDate(
          expense.expenseDate
        );

        let matchesDate = true;

        if (dateFilter === "Today") {
          matchesDate = expenseDate === today;
        }

        if (dateFilter === "This Month") {
          matchesDate =
            getMonth(expense.expenseDate) === thisMonth;
        }

        if (dateFilter === "This Year") {
          matchesDate = expenseDate.startsWith(
            String(new Date().getFullYear())
          );
        }

        return (
          matchesSearch &&
          matchesCategory &&
          matchesDate
        );
      })
      .sort(
        (a, b) =>
          new Date(b.expenseDate) -
          new Date(a.expenseDate)
      );

  }, [
    expenses,
    search,
    categoryFilter,
    dateFilter,
    today,
    thisMonth,
  ]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredExpenses.length / PAGE_SIZE)
  );

  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;

    return filteredExpenses.slice(
      start,
      start + PAGE_SIZE
    );
  }, [filteredExpenses, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, dateFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ===================================================
  // CSV EXPORT
  // ===================================================

  const exportCSV = () => {
    if (!filteredExpenses.length) {
      notify("No expenses available to export.", "error");
      return;
    }

    const headers = [
      "Expense Name",
      "Category",
      "Amount",
      "Payment Method",
      "Date",
      "Description",
    ];

    const rows = filteredExpenses.map((item) => [
      getExpenseName(item),
      item.category || "",
      item.amount || 0,
      item.paymentMethod || "",
      getExpenseDate(item.expenseDate),
      item.description || "",
    ]);

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row.map(escapeCSV).join(",")
      )
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `BIE-STORE-Expenses-${today}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    notify("Expense report exported successfully!");
  };

  // ===================================================
  // NAVIGATION
  // ===================================================

  const menuItems = [
    {
      icon: FiHome,
      label: "Dashboard",
      path: "/owner-dashboard",
    },
    {
      icon: FiBox,
      label: "Products",
      path: "/products",
    },
    {
      icon: FiUsers,
      label: "Shopkeepers",
      path: "/owner/users",
    },
    {
      icon: FiHelpCircle,
      label: "Help & Support",
      path: "/help",
    },
  ];

  const handleNavigation = (path) => {
    if (!getToken()) {
      navigate("/login", { replace: true });
      return;
    }

    navigate(path);
    setSidebarOpen(false);
  };

  const handleLogout = () => {
    clearUserData();

    navigate("/login", {
      replace: true,
    });
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("All");
    setDateFilter("All");
    setCurrentPage(1);
  };

  // ===================================================
  // LOADING SCREEN
  // ===================================================

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#27251F] border-t-transparent rounded-full animate-spin mx-auto" />

          <p className="mt-4 text-sm font-semibold text-gray-700">
            Preparing BIE STORE...
          </p>
        </div>
      </div>
    );
  }

  if (!userData) return null;

  // ===================================================
  // MAIN PAGE
  // ===================================================

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27251F]">

      {/* =================================================
          NOTIFICATION
      ================================================= */}

      {notification && (
        <div
          className={`fixed top-5 right-5 z-[100] max-w-sm p-4 rounded-xl shadow-xl flex items-center gap-3 ${
            notification.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-red-600 text-white"
          }`}
        >
          {notification.type === "success" ? (
            <FiCheckCircle size={20} />
          ) : (
            <FiAlertCircle size={20} />
          )}

          <p className="text-sm font-medium flex-1">
            {notification.message}
          </p>

          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="Close notification"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* =================================================
          MOBILE OVERLAY
      ================================================= */}

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex min-h-screen">

        {/* =================================================
            SIDEBAR
        ================================================= */}

        <aside
          className={`
            fixed inset-y-0 left-0 z-50 w-[270px]
            bg-[#201F1B] text-white
            flex flex-col
            transform transition-transform duration-300
            lg:translate-x-0 lg:static lg:shrink-0
            ${
              sidebarOpen
                ? "translate-x-0"
                : "-translate-x-full"
            }
          `}
        >

          {/* LOGO */}

          <div className="px-7 pt-8 pb-7 border-b border-white/10 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-black tracking-[0.18em]">
                BIE<span className="text-[#D9A85A]">.</span>
              </h1>

              <p className="text-[10px] text-gray-400 tracking-[0.25em] mt-1 uppercase">
                Store management
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 text-gray-300 hover:text-white"
              aria-label="Close menu"
            >
              <FiX size={22} />
            </button>
          </div>

          {/* PROFILE */}

          <div className="mx-5 mt-7 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-3">

              <div className="w-11 h-11 rounded-full bg-[#D9A85A] text-[#201F1B] flex items-center justify-center font-black">
                {getUserInitials()}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold truncate">
                  {getUserDisplayName()}
                </p>

                <p className="text-xs text-gray-400 mt-1">
                  {getUserRole()}
                </p>
              </div>

            </div>
          </div>

          {/* NAVIGATION */}

          <nav className="px-4 mt-8 flex-1 space-y-2">

            <p className="px-4 mb-3 text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold">
              Main menu
            </p>

            {menuItems.map((item) => {
              const Icon = item.icon;

              const active =
                location.pathname === item.path ||
                (
                  item.path === "/products" &&
                  location.pathname.startsWith("/products")
                ) ||
                (
                  item.path === "/expenses" &&
                  location.pathname.startsWith("/expenses")
                );

              return (
                <button
                  type="button"
                  key={item.path}
                  onClick={() => handleNavigation(item.path)}
                  className={`
                    w-full flex items-center gap-4 px-4 py-3.5
                    rounded-xl text-sm font-medium transition-all
                    ${
                      active
                        ? "bg-[#D9A85A] text-[#201F1B] shadow-lg"
                        : "text-gray-400 hover:text-white hover:bg-white/5"
                    }
                  `}
                >
                  <Icon size={19} />

                  <span>{item.label}</span>

                  {active && (
                    <FiChevronRight className="ml-auto" />
                  )}
                </button>
              );
            })}

          </nav>

          {/* SIDEBAR FOOTER */}

          <div className="p-5 border-t border-white/10">

            <div className="flex items-center gap-3 text-gray-400 text-sm">

              <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center">
                <FiShoppingBag size={17} />
              </div>

              <div>
                <p className="text-white text-xs font-bold">
                  BIE STORE
                </p>

                <p className="text-[10px] mt-1">
                  Business management
                </p>
              </div>

            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-300 hover:bg-red-500/10 text-sm"
            >
              <FiLogOut size={18} />
              Sign out
            </button>

          </div>

        </aside>

        {/* =================================================
            MAIN CONTENT
        ================================================= */}

        <div className="flex-1 min-w-0">

          {/* TOP NAVIGATION */}

          <header className="bg-white border-b border-gray-200 px-5 sm:px-8 py-5">

            <div className="flex items-center justify-between gap-4">

              <div className="flex items-center gap-4">

                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
                  aria-label="Open menu"
                >
                  <FiMenu size={23} />
                </button>

                <div>

                  <div className="hidden sm:flex items-center gap-2 text-xs text-gray-400 mb-2">
                    <span>Dashboard</span>

                    <FiChevronRight />

                    <span className="text-[#B88A45] font-semibold">
                      Expenses
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                    Expense Management
                  </h2>

                </div>

              </div>

              <div className="flex items-center gap-3">

                <div className="hidden md:block text-right">
                  <p className="text-sm font-bold">
                    {getUserDisplayName()}
                  </p>

                  <p className="text-xs text-gray-400">
                    {getUserRole()}
                  </p>
                </div>

                <div className="w-10 h-10 rounded-full bg-[#27251F] text-white flex items-center justify-center font-bold">
                  {getUserInitials()}
                </div>

              </div>

            </div>

          </header>

          {/* =================================================
              PAGE BODY
          ================================================= */}

          <main className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">

            {/* PAGE INTRODUCTION */}

            <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 mb-8">

              <div>

                <p className="text-xs uppercase tracking-[0.25em] font-bold text-[#B88A45] mb-3">
                  BIE STORE / FINANCIAL MANAGEMENT
                </p>

             

                <p className="text-sm text-gray-500 mt-3 max-w-xl">
                  Record, track and analyse your business
                  expenditure from one simple workspace.
                </p>

                <div className="flex items-center gap-2 text-xs text-gray-400 mt-4">
                  <FiCalendar />

                  {new Date().toLocaleDateString("en-TZ", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </div>

              </div>

              <div className="flex flex-wrap items-center gap-3">

                {/* <button
                  type="button"
                  onClick={fetchExpenses}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold disabled:opacity-50"
                >
                  <FiRefreshCw
                    className={loading ? "animate-spin" : ""}
                  />

                  Refresh
                </button> */}
{/* 
                <button
                  type="button"
                  onClick={exportCSV}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold"
                >
                  <FiDownload />

                  Export CSV
                </button> */}

                <button
                  type="button"
                  onClick={openAddModal}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#27251F] text-white hover:bg-[#403D35] text-sm font-bold shadow-lg transition"
                >
                  <FiPlus size={18} />

                  Add Expense
                </button>

              </div>

            </section>

            {/* =================================================
                STATISTICS
            ================================================= */}

            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">

              <StatCard
                title="Total Expenses"
                value={formatMoney(analytics.total)}
                description="All recorded expenses"
                icon={<FiDollarSign />}
                iconBg="bg-amber-100"
                iconColor="text-amber-700"
              />

              <StatCard
                title="This Month"
                value={formatMoney(analytics.monthlyTotal)}
                description="Current month spending"
                icon={<FiTrendingDown />}
                iconBg="bg-red-100"
                iconColor="text-red-600"
              />

              <StatCard
                title="Today's Expenses"
                value={formatMoney(analytics.todayTotal)}
                description="Expenses recorded today"
                icon={<FiCalendar />}
                iconBg="bg-blue-100"
                iconColor="text-blue-600"
              />

              <StatCard
                title="Transactions"
                value={analytics.count.toLocaleString("en-TZ")}
                description="Total expense records"
                icon={<FiFileText />}
                iconBg="bg-purple-100"
                iconColor="text-purple-600"
              />

            </section>

            {/* =================================================
                ANALYTICS
            ================================================= */}

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-8">

              {/* CATEGORY BREAKDOWN */}

              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-sm">

                <div className="flex justify-between items-center mb-7">

                  <div>
                    <h2 className="font-black text-lg">
                      Expense Breakdown
                    </h2>

                    <p className="text-xs text-gray-400 mt-1">
                      Spending distribution by category
                    </p>
                  </div>

                  <div className="w-11 h-11 rounded-xl bg-red-50 text-red-500 flex items-center justify-center">
                    <FiPieChart size={22} />
                  </div>

                </div>

                {categoryAnalytics.length === 0 ? (

                  <div className="py-12 text-center">
                    <FiPieChart
                      size={32}
                      className="mx-auto text-gray-300"
                    />

                    <p className="text-sm text-gray-400 mt-3">
                      No expense analytics available.
                    </p>
                  </div>

                ) : (

                  <div className="space-y-6">

                    {categoryAnalytics.slice(0, 6).map((item) => (

                      <div key={item.category}>

                        <div className="flex justify-between gap-3 text-sm mb-2">

                          <span className="font-semibold text-gray-700">
                            {item.category}
                          </span>

                          <span className="font-bold text-[#27251F]">
                            {formatMoney(item.amount)}
                          </span>

                        </div>

                        <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">

                          <div
                            className="h-full bg-[#D9A85A] rounded-full transition-all duration-500"
                            style={{
                              width: `${item.percentage}%`,
                            }}
                          />

                        </div>

                        <p className="text-[11px] text-gray-400 mt-2">
                          {item.percentage.toFixed(1)}% of total expenses
                        </p>

                      </div>

                    ))}

                  </div>

                )}

              </div>

              {/* SPENDING SUMMARY */}

              <div className="bg-[#201F1B] rounded-2xl p-6 text-white shadow-sm">

                <div className="flex justify-between items-center">

                  <div>
                    <p className="text-sm text-gray-300">
                      Business Spending
                    </p>

                    <h2 className="text-2xl font-black mt-3">
                      {formatMoney(analytics.monthlyTotal)}
                    </h2>

                    <p className="text-xs text-gray-400 mt-2">
                      Current month
                    </p>
                  </div>

                  <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
                    <FiCreditCard
                      size={24}
                      className="text-[#D9A85A]"
                    />
                  </div>

                </div>

                <div className="border-t border-white/10 my-6" />

                <div className="flex justify-between text-sm mb-5">
                  <span className="text-gray-400">
                    Total records
                  </span>

                  <span className="font-bold">
                    {analytics.count}
                  </span>
                </div>

                <div className="flex justify-between text-sm mb-5">
                  <span className="text-gray-400">
                    Categories used
                  </span>

                  <span className="font-bold">
                    {categoryAnalytics.length}
                  </span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">
                    Today's spending
                  </span>

                  <span className="font-bold text-[#D9A85A]">
                    {formatMoney(analytics.todayTotal)}
                  </span>
                </div>

                <div className="mt-7 p-4 rounded-xl bg-white/5 border border-white/10">

                  <div className="flex gap-2 items-center text-[#D9A85A] mb-2">
                    <FiAlertCircle />

                    <span className="text-sm font-bold">
                      Expense Reminder
                    </span>
                  </div>

                  <p className="text-xs leading-5 text-gray-300">
                    Record every business expense to maintain
                    accurate financial records and understand
                    your store's costs.
                  </p>

                </div>

              </div>

            </section>

            {/* =================================================
                EXPENSE TABLE
            ================================================= */}

            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

              {/* TABLE HEADER */}

              <div className="p-5 sm:p-6 border-b border-gray-100">

                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">

                  <div>
                    <h2 className="text-lg font-black">
                      All Expenses
                    </h2>

                    <p className="text-xs text-gray-400 mt-1">
                      Manage your business expenditure records.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row flex-wrap gap-3">

                    {/* SEARCH */}

                    <div className="relative">

                      <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                      <input
                        type="search"
                        value={search}
                        onChange={(event) =>
                          setSearch(event.target.value)
                        }
                        placeholder="Search expenses..."
                        className="w-full sm:w-56 pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                      />

                    </div>

                    {/* CATEGORY FILTER */}

                    <div className="relative">

                      <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />

                      <select
                        value={categoryFilter}
                        onChange={(event) =>
                          setCategoryFilter(event.target.value)
                        }
                        className="w-full sm:w-44 appearance-none pl-10 pr-3 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A]"
                      >
                        <option value="All">
                          All categories
                        </option>

                        {CATEGORIES.map((category) => (
                          <option
                            key={category}
                            value={category}
                          >
                            {category}
                          </option>
                        ))}

                      </select>

                    </div>

                    {/* DATE FILTER */}

                    <select
                      value={dateFilter}
                      onChange={(event) =>
                        setDateFilter(event.target.value)
                      }
                      className="px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A]"
                    >
                      <option value="All">
                        All dates
                      </option>

                      <option value="Today">
                        Today
                      </option>

                      <option value="This Month">
                        This Month
                      </option>

                      <option value="This Year">
                        This Year
                      </option>
                    </select>

                  </div>

                </div>

                {(search ||
                  categoryFilter !== "All" ||
                  dateFilter !== "All") && (

                  <div className="mt-4 flex items-center justify-between gap-3">

                    <p className="text-xs text-gray-500">
                      Showing filtered expenses
                    </p>

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-bold text-[#A87A36] hover:underline"
                    >
                      Clear filters
                    </button>

                  </div>

                )}

              </div>

              {/* TABLE CONTENT */}

              {loading && expenses.length === 0 ? (

                <div className="py-20 text-center">

                  <div className="w-10 h-10 border-4 border-[#D9A85A] border-t-transparent rounded-full animate-spin mx-auto" />

                  <p className="mt-4 text-sm text-gray-500">
                    Loading your expenses...
                  </p>

                </div>

              ) : paginatedExpenses.length === 0 ? (

                <div className="py-20 px-6 text-center">

                  <div className="w-16 h-16 rounded-2xl bg-[#F5EBD9] text-[#A87A36] flex items-center justify-center mx-auto">
                    <FiFileText size={30} />
                  </div>

                  <h3 className="text-lg font-black mt-5">
                    {expenses.length === 0
                      ? "No expenses recorded yet"
                      : "No matching expenses found"}
                  </h3>

                  <p className="text-sm text-gray-400 mt-2 max-w-md mx-auto">
                    {expenses.length === 0
                      ? "Start recording your business expenditure to monitor your store's financial performance."
                      : "Try another search or change your filters."}
                  </p>

                  {expenses.length === 0 ? (

                    <button
                      type="button"
                      onClick={openAddModal}
                      className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#27251F] text-white font-bold text-sm"
                    >
                      <FiPlus />
                      Record your first expense
                    </button>

                  ) : (

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-5 text-sm font-bold text-[#A87A36]"
                    >
                      Clear filters
                    </button>

                  )}

                </div>

              ) : (

                <div className="overflow-x-auto">

                  <table className="w-full min-w-[900px] text-left">

                    <thead className="bg-[#FCFBF9] text-[11px] uppercase tracking-wider text-gray-400">

                      <tr>
                        <th className="px-6 py-4 font-bold">
                          Expense
                        </th>

                        <th className="px-4 py-4 font-bold">
                          Category
                        </th>

                        <th className="px-4 py-4 font-bold">
                          Payment method
                        </th>

                        <th className="px-4 py-4 font-bold">
                          Date
                        </th>

                        <th className="px-4 py-4 font-bold">
                          Amount
                        </th>

                        <th className="px-6 py-4 text-right font-bold">
                          Actions
                        </th>
                      </tr>

                    </thead>

                    <tbody className="divide-y divide-gray-100">

                      {paginatedExpenses.map((expense, index) => {

                        const id = getExpenseId(expense);

                        return (

                          <tr
                            key={id || index}
                            className="hover:bg-[#FCFBF9] transition-colors"
                          >

                            {/* EXPENSE */}

                            <td className="px-6 py-4">

                              <div className="flex items-center gap-3">

                                <div className="w-11 h-11 rounded-xl bg-[#F5EBD9] text-[#A87A36] flex items-center justify-center flex-shrink-0">
                                  <FiFileText size={19} />
                                </div>

                                <div className="min-w-0">

                                  <p className="font-bold text-sm text-gray-800 max-w-[190px] truncate">
                                    {getExpenseName(expense)}
                                  </p>

                                  <p className="text-[11px] text-gray-400 mt-1 max-w-[190px] truncate">
                                    {expense.description || "No description"}
                                  </p>

                                </div>

                              </div>

                            </td>

                            {/* CATEGORY */}

                            <td className="px-4 py-4">

                              <span className="inline-flex items-center px-3 py-1.5 bg-[#F5EBD9] text-[#91682E] rounded-full text-xs font-bold">
                                {expense.category || "Other"}
                              </span>

                            </td>

                            {/* PAYMENT */}

                            <td className="px-4 py-4">

                              <p className="text-sm font-semibold text-gray-700">
                                {expense.paymentMethod || "Cash"}
                              </p>

                            </td>

                            {/* DATE */}

                            <td className="px-4 py-4 whitespace-nowrap">

                              <p className="text-sm text-gray-600">
                                {formatDate(expense.expenseDate)}
                              </p>

                            </td>

                            {/* AMOUNT */}

                            <td className="px-4 py-4">

                              <p className="text-sm font-black text-red-600 whitespace-nowrap">
                                -{formatMoney(expense.amount)}
                              </p>

                            </td>

                            {/* ACTIONS */}

                            <td className="px-6 py-4">

                              <div className="flex justify-end items-center gap-1">

                                <ActionButton
                                  title="Edit expense"
                                  onClick={() =>
                                    openEditModal(expense)
                                  }
                                  icon={<FiEdit2 />}
                                />

                                <ActionButton
                                  title="Delete expense"
                                  onClick={() =>
                                    setDeleteTarget(expense)
                                  }
                                  icon={<FiTrash2 />}
                                  danger
                                />

                              </div>

                            </td>

                          </tr>

                        );

                      })}

                    </tbody>

                  </table>

                </div>

              )}

              {/* PAGINATION */}

              <div className="px-5 sm:px-6 py-5 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">

                <p className="text-xs text-gray-400">

                  Showing{" "}

                  <span className="font-bold text-gray-700">
                    {filteredExpenses.length === 0
                      ? 0
                      : (currentPage - 1) * PAGE_SIZE + 1}
                  </span>

                  {" - "}

                  <span className="font-bold text-gray-700">
                    {Math.min(
                      currentPage * PAGE_SIZE,
                      filteredExpenses.length
                    )}
                  </span>

                  {" "}of{" "}

                  <span className="font-bold text-gray-700">
                    {filteredExpenses.length}
                  </span>

                  {" "}expenses

                </p>

                <div className="flex items-center gap-2">

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.max(1, page - 1)
                      )
                    }
                    disabled={currentPage === 1}
                    className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Previous page"
                  >
                    <FiChevronLeft />
                  </button>

                  <span className="text-xs font-bold px-3">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    disabled={currentPage === totalPages}
                    className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Next page"
                  >
                    <FiChevronRight />
                  </button>

                </div>

              </div>

            </section>

            {/* =================================================
                EXPENSE REMINDERS
            ================================================= */}

            <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-4">

              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-100">

                <div className="flex items-start gap-3">

                  <div className="w-10 h-10 rounded-xl bg-white text-amber-600 flex items-center justify-center flex-shrink-0">
                    <FiAlertCircle size={20} />
                  </div>

                  <div>
                    <h3 className="font-black text-amber-900">
                      Financial record reminder
                    </h3>

                    <p className="text-xs text-amber-800 mt-1 leading-5">
                      Record all business expenses, including rent,
                      transportation, salaries and maintenance, to
                      maintain accurate financial records.
                    </p>

                    <button
                      type="button"
                      onClick={openAddModal}
                      className="text-xs font-bold text-amber-900 mt-3 underline"
                    >
                      Record an expense
                    </button>
                  </div>

                </div>

              </div>

              <div className="p-5 rounded-2xl bg-[#F5EBD9] border border-[#E9D7B8]">

                <div className="flex items-start gap-3">

                  <div className="w-10 h-10 rounded-xl bg-white text-[#A87A36] flex items-center justify-center flex-shrink-0">
                    <FiTrendingDown size={20} />
                  </div>

                  <div>
                    <h3 className="font-black text-[#765324]">
                      Monitor your spending
                    </h3>

                    <p className="text-xs text-[#8C6938] mt-1 leading-5">
                      Your current month's recorded expenses are{" "}
                      <strong>
                        {formatMoney(analytics.monthlyTotal)}
                      </strong>.
                      Review your expenditure regularly to control
                      business costs.
                    </p>

                    <button
                      type="button"
                      onClick={exportCSV}
                      className="text-xs font-bold text-[#765324] mt-3 underline"
                    >
                      Export expense report
                    </button>
                  </div>

                </div>

              </div>

            </section>

            {/* FOOTER */}

            <footer className="mt-10 py-6 border-t border-gray-200 flex flex-col sm:flex-row justify-between gap-3 text-xs text-gray-400">

              <p>
                © {new Date().getFullYear()} BIE STORE.
                All rights reserved.
              </p>

              <p className="font-semibold tracking-wider">
                STYLE • QUALITY • CONFIDENCE
              </p>

            </footer>

          </main>

        </div>

      </div>

      {/* =====================================================
          ADD / EDIT EXPENSE MODAL
      ===================================================== */}

      {showModal && (

        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">

          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl max-h-[95vh] overflow-y-auto">

            {/* MODAL HEADER */}

            <div className="sticky top-0 bg-white z-10 p-5 border-b border-gray-100 flex justify-between items-center">

              <div>
                <h2 className="text-xl font-black text-[#201F1B]">
                  {editingExpense
                    ? "Update Expense"
                    : "Record New Expense"}
                </h2>

                <p className="text-xs text-gray-400 mt-1">
                  Enter your business expenditure details.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 disabled:opacity-50"
                aria-label="Close modal"
              >
                <FiX size={19} />
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={handleSubmit}
              className="p-5 sm:p-6 space-y-5"
            >

              {/* EXPENSE NAME */}

              <div>

                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Expense Name *
                </label>

                <input
                  type="text"
                  name="title"
                  value={form.title}
                  onChange={handleFormChange}
                  placeholder="e.g. Shop rent payment"
                  required
                  maxLength={150}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                />

              </div>

              {/* CATEGORY AND AMOUNT */}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

                <div>

                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Expense Category *
                  </label>

                  <select
                    name="category"
                    value={form.category}
                    onChange={handleFormChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white focus:border-[#D9A85A]"
                  >

                    {CATEGORIES.map((category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {category}
                      </option>
                    ))}

                  </select>

                </div>

                <div>

                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Amount (TZS) *
                  </label>

                  <input
                    type="number"
                    name="amount"
                    value={form.amount}
                    onChange={handleFormChange}
                    placeholder="e.g. 50000"
                    min="1"
                    step="1"
                    required
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                  />

                </div>

                {/* PAYMENT METHOD */}

                <div>

                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Payment Method *
                  </label>

                  <select
                    name="paymentMethod"
                    value={form.paymentMethod}
                    onChange={handleFormChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white focus:border-[#D9A85A]"
                  >

                    {PAYMENT_METHODS.map((method) => (
                      <option
                        key={method}
                        value={method}
                      >
                        {method}
                      </option>
                    ))}

                  </select>

                </div>

                {/* EXPENSE DATE */}

                <div>

                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Expense Date *
                  </label>

                  <input
                    type="date"
                    name="expenseDate"
                    value={form.expenseDate}
                    onChange={handleFormChange}
                    max={today}
                    required
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                  />

                </div>

              </div>

              {/* DESCRIPTION */}

              <div>

                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Description / Additional Notes
                </label>

                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  rows={4}
                  maxLength={1000}
                  placeholder="Add more details about this expense..."
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none resize-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                />

              </div>

              {/* AMOUNT PREVIEW */}

              <div className="bg-[#F8F7F4] border border-gray-100 rounded-xl p-4 flex justify-between items-center">

                <div>
                  <p className="text-xs text-gray-500">
                    Total Expense Amount
                  </p>

                  <p className="text-xl font-black text-red-600 mt-1">
                    {formatMoney(form.amount)}
                  </p>
                </div>

                <div className="w-11 h-11 rounded-xl bg-red-50 text-red-500 flex items-center justify-center">
                  <FiTrendingDown size={23} />
                </div>

              </div>

              {/* FORM ACTIONS */}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-xl bg-[#27251F] text-white font-bold hover:bg-[#403D35] disabled:opacity-60 flex items-center justify-center gap-2"
                >

                  {saving ? (
                    <>
                      <FiRefreshCw className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FiCheckCircle />

                      {editingExpense
                        ? "Update Expense"
                        : "Save Expense"}
                    </>
                  )}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* =====================================================
          DELETE CONFIRMATION MODAL
      ===================================================== */}

      {deleteTarget && (

        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">

          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">

            <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <FiTrash2 className="text-red-600" size={25} />
            </div>

            <h2 className="text-xl font-black text-center text-[#201F1B]">
              Delete Expense?
            </h2>

            <p className="text-sm text-gray-500 text-center mt-3 leading-6">
              Are you sure you want to delete{" "}

              <strong className="text-gray-800">
                {getExpenseName(deleteTarget)}
              </strong>

              ? This action cannot be undone.
            </p>

            <div className="flex gap-3 mt-6">

              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-3 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >

                {deleting ? (
                  <>
                    <FiRefreshCw className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <FiTrash2 />
                    Delete
                  </>
                )}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
};

// =====================================================
// STATISTIC CARD
// =====================================================

const StatCard = ({
  title,
  value,
  description,
  icon,
  iconBg,
  iconColor,
}) => (

  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">

    <div className="flex items-center justify-between gap-3">

      <div className="min-w-0">

        <p className="text-xs text-gray-500 font-semibold">
          {title}
        </p>

        <h3 className="text-xl sm:text-2xl font-black mt-3 text-[#27251F] break-words">
          {value}
        </h3>

      </div>

      <div className={`w-12 h-12 flex-shrink-0 rounded-xl flex items-center justify-center text-xl ${iconBg} ${iconColor}`}>
        {icon}
      </div>

    </div>

    <p className="text-[11px] text-gray-400 mt-4">
      {description}
    </p>

  </div>
);

// =====================================================
// ACTION BUTTON
// =====================================================

const ActionButton = ({
  title,
  icon,
  onClick,
  danger = false,
}) => (

  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`
      w-9 h-9 rounded-lg flex items-center justify-center
      transition-colors
      ${
        danger
          ? "text-red-500 hover:bg-red-50"
          : "text-gray-500 hover:text-[#A87A36] hover:bg-[#F5EBD9]"
      }
    `}
  >
    {icon}
  </button>
);

export default Expenses;
