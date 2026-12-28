
import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
  FiDollarSign,
  FiCalendar,
  FiPlus,
  FiUser,
  FiChevronDown,
  FiRefreshCw,
  FiPackage,
  FiTrendingUp,
  FiActivity,
  FiHash,
  FiShoppingBag,
  FiEye,
  FiAlertCircle
} from "react-icons/fi";

const EMPTY_STATS = {
  today: { amount: 0, transactions: 0 },
  yesterday: { amount: 0, transactions: 0 },
  week: { amount: 0, transactions: 0 },
  total: { amount: 0, transactions: 0 }
};

const EMPTY_SALES_STATS = {
  totalSales: 0,
  totalItemsSold: 0,
  totalTransactions: 0
};

const Sales = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [userData, setUserData] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [salesData, setSalesData] = useState([]);
  const [salesStats, setSalesStats] = useState(EMPTY_SALES_STATS);
  const [statsSummary, setStatsSummary] = useState(EMPTY_STATS);

  const [currentDate] = useState(
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    })
  );

  // Translation helper with English fallback.
  const translate = (key, fallback) => {
    const result = t(key);
    return result === key ? fallback : result;
  };

  // Authentication and user information.
  useEffect(() => {
    const token = localStorage.getItem("accessToken");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setUserData({
      firstName: localStorage.getItem("firstName") || "",
      lastName: localStorage.getItem("lastName") || "",
      email: localStorage.getItem("email") || "",
      role: (localStorage.getItem("role") || "").toLowerCase(),
      id: localStorage.getItem("userId") || ""
    });
  }, [navigate]);

  const getAuthConfig = useCallback(() => {
    const token = localStorage.getItem("accessToken");

    return {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    };
  }, []);

  // Normalize statistics to avoid undefined values.
  const normalizeStats = (stats = {}) => ({
    today: {
      amount: Number(stats.today?.amount || 0),
      transactions: Number(stats.today?.transactions || 0)
    },
    yesterday: {
      amount: Number(stats.yesterday?.amount || 0),
      transactions: Number(stats.yesterday?.transactions || 0)
    },
    week: {
      amount: Number(stats.week?.amount || 0),
      transactions: Number(stats.week?.transactions || 0)
    },
    total: {
      amount: Number(stats.total?.amount || 0),
      transactions: Number(stats.total?.transactions || 0)
    }
  });

  // Fetch sales according to logged-in user role.
  const fetchSalesData = useCallback(async () => {
    const role = (
      localStorage.getItem("role") || ""
    ).toLowerCase();

    let endpoint;

    if (role === "owner" || role === "admin") {
      endpoint = "/sales/business-owner";
    } else if (role === "shopkeeper") {
      endpoint = "/sales/shopkeeper";
    } else {
      setSalesData([]);
      setErrorMessage("You do not have permission to view sales.");
      return;
    }

    try {
      const response = await axios.get(
        `${API_BASE_URL}${endpoint}`,
        getAuthConfig()
      );

      const data = response.data;

      // Support both { success, sales } and direct array responses.
      const sales = Array.isArray(data)
        ? data
        : Array.isArray(data?.sales)
          ? data.sales
          : Array.isArray(data?.data)
            ? data.data
            : [];

      setSalesData(sales);

      if (data?.stats) {
        setSalesStats({
          totalSales: Number(data.stats.totalSales || 0),
          totalItemsSold: Number(data.stats.totalItemsSold || 0),
          totalTransactions: Number(
            data.stats.totalTransactions || sales.length
          )
        });
      } else {
        setSalesStats(previous => ({
          ...previous,
          totalTransactions: sales.length
        }));
      }

      setErrorMessage("");
    } catch (error) {
      console.error(
        "Error fetching sales:",
        error.response?.data || error.message
      );

      if (error.response?.status === 401) {
        localStorage.clear();
        navigate("/login", { replace: true });
        return;
      }

      setSalesData([]);
      setErrorMessage(
        error.response?.data?.message ||
        "Unable to load sales. Please try again."
      );
    }
  }, [getAuthConfig, navigate]);

  // Fetch sales summary.
  const fetchSalesStats = useCallback(async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/sales/stats`,
        getAuthConfig()
      );

      const data = response.data;

      if (data?.stats) {
        setStatsSummary(normalizeStats(data.stats));
      } else if (data?.success && data?.data) {
        setStatsSummary(normalizeStats(data.data));
      }
    } catch (error) {
      console.error(
        "Error fetching sales statistics:",
        error.response?.data || error.message
      );
    }
  }, [getAuthConfig]);

  // Refresh both sales and statistics.
  const handleRefresh = useCallback(async () => {
    setIsLoading(true);

    try {
      await Promise.all([
        fetchSalesData(),
        fetchSalesStats()
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [fetchSalesData, fetchSalesStats]);

  useEffect(() => {
    if (!userData) return;

    let active = true;

    const loadData = async () => {
      setIsLoading(true);

      await Promise.all([
        fetchSalesData(),
        fetchSalesStats()
      ]);

      if (active) {
        setIsLoading(false);
      }
    };

    loadData();

    return () => {
      active = false;
    };
  }, [userData, fetchSalesData, fetchSalesStats]);

  // User information.
  const getUserFullName = () => {
    if (!userData) return "";

    return `${userData.firstName} ${userData.lastName}`.trim();
  };

  const getUserDisplayName = () => {
    return (
      getUserFullName() ||
      userData?.email?.split("@")[0] ||
      "User"
    );
  };

  const getUserInitials = () => {
    if (!userData) return "U";

    const first = userData.firstName?.charAt(0) || "";
    const last = userData.lastName?.charAt(0) || "";

    return (first + last).toUpperCase() ||
      userData.email?.charAt(0).toUpperCase() ||
      "U";
  };

  const getUserRole = () => {
    switch (userData?.role) {
      case "owner":
        return "Business Owner";
      case "shopkeeper":
        return "Shopkeeper";
      case "admin":
        return "Administrator";
      default:
        return "User";
    }
  };

  const isBusinessOwnerOrAdmin = () => {
    return ["owner", "admin"].includes(userData?.role);
  };

  const isShopkeeper = () => {
    return userData?.role === "shopkeeper";
  };

  // Currency formatting.
  const formatCurrency = (amount) => {
    const value = Number(amount || 0);

    return `${value.toLocaleString("en-US")} Tsh`;
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "No date";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const formatDateOnly = (dateString) => {
    if (!dateString) return "No date";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  };

  // Group transactions by date.
  const groupedSales = useMemo(() => {
    const groups = {};

    salesData.forEach(sale => {
      const dateValue =
        sale.saleDate ||
        sale.createdAt ||
        sale.date;

      const date = dateValue
        ? new Date(dateValue)
        : null;

      const dateKey =
        date && !Number.isNaN(date.getTime())
          ? date.toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric"
            })
          : "Unknown date";

      if (!groups[dateKey]) {
        groups[dateKey] = {
          date: dateKey,
          totalSales: 0,
          sales: []
        };
      }

      groups[dateKey].totalSales += Number(
        sale.totalAmount || 0
      );

      groups[dateKey].sales.push(sale);
    });

    return Object.values(groups);
  }, [salesData]);

  // Navigation.
  const handleNavigation = (path) => {
    if (path === "/login") {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("userId");
      localStorage.removeItem("firstName");
      localStorage.removeItem("lastName");
      localStorage.removeItem("email");
      localStorage.removeItem("role");

      navigate("/login", { replace: true });
      return;
    }

    navigate(path);
    setSidebarOpen(false);
  };

  const handleAddOrder = () => {
    navigate("/add-order");
  };

  const menuItems = [
    {
      icon: <FiHome />,
      text: translate("dashboard", "Dashboard"),
      path: "/owner-dashboard"
    },
    {
      icon: <FiShoppingCart />,
      text: translate("sales", "Sales"),
      path: "/sales"
    },
    {
      icon: <FiBox />,
      text: translate("products", "Products"),
      path: "/products"
    },
    {
      icon: <FiUsers />,
      text: translate("users", "Users"),
      path: "/users"
    },
    {
      icon: <FiHelpCircle />,
      text: translate("help", "Help & Support"),
      path: "/help"
    },
    {
      icon: <FiLogOut />,
      text: translate("logout", "Logout"),
      path: "/login",
      isLogout: true
    }
  ];

  // Individual transaction card.
  const renderSale = (sale, index) => {
    const shopkeeper = sale.Shopkeeper;

    const shopkeeperName = shopkeeper
      ? `${shopkeeper.firstName || ""} ${
          shopkeeper.lastName || ""
        }`.trim()
      : "Unknown Shopkeeper";

    return (
      <div
        key={sale.id || index}
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">

          <div className="flex-1 min-w-0">

            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-lg text-sm font-semibold">
                Sale #{sale.id || "N/A"}
              </span>

              <span className="text-sm text-gray-500">
                <FiCalendar className="inline mr-1" />
                {formatDateTime(
                  sale.saleDate || sale.createdAt
                )}
              </span>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-4">
              {sale.productName ||
                sale.Product?.description ||
                sale.Product?.name ||
                "Product"}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">
                  Quantity
                </p>
                <p className="font-bold text-lg text-gray-800">
                  {sale.quantity ?? 0}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">
                  Unit Price
                </p>
                <p className="font-bold text-lg text-gray-800">
                  {formatCurrency(sale.unitPrice)}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">
                  Category
                </p>
                <p className="font-bold text-lg text-gray-800">
                  {sale.productCategory ||
                    sale.Product?.category ||
                    "N/A"}
                </p>
              </div>

            </div>

            {isBusinessOwnerOrAdmin() && (
              <div className="mt-4 bg-blue-50 rounded-lg p-4">
                <p className="font-semibold text-blue-800 mb-2">
                  Shopkeeper Details
                </p>

                <p className="text-sm text-gray-700">
                  <FiUser className="inline mr-2" />
                  {shopkeeperName}
                </p>

                {shopkeeper?.email && (
                  <p className="text-sm text-gray-600 mt-1">
                    {shopkeeper.email}
                  </p>
                )}
              </div>
            )}

            {isShopkeeper() && (
              <div className="mt-4 text-sm text-gray-500 space-y-1">
                <p>
                  Product ID: {sale.productId || "N/A"}
                </p>
                <p>
                  Business Owner ID: {
                    sale.businessOwnerId || "N/A"
                  }
                </p>
              </div>
            )}

          </div>

          <div className="lg:text-right lg:min-w-[190px]">
            <p className="text-sm text-gray-500 mb-1">
              Total Amount
            </p>

            <p className="text-2xl font-bold text-green-600 mb-3">
              {formatCurrency(sale.totalAmount)}
            </p>

            {sale.productId && (
              <button
                onClick={() =>
                  navigate(`/products/${sale.productId}`)
                }
                className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-800"
              >
                <FiEye />
                View Product
              </button>
            )}
          </div>

        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-blue-800 text-white rounded-lg shadow-lg"
        aria-label="Toggle navigation"
      >
        {sidebarOpen ? <FiX size={24} /> : <FiMenu size={24} />}
      </button>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
        />
      )}

      <div className="flex min-h-screen">

        {/* Sidebar */}
        <aside
          className={`
            fixed lg:sticky top-0 left-0 z-40
            h-screen w-64 shrink-0
            bg-gradient-to-b from-blue-950 to-blue-800
            text-white p-6
            transition-transform duration-300
            ${sidebarOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
            }
          `}
        >

          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">
              BIE STORE
            </h2>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 hover:bg-blue-700 rounded-lg"
            >
              <FiX size={20} />
            </button>
          </div>

          {/* User profile */}
          {userData && (
            <div className="flex items-center gap-3 mb-7 p-3 bg-blue-800 rounded-xl">

              <div className="w-12 h-12 shrink-0 rounded-full bg-blue-600 flex items-center justify-center text-lg font-bold">
                {getUserInitials()}
              </div>

              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {getUserDisplayName()}
                </p>
                <p className="text-xs text-blue-200">
                  {getUserRole()}
                </p>
              </div>

            </div>
          )}

          {/* Navigation */}
          <nav className="space-y-2">

            {menuItems.map(item => {
              const active = location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  onClick={() => handleNavigation(item.path)}
                  className={`
                    w-full flex items-center gap-3
                    p-3 rounded-lg text-left
                    transition-colors
                    ${active
                      ? "bg-blue-600 text-white"
                      : "text-blue-100 hover:bg-blue-700"
                    }
                    ${item.isLogout
                      ? "mt-8 border-t border-blue-700 pt-6"
                      : ""
                    }
                  `}
                >
                  <span className="text-lg">
                    {item.icon}
                  </span>

                  <span className="font-medium">
                    {item.text}
                  </span>

                  {active && (
                    <span className="ml-auto w-2 h-2 bg-white rounded-full" />
                  )}
                </button>
              );
            })}

          </nav>

          <div className="absolute bottom-6 left-6 right-6 text-center text-blue-200 text-sm">
            <div
              className={`w-2 h-2 rounded-full mx-auto mb-2 ${
                isLoading ? "bg-yellow-400" : "bg-green-400"
              }`}
            />
            {isLoading ? "Loading..." : "System Online"}
            <p className="text-xs mt-1">BIE STORE v2.0</p>
          </div>

        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0 min-h-screen">

          {/* Header */}
          <header className="bg-white shadow-sm px-4 sm:px-6 py-5">

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

              <div className="pl-12 lg:pl-0">
                <h1 className="text-2xl font-bold text-gray-900">
                  {translate("sales", "Sales Management")}
                </h1>

                <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-gray-500">
                  <FiCalendar />
                  {currentDate}

                  <span className="hidden sm:inline">•</span>

                  <span>
                    {salesData.length} Transactions
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">

                <button
                  onClick={handleRefresh}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                >
                  <FiRefreshCw
                    className={isLoading ? "animate-spin" : ""}
                  />
                  Refresh
                </button>

                {isShopkeeper() && (
                  <button
                    onClick={handleAddOrder}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800"
                  >
                    <FiPlus />
                    <span className="hidden sm:inline">
                      New Sale
                    </span>
                  </button>
                )}

                {/* User dropdown */}
                <div className="relative">

                  <button
                    onClick={() =>
                      setUserDropdownOpen(!userDropdownOpen)
                    }
                    className="flex items-center gap-2 p-2 rounded-lg border border-gray-200 hover:bg-gray-50"
                  >
                    <div className="w-9 h-9 rounded-full bg-blue-700 text-white flex items-center justify-center font-bold">
                      {getUserInitials()}
                    </div>

                    <span className="hidden md:block text-sm font-semibold">
                      {getUserDisplayName()}
                    </span>

                    <FiChevronDown />
                  </button>

                  {userDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() =>
                          setUserDropdownOpen(false)
                        }
                      />

                      <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-200 z-20 overflow-hidden">

                        <div className="p-4 border-b">
                          <p className="font-semibold text-gray-800">
                            {getUserDisplayName()}
                          </p>

                          <p className="text-xs text-gray-500 truncate">
                            {userData?.email}
                          </p>

                          <p className="text-xs text-blue-600 mt-1">
                            {getUserRole()}
                          </p>
                        </div>

                        <div className="p-2">

                          <button
                            onClick={() => navigate("/profile")}
                            className="w-full text-left p-2 text-sm hover:bg-gray-100 rounded-lg"
                          >
                            My Profile
                          </button>

                          <button
                            onClick={() => navigate("/settings")}
                            className="w-full text-left p-2 text-sm hover:bg-gray-100 rounded-lg"
                          >
                            Settings
                          </button>

                          <button
                            onClick={() =>
                              handleNavigation("/login")
                            }
                            className="w-full text-left p-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            Logout
                          </button>

                        </div>
                      </div>
                    </>
                  )}

                </div>

              </div>
            </div>

          </header>

          {/* Content */}
          <main className="p-4 sm:p-6">

            {/* Welcome banner */}
            <section className="mb-6 bg-gradient-to-r from-blue-700 to-blue-950 rounded-2xl p-6 sm:p-8 text-white">

              <h2 className="text-2xl font-bold mb-2">
                Welcome to BIE STORE Sales,
                {" "}{getUserDisplayName()}!
              </h2>

              <p className="text-blue-100">
                {isBusinessOwnerOrAdmin()
                  ? "Monitor and manage all sales transactions across your business."
                  : "Track and manage your sales transactions."
                }
              </p>

            </section>

            {/* Statistics */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-7">

              <div className="bg-white rounded-xl p-5 border shadow-sm">
                <div className="flex items-center gap-3">

                  <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                    <FiActivity size={23} />
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">
                      Today Sales
                    </p>

                    <h3 className="text-xl font-bold text-gray-900">
                      {formatCurrency(statsSummary.today.amount)}
                    </h3>

                    <p className="text-xs text-gray-400">
                      {statsSummary.today.transactions} transactions
                    </p>
                  </div>

                </div>
              </div>

              <div className="bg-white rounded-xl p-5 border shadow-sm">
                <div className="flex items-center gap-3">

                  <div className="p-3 bg-green-50 text-green-600 rounded-xl">
                    <FiTrendingUp size={23} />
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">
                      Weekly Sales
                    </p>

                    <h3 className="text-xl font-bold text-gray-900">
                      {formatCurrency(statsSummary.week.amount)}
                    </h3>

                    <p className="text-xs text-gray-400">
                      {statsSummary.week.transactions} transactions
                    </p>
                  </div>

                </div>
              </div>

              <div className="bg-white rounded-xl p-5 border shadow-sm">
                <div className="flex items-center gap-3">

                  <div className="p-3 bg-orange-50 text-orange-600 rounded-xl">
                    <FiPackage size={23} />
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">
                      Products Sold
                    </p>

                    <h3 className="text-xl font-bold text-gray-900">
                      {salesStats.totalItemsSold}
                    </h3>

                    <p className="text-xs text-gray-400">
                      {salesData.length} transactions
                    </p>
                  </div>

                </div>
              </div>

              <div className="bg-white rounded-xl p-5 border shadow-sm">
                <div className="flex items-center gap-3">

                  <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
                    <FiDollarSign size={23} />
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">
                      Total Revenue
                    </p>

                    <h3 className="text-xl font-bold text-green-600">
                      {formatCurrency(salesStats.totalSales)}
                    </h3>

                    <p className="text-xs text-gray-400">
                      All time
                    </p>
                  </div>

                </div>
              </div>

            </section>

            {/* Sales history */}
            <section>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">

                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Sales Transactions
                  </h2>

                  <p className="text-sm text-gray-500">
                    View your recorded sales history.
                  </p>
                </div>

                <span className="text-sm bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-semibold">
                  {salesData.length} Records
                </span>

              </div>

              {/* Loading */}
              {isLoading ? (
                <div className="bg-white rounded-xl border p-12 text-center">

                  <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-700 mx-auto mb-4" />

                  <p className="text-gray-600">
                    Loading sales transactions...
                  </p>

                </div>
              ) : errorMessage && salesData.length === 0 ? (

                <div className="bg-white rounded-xl border p-8 text-center">

                  <FiAlertCircle
                    size={38}
                    className="mx-auto text-red-500 mb-3"
                  />

                  <h3 className="font-bold text-gray-800 mb-2">
                    Unable to load sales
                  </h3>

                  <p className="text-gray-500 mb-4">
                    {errorMessage}
                  </p>

                  <button
                    onClick={handleRefresh}
                    className="px-5 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800"
                  >
                    Try Again
                  </button>

                </div>

              ) : salesData.length > 0 ? (

                <div className="space-y-6">

                  {isBusinessOwnerOrAdmin() ? (

                    groupedSales.map((group, index) => (
                      <div
                        key={group.date + index}
                        className="space-y-3"
                      >

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-100 rounded-lg p-4">

                          <div>
                            <h3 className="font-bold text-gray-800">
                              <FiCalendar className="inline mr-2 text-blue-600" />
                              {group.date}
                            </h3>

                            <p className="text-xs text-gray-500 mt-1">
                              {group.sales.length} transactions
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-500">
                              Daily Revenue
                            </p>

                            <p className="font-bold text-green-600">
                              {formatCurrency(group.totalSales)}
                            </p>
                          </div>

                        </div>

                        {group.sales.map((sale, saleIndex) =>
                          renderSale(sale, saleIndex)
                        )}

                      </div>
                    ))

                  ) : (

                    <div className="space-y-4">
                      {salesData.map((sale, index) =>
                        renderSale(sale, index)
                      )}
                    </div>

                  )}

                </div>

              ) : (

                <div className="bg-white rounded-xl border p-10 text-center">

                  <div className="w-16 h-16 mx-auto mb-4 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
                    <FiShoppingCart size={30} />
                  </div>

                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    No Sales Found
                  </h3>

                  <p className="text-gray-500 mb-5">
                    {isShopkeeper()
                      ? "You haven't recorded any sales yet. Create your first sale."
                      : "Sales transactions will appear here once recorded."
                    }
                  </p>

                  {isShopkeeper() && (
                    <button
                      onClick={handleAddOrder}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-blue-700 text-white rounded-lg hover:bg-blue-800"
                    >
                      <FiPlus />
                      Create First Sale
                    </button>
                  )}

                </div>

              )}

            </section>

          </main>

          {/* Footer */}
          <footer className="bg-white border-t px-5 py-5 mt-8">

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-gray-500">

              <p>
                © {new Date().getFullYear()} BIE STORE.
                All rights reserved.
              </p>

              <p>
                Inventory Management System v2.0
                {" • "}
                Logged in as {getUserDisplayName()}
              </p>

            </div>

          </footer>

        </div>

      </div>

    </div>
  );
};

export default Sales;
