import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import axios from "axios";

import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

import {
  FiUsers,
  FiUser,
  FiSearch,
  FiRefreshCw,
  FiCalendar,
  FiShield,
  FiCheckCircle,
  FiAlertCircle,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiLogOut,
  FiMenu,
  FiX,
  FiHome,
  FiBox,
  FiShoppingCart,
  FiDollarSign,
  FiBarChart2,
  FiSettings,
  FiTrendingUp,
  FiCreditCard,
  FiActivity,
  FiDownload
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
// AUTH HELPERS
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

// =====================================================
// RESPONSE HELPERS
// =====================================================

const extractArray = (response) => {
  if (Array.isArray(response)) return response;

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  if (Array.isArray(response?.sales)) {
    return response.sales;
  }

  if (Array.isArray(response?.shopkeepers)) {
    return response.shopkeepers;
  }

  if (Array.isArray(response?.users)) {
    return response.users;
  }

  if (Array.isArray(response?.data?.sales)) {
    return response.data.sales;
  }

  if (Array.isArray(response?.data?.shopkeepers)) {
    return response.data.shopkeepers;
  }

  if (Array.isArray(response?.data?.users)) {
    return response.data.users;
  }

  if (Array.isArray(response?.data?.data)) {
    return response.data.data;
  }

  return [];
};

// =====================================================
// FORMAT HELPERS
// =====================================================

const getInitials = (firstName, lastName) => {
  const initials = `${firstName?.[0] || ""}${lastName?.[0] || ""}`
    .toUpperCase();

  return initials || "BI";
};

const formatCurrency = (amount) => {
  const value = Number(amount);

  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0
  }).format(Number.isFinite(value) ? value : 0);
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

const formatDateTime = (date) => {
  if (!date) return "Not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Not available";
  }

  return parsed.toLocaleString("en-TZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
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

// =====================================================
// USER / PRODUCT HELPERS
// =====================================================

const getNestedUser = (sale) => {
  return (
    sale.User ||
    sale.user ||
    sale.Shopkeeper ||
    sale.shopkeeper ||
    sale.Seller ||
    sale.seller ||
    {}
  );
};

const getNestedProduct = (sale) => {
  return (
    sale.Product ||
    sale.product ||
    {}
  );
};

const getFullName = (user) => {
  if (!user) return "";

  const firstName = user.firstName || user.firstname || "";
  const lastName = user.lastName || user.lastname || "";

  return `${firstName} ${lastName}`.trim() ||
    user.name ||
    user.fullName ||
    "";
};

// =====================================================
// SELLER LOOKUP
// =====================================================

const findSeller = (sale, shopkeepers, currentUser) => {
  const nestedUser = getNestedUser(sale);

  const shopkeeperId = sale.shopkeeperId;

  // 1. Try the User included by Sequelize.
  if (getFullName(nestedUser)) {
    return nestedUser;
  }

  // 2. Find the seller using shopkeeperId.
  const matchedShopkeeper = shopkeepers.find(
    user => String(user.id) === String(shopkeeperId)
  );

  if (matchedShopkeeper) {
    return matchedShopkeeper;
  }

  // 3. If the sale was recorded under the owner's account.
  if (
    currentUser &&
    String(currentUser.id) === String(shopkeeperId)
  ) {
    return currentUser;
  }

  return null;
};

const getSellerName = (sale, shopkeepers, currentUser) => {
  const seller = findSeller(sale, shopkeepers, currentUser);

  if (seller) {
    return (
      getFullName(seller) ||
      seller.email ||
      `User #${sale.shopkeeperId || ""}`
    );
  }

  // Do not incorrectly display Unknown seller when we have the ID.
  if (sale.shopkeeperId) {
    return `Shopkeeper #${sale.shopkeeperId}`;
  }

  return sale.sellerName || "Unknown seller";
};

const getSellerRole = (sale, shopkeepers, currentUser) => {
  const seller = findSeller(sale, shopkeepers, currentUser);

  const role = String(
    seller?.role ||
    sale.sellerRole ||
    ""
  ).toLowerCase();

  if (role === "owner") return "owner";
  if (role === "shopkeeper") return "shopkeeper";

  if (
    currentUser &&
    String(currentUser.id) === String(sale.shopkeeperId)
  ) {
    return "owner";
  }

  // A matching shopkeeper record also confirms the seller.
  if (
    shopkeepers.some(
      user => String(user.id) === String(sale.shopkeeperId)
    )
  ) {
    return "shopkeeper";
  }

  return "unknown";
};

// =====================================================
// PRODUCT HELPERS
// =====================================================

const getProductName = (sale) => {
  const product = getNestedProduct(sale);

  return (
    product.name ||
    product.productName ||
    product.title ||
    sale.productName ||
    product.sku ||
    product.description ||
    `Product #${sale.productId || ""}`
  );
};

// =====================================================
// SALE NORMALIZATION
// =====================================================

const normalizeSale = (sale, shopkeepers, currentUser) => {
  const quantity = Number(sale.quantity || 0);

  const unitSellPrice = Number(sale.unitSellPrice || 0);
  const unitBuyPrice = Number(sale.unitBuyPrice || 0);

  const totalAmount = Number(
    sale.totalPrice ??
    sale.totalAmount ??
    0
  );

  const totalCost = quantity * unitBuyPrice;

  return {
    ...sale,

    sellerName: getSellerName(
      sale,
      shopkeepers,
      currentUser
    ),

    sellerRole: getSellerRole(
      sale,
      shopkeepers,
      currentUser
    ),

    productName: getProductName(sale),

    quantity,
    unitSellPrice,
    unitBuyPrice,

    totalAmount,
    totalCost,

    profit: Number(sale.profit || 0)
  };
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
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-stone-500">
            {title}
          </p>

          <h3 className="mt-2 text-2xl font-extrabold text-[#201F1B] md:text-3xl">
            {value}
          </h3>

          <p className="mt-2 text-xs text-stone-400">
            {description}
          </p>
        </div>

        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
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
// SELLER BADGE
// =====================================================

const SellerBadge = ({ role }) => {
  if (role === "owner") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1.5 text-xs font-bold text-purple-700">
        <FiShield size={12} />
        Owner
      </span>
    );
  }

  if (role === "shopkeeper") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-700">
        <FiUser size={12} />
        Shopkeeper
      </span>
    );
  }

  return (
    <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-500">
      Unknown
    </span>
  );
};

// =====================================================
// MAIN COMPONENT
// =====================================================

const OwnerSales = () => {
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

  const [sales, setSales] = useState([]);
  const [shopkeepers, setShopkeepers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [sellerFilter, setSellerFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const [currentPage, setCurrentPage] = useState(1);

  const [selectedSale, setSelectedSale] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const [notification, setNotification] = useState(null);

  // ===================================================
  // NOTIFICATIONS
  // ===================================================

  const showNotification = useCallback(
    (message, type = "success") => {
      setNotification({ message, type });
    },
    []
  );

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

    navigate("/login", { replace: true });
  }, [navigate]);

  // ===================================================
  // FETCH SALES + SHOPKEEPERS
  // ===================================================

  const fetchSales = useCallback(async (showLoader = true) => {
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
      // Fetch sales and shopkeepers together.
      const results = await Promise.allSettled([
        axios.get(
          `${API_URL}/sales/owner/${ownerId}`,
          { headers: getHeaders() }
        ),

        axios.get(
          `${API_URL}/users/shopkeepers/${ownerId}`,
          { headers: getHeaders() }
        )
      ]);

      const salesResult = results[0];

      if (salesResult.status === "rejected") {
        throw salesResult.reason;
      }

      // -----------------------------------------------
      // SALES RESPONSE
      // -----------------------------------------------

      const salesRecords = extractArray(
        salesResult.value.data
      );

      // -----------------------------------------------
      // SHOPKEEPERS RESPONSE
      // -----------------------------------------------

      let shopkeeperRecords = [];

      const shopkeeperResult = results[1];

      if (shopkeeperResult.status === "fulfilled") {
        shopkeeperRecords = extractArray(
          shopkeeperResult.value.data
        );
      } else {
        console.warn(
          "Could not fetch shopkeepers:",
          shopkeeperResult.reason
        );
      }

      setShopkeepers(shopkeeperRecords);

      // -----------------------------------------------
      // NORMALIZE SALES
      // -----------------------------------------------

      const normalizedSales = salesRecords.map(sale =>
        normalizeSale(
          sale,
          shopkeeperRecords,
          currentUser
        )
      );

      setSales(normalizedSales);

      console.log("Owner sales:", normalizedSales);
      console.log("Shopkeepers:", shopkeeperRecords);

    } catch (error) {
      console.error("Fetch owner sales error:", error);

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
    currentUser,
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
      navigate("/login", { replace: true });
      return;
    }

    fetchSales(true);
  }, [
    token,
    currentUser,
    navigate,
    fetchSales
  ]);

  // ===================================================
  // STATISTICS
  // ===================================================

  const statistics = useMemo(() => {
    const totalSales = sales.length;

    const totalRevenue = sales.reduce(
      (sum, sale) => sum + sale.totalAmount,
      0
    );

    const totalCost = sales.reduce(
      (sum, sale) => sum + sale.totalCost,
      0
    );

    const totalProfit = sales.reduce(
      (sum, sale) => sum + sale.profit,
      0
    );

    const ownerSales = sales.filter(
      sale => sale.sellerRole === "owner"
    );

    const shopkeeperSales = sales.filter(
      sale => sale.sellerRole === "shopkeeper"
    );

    const totalItems = sales.reduce(
      (sum, sale) => sum + sale.quantity,
      0
    );

    return {
      totalSales,
      totalRevenue,
      totalCost,
      totalProfit,
      ownerSales: ownerSales.length,
      shopkeeperSales: shopkeeperSales.length,
      totalItems
    };
  }, [sales]);

  // ===================================================
  // SEARCH + FILTER + SORT
  // ===================================================

  const filteredSales = useMemo(() => {
    let result = [...sales];

    if (search.trim()) {
      const query = search.toLowerCase().trim();

      result = result.filter(sale => {
        const seller = String(sale.sellerName || "").toLowerCase();
        const product = String(sale.productName || "").toLowerCase();
        const saleId = String(sale.id || "").toLowerCase();

        const paymentMethod = String(
          sale.paymentMethod || sale.paymentType || ""
        ).toLowerCase();

        const shopkeeperId = String(
          sale.shopkeeperId || ""
        ).toLowerCase();

        return (
          seller.includes(query) ||
          product.includes(query) ||
          saleId.includes(query) ||
          paymentMethod.includes(query) ||
          shopkeeperId.includes(query)
        );
      });
    }

    if (sellerFilter !== "all") {
      result = result.filter(
        sale => sale.sellerRole === sellerFilter
      );
    }

    if (dateFilter !== "all") {
      const now = new Date();

      result = result.filter(sale => {
        if (!sale.createdAt) return false;

        const saleDate = new Date(sale.createdAt);

        if (Number.isNaN(saleDate.getTime())) {
          return false;
        }

        if (dateFilter === "today") {
          return saleDate.toDateString() === now.toDateString();
        }

        if (dateFilter === "week") {
          const startOfWeek = new Date(now);

          startOfWeek.setDate(
            now.getDate() - now.getDay()
          );

          startOfWeek.setHours(0, 0, 0, 0);

          return saleDate >= startOfWeek;
        }

        if (dateFilter === "month") {
          return (
            saleDate.getMonth() === now.getMonth() &&
            saleDate.getFullYear() === now.getFullYear()
          );
        }

        return true;
      });
    }

    result.sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0);
      }

      if (sortBy === "oldest") {
        return new Date(a.createdAt || 0) -
          new Date(b.createdAt || 0);
      }

      if (sortBy === "highest") {
        return b.totalAmount - a.totalAmount;
      }

      if (sortBy === "lowest") {
        return a.totalAmount - b.totalAmount;
      }

      return 0;
    });

    return result;
  }, [
    sales,
    search,
    sellerFilter,
    dateFilter,
    sortBy
  ]);

  // ===================================================
  // FILTERED TOTALS
  // ===================================================

  const filteredRevenue = useMemo(() => {
    return filteredSales.reduce(
      (sum, sale) => sum + sale.totalAmount,
      0
    );
  }, [filteredSales]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSales.length / PAGE_SIZE)
  );

  const paginatedSales = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;

    return filteredSales.slice(
      start,
      start + PAGE_SIZE
    );
  }, [filteredSales, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    sellerFilter,
    dateFilter,
    sortBy
  ]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ===================================================
  // DETAILS
  // ===================================================

  const openDetails = (sale) => {
    setSelectedSale(sale);
    setShowDetails(true);
  };

  // ===================================================
  // EXPORT CSV
  // ===================================================

  const exportSales = () => {
    if (filteredSales.length === 0) {
      showNotification(
        "There are no sales to export.",
        "error"
      );
      return;
    }

    const headers = [
      "Sale ID",
      "Product",
      "Product ID",
      "Seller",
      "Shopkeeper ID",
      "Seller Role",
      "Quantity",
      "Unit Buy Price",
      "Unit Sell Price",
      "Total Amount",
      "Profit",
      "Payment Method",
      "Date"
    ];

    const rows = filteredSales.map(sale => [
      sale.id || "",
      sale.productName,
      sale.productId || "",
      sale.sellerName,
      sale.shopkeeperId || "",
      sale.sellerRole,
      sale.quantity,
      sale.unitBuyPrice,
      sale.unitSellPrice,
      sale.totalAmount,
      sale.profit,
      sale.paymentMethod || sale.paymentType || "",
      formatDateTime(sale.createdAt)
    ]);

    const escapeCSV = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escapeCSV).join(","),
      ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `BIE_STORE_Sales_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    showNotification("Sales report exported successfully.");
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
            Loading sales records...
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // SIDEBAR MENU
  // ===================================================

  const menuItems = [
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
      icon: FiShoppingCart,
      active: true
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
      icon: FiUsers
    }
  ];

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

          {menuItems.map(item => {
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
                Sales Management
              </h2>

              <p className="hidden text-xs text-stone-500 sm:block">
                Monitor all sales made by your store team.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchSales(false)}
              disabled={refreshing}
              title="Refresh sales"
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
                <span className="text-[#D9A85A]">Sales</span>
              </div>

              <h1 className="mt-2 text-2xl font-black md:text-3xl">
                All Store Sales
              </h1>

              <p className="mt-2 text-sm text-stone-500">
                View and monitor sales made by you and your shopkeepers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-[#D9A85A]/30 bg-[#D9A85A]/10 px-4 py-3">
                <FiShield className="text-[#B17D2E]" />

                <span className="text-xs font-bold text-[#805A25]">
                  Owner Sales Overview
                </span>
              </div>

              <button
                onClick={exportSales}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#201F1B] px-4 py-3 text-xs font-bold text-white transition hover:bg-black"
              >
                <FiDownload size={16} />
                Export CSV
              </button>
            </div>
          </div>

          {/* STATISTICS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Sales"
              value={statistics.totalSales}
              description={`${statistics.totalItems} items sold`}
              icon={FiShoppingCart}
              color="#D9A85A"
            />

            <StatCard
              title="Total Revenue"
              value={formatCurrency(statistics.totalRevenue)}
              description="Money received from sales"
              icon={FiDollarSign}
              color="#10B981"
            />

            <StatCard
              title="Estimated Profit"
              value={formatCurrency(statistics.totalProfit)}
              description="Revenue minus recorded cost"
              icon={FiTrendingUp}
              color="#6366F1"
            />

            <StatCard
              title="Total Cost"
              value={formatCurrency(statistics.totalCost)}
              description="Recorded purchase cost"
              icon={FiCreditCard}
              color="#EF4444"
            />
          </div>

          {/* SELLER SUMMARY */}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-stone-500">
                    Owner Sales
                  </p>

                  <h3 className="mt-2 text-3xl font-extrabold text-[#201F1B]">
                    {statistics.ownerSales}
                  </h3>

                  <p className="mt-1 text-xs text-stone-400">
                    Sales recorded under your account
                  </p>
                </div>

                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                  <FiShield size={23} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-stone-500">
                    Shopkeeper Sales
                  </p>

                  <h3 className="mt-2 text-3xl font-extrabold text-[#201F1B]">
                    {statistics.shopkeeperSales}
                  </h3>

                  <p className="mt-1 text-xs text-stone-400">
                    Sales recorded by your shopkeepers
                  </p>
                </div>

                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <FiUsers size={23} />
                </div>
              </div>
            </div>
          </div>

          {/* SALES TABLE */}

          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">

            {/* SECTION HEADER */}

            <div className="flex flex-col justify-between gap-4 border-b border-stone-100 p-5 md:flex-row md:items-center">
              <div>
                <h3 className="text-lg font-extrabold">
                  Sales Records
                </h3>

                <p className="mt-1 text-xs text-stone-400">
                  {filteredSales.length} sale(s) found
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F7F4] px-4 py-2.5">
                <p className="text-xs text-stone-500">
                  Filtered revenue
                </p>

                <p className="mt-1 font-extrabold text-[#201F1B]">
                  {formatCurrency(filteredRevenue)}
                </p>
              </div>
            </div>

            {/* SEARCH + FILTERS */}

            <div className="grid grid-cols-1 gap-3 border-b border-stone-100 p-5 md:grid-cols-2 xl:grid-cols-4">

              <div className="relative">
                <FiSearch
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={18}
                />

                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search product, seller, ID..."
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                />
              </div>

              <div className="relative">
                <FiUsers
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={17}
                />

                <select
                  value={sellerFilter}
                  onChange={e => setSellerFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#D9A85A]"
                >
                  <option value="all">All Sellers</option>
                  <option value="owner">Owner Sales</option>
                  <option value="shopkeeper">Shopkeeper Sales</option>
                  <option value="unknown">Unknown Seller</option>
                </select>
              </div>

              <div className="relative">
                <FiCalendar
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={17}
                />

                <select
                  value={dateFilter}
                  onChange={e => setDateFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#D9A85A]"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
              </div>

              <div className="relative">
                <FiFilter
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={17}
                />

                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-stone-200 bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#D9A85A]"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="highest">Highest Amount</option>
                  <option value="lowest">Lowest Amount</option>
                </select>
              </div>
            </div>

            {/* DESKTOP TABLE */}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-[#F8F7F4]">
                  <tr className="text-xs uppercase tracking-wider text-stone-500">
                    <th className="px-5 py-4">Sale ID</th>
                    <th className="px-5 py-4">Product</th>
                    <th className="px-5 py-4">Seller</th>
                    <th className="px-5 py-4">Quantity</th>
                    <th className="px-5 py-4">Total Amount</th>
                    <th className="px-5 py-4">Profit</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-stone-100">
                  {paginatedSales.map(sale => (
                    <tr
                      key={sale.id}
                      className="transition hover:bg-[#F8F7F4]/70"
                    >
                      <td className="px-5 py-4">
                        <span className="font-bold text-[#201F1B]">
                          #{sale.id}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-bold text-[#201F1B]">
                          {sale.productName}
                        </p>

                        <p className="mt-1 text-xs text-stone-400">
                          {formatCurrency(sale.unitSellPrice)} / unit
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-stone-700">
                          {sale.sellerName}
                        </p>

                        <div className="mt-2">
                          <SellerBadge role={sale.sellerRole} />
                        </div>

                        <p className="mt-1 text-xs text-stone-400">
                          Seller ID: {sale.shopkeeperId || "N/A"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-lg bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700">
                          {sale.quantity}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-sm font-extrabold text-[#201F1B]">
                          {formatCurrency(sale.totalAmount)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`text-sm font-bold ${
                          sale.profit >= 0
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}>
                          {formatCurrency(sale.profit)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-sm text-stone-500">
                          {formatDate(sale.createdAt)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end">
                          <button
                            onClick={() => openDetails(sale)}
                            title="View sale details"
                            className="rounded-lg border border-stone-200 p-2.5 text-stone-500 transition hover:border-[#D9A85A] hover:text-[#B17D2E]"
                          >
                            <FiEye size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE SALES CARDS */}

            <div className="space-y-3 p-4 lg:hidden">
              {paginatedSales.map(sale => (
                <div
                  key={sale.id}
                  className="rounded-xl border border-stone-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-400">
                        SALE #{sale.id}
                      </p>

                      <h4 className="mt-1 truncate font-extrabold text-[#201F1B]">
                        {sale.productName}
                      </h4>

                      <p className="mt-1 text-xs text-stone-400">
                        {formatDate(sale.createdAt)}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-lg bg-[#D9A85A]/15 px-3 py-2 text-sm font-extrabold text-[#805A25]">
                      {formatCurrency(sale.totalAmount)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-3">
                    <div>
                      <p className="text-xs text-stone-400">
                        Seller
                      </p>

                      <p className="mt-1 truncate text-sm font-bold">
                        {sale.sellerName}
                      </p>

                      <div className="mt-2">
                        <SellerBadge role={sale.sellerRole} />
                      </div>

                      <p className="mt-1 text-xs text-stone-400">
                        ID: {sale.shopkeeperId || "N/A"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-stone-400">
                        Quantity
                      </p>

                      <p className="mt-1 text-sm font-bold">
                        {sale.quantity} item(s)
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-stone-400">
                        Unit Price
                      </p>

                      <p className="mt-1 text-sm font-bold">
                        {formatCurrency(sale.unitSellPrice)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-stone-400">
                        Profit
                      </p>

                      <p className={`mt-1 text-sm font-bold ${
                        sale.profit >= 0
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}>
                        {formatCurrency(sale.profit)}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => openDetails(sale)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-stone-200 py-2.5 text-xs font-bold text-stone-600 transition hover:bg-stone-50"
                  >
                    <FiEye />
                    View Sale Details
                  </button>
                </div>
              ))}
            </div>

            {/* EMPTY STATE */}

            {filteredSales.length === 0 && (
              <div className="px-5 py-16 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-stone-100 text-stone-400">
                  <FiShoppingCart size={28} />
                </div>

                <h3 className="mt-4 font-bold">
                  No sales found
                </h3>

                <p className="mt-2 text-sm text-stone-400">
                  {search ||
                  sellerFilter !== "all" ||
                  dateFilter !== "all"
                    ? "Try changing your search or filters."
                    : "No sales have been recorded for your store yet."}
                </p>

                {(search ||
                sellerFilter !== "all" ||
                dateFilter !== "all") && (
                  <button
                    onClick={() => {
                      setSearch("");
                      setSellerFilter("all");
                      setDateFilter("all");
                      setSortBy("newest");
                    }}
                    className="mt-4 rounded-lg bg-[#201F1B] px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            )}

            {/* PAGINATION */}

            {filteredSales.length > 0 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-stone-100 px-5 py-4 sm:flex-row">
                <p className="text-xs text-stone-500">
                  Showing{" "}
                  {(currentPage - 1) * PAGE_SIZE + 1}
                  {" - "}
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredSales.length
                  )}
                  {" of "}
                  {filteredSales.length} sales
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

          {/* SALES INFORMATION */}

          <div className="rounded-2xl border border-[#D9A85A]/30 bg-[#D9A85A]/10 p-5">
            <div className="flex items-start gap-3">
              <FiActivity
                className="mt-1 shrink-0 text-[#B17D2E]"
                size={22}
              />

              <div>
                <h3 className="font-bold text-[#201F1B]">
                  Store Sales Monitoring
                </h3>

                <p className="mt-2 text-sm leading-6 text-stone-600">
                  This page displays sales recorded by your owner
                  account and your shopkeepers. Seller names are
                  matched using the shopkeeper ID from each sale.
                  Revenue and profit are calculated from your
                  recorded sales information.
                </p>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* SALE DETAILS MODAL */}

      {showDetails && selectedSale && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onClick={() => setShowDetails(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="my-6 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            {/* MODAL HEADER */}

            <div className="flex items-center justify-between bg-[#201F1B] p-5 text-white">
              <div>
                <h3 className="text-lg font-bold">
                  Sale Details
                </h3>

                <p className="mt-1 text-xs text-stone-400">
                  Transaction #{selectedSale.id}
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

              {/* PRODUCT */}

              <div className="border-b border-stone-100 pb-5 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D9A85A]/15 text-[#B17D2E]">
                  <FiShoppingCart size={28} />
                </div>

                <h3 className="mt-3 text-xl font-extrabold">
                  {selectedSale.productName}
                </h3>

                <p className="mt-1 text-sm text-stone-400">
                  Sale #{selectedSale.id}
                </p>

                <p className="mt-4 text-2xl font-black text-[#201F1B]">
                  {formatCurrency(selectedSale.totalAmount)}
                </p>

                <p className="mt-1 text-xs text-stone-400">
                  Total sale amount
                </p>
              </div>

              {/* SELLER INFORMATION */}

              <div className="border-b border-stone-100 py-5">
                <h4 className="mb-4 text-sm font-extrabold">
                  Seller Information
                </h4>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#201F1B] text-[#D9A85A]">
                      <FiUser size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">
                        {selectedSale.sellerName}
                      </p>

                      <p className="mt-1 text-xs text-stone-400">
                        Seller ID: {selectedSale.shopkeeperId || "N/A"}
                      </p>
                    </div>
                  </div>

                  <SellerBadge role={selectedSale.sellerRole} />
                </div>
              </div>

              {/* SALE INFORMATION */}

              <div className="py-5">
                <h4 className="mb-4 text-sm font-extrabold">
                  Transaction Information
                </h4>

                <div className="space-y-4">
                  {[
                    {
                      label: "Quantity Sold",
                      value: `${selectedSale.quantity} item(s)`,
                      icon: FiBox
                    },
                    {
                      label: "Unit Selling Price",
                      value: formatCurrency(selectedSale.unitSellPrice),
                      icon: FiDollarSign
                    },
                    {
                      label: "Unit Buying Price",
                      value: formatCurrency(selectedSale.unitBuyPrice),
                      icon: FiCreditCard
                    },
                    {
                      label: "Total Cost",
                      value: formatCurrency(selectedSale.totalCost),
                      icon: FiCreditCard
                    },
                    {
                      label: "Total Revenue",
                      value: formatCurrency(selectedSale.totalAmount),
                      icon: FiDollarSign
                    },
                    {
                      label: "Estimated Profit",
                      value: formatCurrency(selectedSale.profit),
                      icon: FiTrendingUp
                    },
                    {
                      label: "Payment Method",
                      value:
                        selectedSale.paymentMethod ||
                        selectedSale.paymentType ||
                        "Not available",
                      icon: FiCreditCard
                    },
                    {
                      label: "Transaction Date",
                      value: formatDateTime(selectedSale.createdAt),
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
                          {item.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* MODAL FOOTER */}

              <button
                onClick={() => setShowDetails(false)}
                className="w-full rounded-xl bg-[#201F1B] py-3 text-sm font-bold text-white transition hover:bg-black"
              >
                Close Details
              </button>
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

export default OwnerSales;