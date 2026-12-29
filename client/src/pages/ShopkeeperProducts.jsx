
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import axios from "axios";
import { API_BASE_URL } from "../config";

import {
  FiHome,
  FiShoppingCart,
  FiBox,
  FiHelpCircle,
  FiLogOut,
  FiMenu,
  FiX,
  FiRefreshCw,
  FiUser,
  FiCalendar,
  FiSearch,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiPackage,
  FiTrendingUp,
  FiAlertCircle,
  FiShoppingBag,
  FiCheck,
  FiEye,
  FiTag,
  FiLayers,
  FiHash
} from "react-icons/fi";

import {
  useNavigate,
  useLocation
} from "react-router-dom";

// =====================================================
// CONFIGURATION
// =====================================================

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const PRODUCTS_ENDPOINT = `${API_URL}/products`;
const SALES_ENDPOINT = `${API_URL}/sales`;

const ITEMS_PER_PAGE = 12;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&h=500&fit=crop";

// =====================================================
// AUTHENTICATION HELPERS
// =====================================================

const getAccessToken = () => {
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  return (
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token") ||
    user.token ||
    user.accessToken ||
    user.authToken ||
    ""
  );
};

const getLoggedInUser = () => {
  try {
    const user = JSON.parse(
      localStorage.getItem("user") || "null"
    );

    if (!user) return null;

    return {
      ...user,
      id: user.id ?? user.userId ?? user._id,
      firstName:
        user.firstName ||
        localStorage.getItem("firstName") ||
        "",
      lastName:
        user.lastName ||
        localStorage.getItem("lastName") ||
        "",
      email:
        user.email ||
        localStorage.getItem("email") ||
        ""
    };
  } catch (error) {
    console.error("Invalid user information:", error);
    return null;
  }
};

const getAuthorizationHeaders = () => ({
  Authorization: `Bearer ${getAccessToken()}`,
  "Content-Type": "application/json"
});

// =====================================================
// PRODUCT HELPERS
// =====================================================

const getId = (product) =>
  product?.id ??
  product?.productId ??
  product?._id ??
  null;

const getProductName = (product) =>
  product?.description ||
  product?.name ||
  product?.productName ||
  product?.title ||
  "Unnamed Product";

const getProductStock = (product) =>
  Math.max(
    0,
    Number(
      product?.stockQuantity ??
      product?.quantity ??
      product?.stock ??
      0
    ) || 0
  );

const getProductPrice = (product) =>
  Number(
    product?.salesPrice ??
    product?.sellPrice ??
    product?.sellingPrice ??
    product?.price ??
    0
  ) || 0;

const getProductPurchasePrice = (product) =>
  Number(
    product?.purchasePrice ??
    product?.buyPrice ??
    product?.buyingPrice ??
    0
  ) || 0;

const getProductCategory = (product) =>
  product?.category || "Uncategorized";

const getProductSize = (product) => {
  const value =
    product?.size ??
    product?.sizes ??
    product?.availableSizes;

  return Array.isArray(value)
    ? value.join(", ")
    : value || "—";
};

const getProductColor = (product) => {
  const value =
    product?.color ??
    product?.colors ??
    product?.availableColors;

  return Array.isArray(value)
    ? value.join(", ")
    : value || "—";
};

const getProductImage = (product) => {
  const image =
    product?.imageUrl ||
    product?.image ||
    product?.productImage ||
    product?.photo;

  if (!image || typeof image !== "string") {
    return DEFAULT_IMAGE;
  }

  const path = image.trim();

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_URL}/${path.replace(/^\/+/, "")}`;
};

// =====================================================
// API RESPONSE HELPERS
// =====================================================

const extractArray = (response, depth = 0) => {
  if (Array.isArray(response)) {
    return response;
  }

  if (
    !response ||
    typeof response !== "object" ||
    depth > 5
  ) {
    return [];
  }

  const possibleKeys = [
    "products",
    "data",
    "items",
    "results",
    "rows",
    "records"
  ];

  for (const key of possibleKeys) {
    if (Array.isArray(response[key])) {
      return response[key];
    }
  }

  for (const key of possibleKeys) {
    if (
      response[key] &&
      typeof response[key] === "object"
    ) {
      const result = extractArray(
        response[key],
        depth + 1
      );

      if (result.length > 0) {
        return result;
      }
    }
  }

  return [];
};

// =====================================================
// GENERAL HELPERS
// =====================================================

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Something went wrong. Please try again.";

const getInitials = (user) => {
  const initials = (
    `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`
  ).toUpperCase();

  return initials || user?.email?.[0]?.toUpperCase() || "SK";
};

const getStockStatus = (stock) => {
  if (stock <= 0) {
    return {
      text: "Out of Stock",
      className: "bg-red-100 text-red-700 border-red-200"
    };
  }

  if (stock <= 5) {
    return {
      text: "Low Stock",
      className: "bg-amber-100 text-amber-700 border-amber-200"
    };
  }

  return {
    text: "In Stock",
    className: "bg-green-100 text-green-700 border-green-200"
  };
};

// =====================================================
// MAIN COMPONENT
// =====================================================

const ShopkeeperProducts = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // ===================================================
  // AUTHENTICATION
  // ===================================================

  const [userData, setUserData] = useState(getLoggedInUser);
  const [accessToken, setAccessToken] = useState(getAccessToken);

  // ===================================================
  // PAGE STATE
  // ===================================================

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [products, setProducts] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");

  const [currentPage, setCurrentPage] = useState(1);

  const [currentDate] = useState(() =>
    new Date().toLocaleDateString("en-TZ", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    })
  );

  // ===================================================
  // SALE MODAL STATE
  // ===================================================

  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [sellQuantity, setSellQuantity] = useState(1);
  const [isProcessingSale, setIsProcessingSale] = useState(false);

  const [saleError, setSaleError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ===================================================
  // NOTIFICATION TIMER
  // ===================================================

  useEffect(() => {
    if (!successMessage) return;

    const timer = window.setTimeout(() => {
      setSuccessMessage("");
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [successMessage]);

  // ===================================================
  // LOGOUT
  // ===================================================

  const clearUserData = useCallback(() => {
    [
      "accessToken",
      "authToken",
      "token",
      "user",
      "userId",
      "firstName",
      "lastName",
      "email",
      "userType"
    ].forEach((key) => localStorage.removeItem(key));

    setAccessToken("");
    setUserData(null);
  }, []);

  const handleLogout = useCallback(() => {
    clearUserData();

    navigate("/login", {
      replace: true
    });
  }, [clearUserData, navigate]);

  // ===================================================
  // AUTHENTICATION CHECK
  // ===================================================

  useEffect(() => {
    const token = getAccessToken();
    const user = getLoggedInUser();

    if (!token || !user || !user.id) {
      console.log("Missing authentication information.");
      handleLogout();
      return;
    }

    const role = String(
      user.role || user.userType || ""
    ).toLowerCase();

    if (role !== "shopkeeper") {
      navigate(
        role === "owner"
          ? "/owner-dashboard"
          : "/login",
        { replace: true }
      );
      return;
    }

    setAccessToken(token);
    setUserData(user);
  }, [handleLogout, navigate]);

  // ===================================================
  // HANDLE UNAUTHORIZED REQUEST
  // ===================================================

  const handleUnauthorized = useCallback(() => {
    clearUserData();

    navigate("/login", {
      replace: true,
      state: {
        message: "Your session has expired. Please login again."
      }
    });
  }, [clearUserData, navigate]);

  // ===================================================
  // LOAD OWNER PRODUCTS
  //
  // IMPORTANT:
  // Uses the same GET /products endpoint as the
  // ShopkeeperDashboard.
  //
  // Do not filter products using shopkeeper.id.
  // Product userId normally belongs to the owner.
  // ===================================================

  const loadProducts = useCallback(async () => {
    const token = getAccessToken();

    if (!token) {
      handleUnauthorized();
      return;
    }

    if (!API_URL) {
      setAuthError("API_BASE_URL is not configured.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setAuthError("");

    try {
      console.log("Loading owner's products...");
      console.log("Products endpoint:", PRODUCTS_ENDPOINT);

      const response = await axios.get(
        PRODUCTS_ENDPOINT,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      console.log("PRODUCTS RESPONSE:", response.data);

      const productData = extractArray(response.data);

      const validProducts = productData.filter(
        (product) =>
          product &&
          typeof product === "object" &&
          getId(product) !== null
      );

      setProducts(validProducts);

      console.log(
        "PRODUCTS AVAILABLE TO SHOPKEEPER:",
        validProducts
      );

    } catch (error) {
      console.error(
        "PRODUCT LOADING ERROR:",
        error.response?.data || error
      );

      const status = error.response?.status;

      if (status === 401) {
        handleUnauthorized();

      } else if (status === 403) {
        setAuthError(
          "You are not allowed to access this inventory."
        );

      } else if (status === 404) {
        setAuthError(
          "The /products endpoint was not found. Check your backend route."
        );

      } else {
        setAuthError(getErrorMessage(error));
      }

    } finally {
      setIsLoading(false);
    }
  }, [handleUnauthorized]);

  // ===================================================
  // INITIAL LOAD
  // ===================================================

  useEffect(() => {
    const token = getAccessToken();
    const user = getLoggedInUser();

    if (!token || !user?.id) return;

    const role = String(
      user.role || user.userType || ""
    ).toLowerCase();

    if (role === "shopkeeper") {
      loadProducts();
    }
  }, [loadProducts]);

  // ===================================================
  // USER INFORMATION
  // ===================================================

  const getUserFullName = () => {
    return (
      `${userData?.firstName || ""} ${userData?.lastName || ""}`
    ).trim();
  };

  const getUserDisplayName = () => {
    return (
      getUserFullName() ||
      userData?.email?.split("@")[0] ||
      "Shopkeeper"
    );
  };

  const userInitials = getInitials(userData);

  // ===================================================
  // CURRENCY
  // ===================================================

  const formatMoney = useCallback((amount) => {
    return formatCurrency(amount);
  }, []);

  // ===================================================
  // PRODUCT CATEGORIES
  // ===================================================

  const categories = useMemo(() => {
    return [
      ...new Set(
        products
          .map((product) => product.category)
          .filter(Boolean)
      )
    ];
  }, [products]);

  // ===================================================
  // FILTER AND SORT PRODUCTS
  // ===================================================

  const filteredProducts = useMemo(() => {
    let result = [...products];

    const search = searchTerm.trim().toLowerCase();

    if (search) {
      result = result.filter((product) => {
        const searchable = [
          getProductName(product),
          product.category,
          product.sku,
          getProductSize(product),
          getProductColor(product),
          getId(product)
        ]
          .join(" ")
          .toLowerCase();

        return searchable.includes(search);
      });
    }

    if (selectedCategory !== "all") {
      result = result.filter(
        (product) =>
          product.category === selectedCategory
      );
    }

    if (stockFilter === "available") {
      result = result.filter(
        (product) => getProductStock(product) > 5
      );
    }

    if (stockFilter === "low") {
      result = result.filter((product) => {
        const stock = getProductStock(product);
        return stock > 0 && stock <= 5;
      });
    }

    if (stockFilter === "out") {
      result = result.filter(
        (product) => getProductStock(product) <= 0
      );
    }

    switch (sortBy) {
      case "name":
        result.sort((a, b) =>
          getProductName(a).localeCompare(getProductName(b))
        );
        break;

      case "stock_high":
        result.sort(
          (a, b) =>
            getProductStock(b) - getProductStock(a)
        );
        break;

      case "stock_low":
        result.sort(
          (a, b) =>
            getProductStock(a) - getProductStock(b)
        );
        break;

      case "price_high":
        result.sort(
          (a, b) =>
            getProductPrice(b) - getProductPrice(a)
        );
        break;

      case "price_low":
        result.sort(
          (a, b) =>
            getProductPrice(a) - getProductPrice(b)
        );
        break;

      case "newest":
        result.sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        );
        break;

      default:
        break;
    }

    return result;
  }, [
    products,
    searchTerm,
    selectedCategory,
    stockFilter,
    sortBy
  ]);

  // ===================================================
  // RESET PAGINATION
  // ===================================================

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    selectedCategory,
    stockFilter,
    sortBy
  ]);

  // ===================================================
  // STATISTICS
  // ===================================================

  const stats = useMemo(() => {
    let totalUnits = 0;
    let totalStockValue = 0;
    let lowStockItems = 0;
    let outOfStockItems = 0;

    products.forEach((product) => {
      const stock = getProductStock(product);

      totalUnits += stock;

      totalStockValue +=
        getProductPurchasePrice(product) * stock;

      if (stock <= 0) {
        outOfStockItems++;
      } else if (stock <= 5) {
        lowStockItems++;
      }
    });

    return {
      totalProducts: products.length,
      totalUnits,
      totalStockValue,
      lowStockItems,
      outOfStockItems
    };
  }, [products]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / ITEMS_PER_PAGE)
  );

  const safeCurrentPage = Math.min(
    currentPage,
    totalPages
  );

  const indexOfFirstItem =
    (safeCurrentPage - 1) * ITEMS_PER_PAGE;

  const indexOfLastItem =
    indexOfFirstItem + ITEMS_PER_PAGE;

  const currentProducts = filteredProducts.slice(
    indexOfFirstItem,
    indexOfLastItem
  );

  // ===================================================
  // OPEN SALE MODAL
  // ===================================================

  const handleSellClick = (product) => {
    if (getProductStock(product) <= 0) {
      setSaleError("This product is out of stock.");
      return;
    }

    setSelectedProduct(product);
    setSellQuantity(1);
    setSaleError("");
    setSellModalOpen(true);
  };

  // ===================================================
  // CLOSE SALE MODAL
  // ===================================================

  const closeSellModal = () => {
    if (isProcessingSale) return;

    setSellModalOpen(false);
    setSelectedProduct(null);
    setSellQuantity(1);
    setSaleError("");
  };

  // ===================================================
  // QUANTITY CHANGE
  // ===================================================

  const handleQuantityChange = (value) => {
    const maxStock = getProductStock(selectedProduct);

    const quantity = Math.max(
      1,
      Math.min(Number(value) || 1, maxStock)
    );

    setSellQuantity(quantity);
  };

  // ===================================================
  // SALE TOTAL
  // ===================================================

  const totalSaleAmount =
    sellQuantity * getProductPrice(selectedProduct);

  // ===================================================
  // PROCESS SALE
  //
  // Uses the same payload as ShopkeeperDashboard:
  // productId, quantity, shopkeeperId.
  //
  // The backend should calculate prices and update
  // stock using the product stored in the database.
  // ===================================================

  const handleProcessSale = async () => {
    if (!selectedProduct || !userData?.id) {
      setSaleError("Shopkeeper or product information is missing.");
      return;
    }

    const token = getAccessToken();

    if (!token) {
      handleUnauthorized();
      return;
    }

    const productId = getId(selectedProduct);
    const availableStock = getProductStock(selectedProduct);

    if (!productId) {
      setSaleError("Invalid product ID.");
      return;
    }

    if (
      !Number.isInteger(Number(sellQuantity)) ||
      Number(sellQuantity) <= 0
    ) {
      setSaleError("Enter a valid quantity.");
      return;
    }

    if (Number(sellQuantity) > availableStock) {
      setSaleError(
        `Only ${availableStock} units are available.`
      );
      return;
    }

    setIsProcessingSale(true);
    setSaleError("");

    try {
      const saleData = {
        productId,
        quantity: Number(sellQuantity),
        shopkeeperId: userData.id
      };

      console.log("SUBMITTING SALE:", saleData);

      const response = await axios.post(
        SALES_ENDPOINT,
        saleData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      console.log("SALE RESPONSE:", response.data);

      if (response.data?.success === false) {
        throw new Error(
          response.data?.message || "Sale failed."
        );
      }

      setSuccessMessage(
        `Sale completed successfully. Total: ${formatMoney(totalSaleAmount)}`
      );

      setSellModalOpen(false);
      setSelectedProduct(null);
      setSellQuantity(1);

      // Get updated stock from the database.
      await loadProducts();

    } catch (error) {
      console.error(
        "SALE PROCESSING ERROR:",
        error.response?.data || error
      );

      if (error.response?.status === 401) {
        handleUnauthorized();

      } else if (error.response?.status === 403) {
        setSaleError(
          "You do not have permission to process this sale."
        );

      } else {
        setSaleError(getErrorMessage(error));
      }

    } finally {
      setIsProcessingSale(false);
    }
  };

  // ===================================================
  // SIDEBAR NAVIGATION
  // ===================================================

  const menuItems = [
    {
      icon: FiHome,
      text: "Dashboard",
      path: "/shopkeeper-dashboard"
    },
    {
      icon: FiBox,
      text: "Products",
      path: "/shopkeeper/products"
    }
  ];

  const handleNavigation = (path) => {
    setSidebarOpen(false);
    navigate(path);
  };

  // ===================================================
  // LOADING
  // ===================================================

  if (!accessToken || !userData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />

          <p className="mt-4 font-semibold text-gray-700">
            Verifying your session...
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // MAIN UI
  // ===================================================

  return (
    <div className="min-h-screen bg-gray-50">

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div className="fixed right-4 top-4 z-[150] flex max-w-sm items-center gap-3 rounded-xl bg-green-600 px-5 py-4 text-white shadow-xl">
          <FiCheck size={22} />

          <p className="flex-1 text-sm font-semibold">
            {successMessage}
          </p>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="rounded p-1 hover:bg-white/10"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-gradient-to-b from-blue-950 to-blue-900 text-white transition-transform duration-300 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >

        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div>
            <h1 className="text-2xl font-black tracking-wide">
              BIE<span className="text-orange-400">.</span>BRAND
            </h1>

            <p className="mt-1 text-xs text-blue-200">
              Shopkeeper Dashboard
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 hover:bg-white/10 lg:hidden"
          >
            <FiX size={22} />
          </button>
        </div>

        {/* SHOPKEEPER INFORMATION */}

        <div className="border-b border-white/10 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-600 text-lg font-black">
              {userInitials}
            </div>

            <div className="min-w-0">
              <p className="truncate font-bold">
                {getUserDisplayName()}
              </p>

              <p className="mt-1 text-xs text-blue-200">
                Shopkeeper
              </p>
            </div>
          </div>
        </div>

        {/* NAVIGATION */}

        <nav className="flex-1 space-y-2 overflow-y-auto p-4">
          <p className="mb-4 px-3 text-xs font-bold uppercase tracking-widest text-blue-300">
            Main Menu
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;

            return (
              <button
                type="button"
                key={item.path}
                onClick={() => handleNavigation(item.path)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "bg-blue-600 text-white shadow-lg"
                    : "text-blue-100 hover:bg-blue-800"
                }`}
              >
                <Icon size={19} />

                {item.text}

                {active && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </nav>

        {/* INVENTORY OVERVIEW */}

        <div className="mx-4 mb-4 rounded-xl bg-blue-900/70 p-4">
          <p className="mb-4 text-xs font-bold uppercase tracking-wider text-blue-200">
            Inventory Overview
          </p>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-blue-200">Products</span>
              <span className="font-bold">{stats.totalProducts}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-blue-200">Total Units</span>
              <span className="font-bold">{stats.totalUnits}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-blue-200">Low Stock</span>
              <span className="font-bold text-yellow-300">
                {stats.lowStockItems}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-blue-200">Out of Stock</span>
              <span className="font-bold text-red-300">
                {stats.outOfStockItems}
              </span>
            </div>
          </div>
        </div>

        {/* LOGOUT */}

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-red-300 transition hover:bg-red-500/10"
          >
            <FiLogOut size={19} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN PAGE */}

      <div className="min-h-screen lg:ml-72">

        {/* HEADER */}

        <header className="border-b border-gray-200 bg-white px-4 py-5 shadow-sm sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
              >
                <FiMenu size={23} />
              </button>

              <div>
                <div className="hidden items-center gap-2 text-xs text-gray-400 sm:flex">
                  <FiHome />
                  Dashboard
                  <span>›</span>
                  <span className="font-bold text-blue-600">
                    Products
                  </span>
                </div>

                <h1 className="mt-1 text-2xl font-black text-gray-800 sm:text-3xl">
                  Products for Sale
                </h1>

                <p className="mt-1 flex items-center gap-2 text-xs text-gray-500 sm:text-sm">
                  <FiCalendar />
                  {currentDate}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={loadProducts}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                <FiRefreshCw
                  className={isLoading ? "animate-spin" : ""}
                />

                <span className="hidden sm:inline">
                  Refresh
                </span>
              </button>

              <div className="flex items-center gap-3 border-l border-gray-200 pl-3">
                <div className="hidden text-right sm:block">
                  <p className="max-w-36 truncate text-sm font-bold text-gray-800">
                    {getUserDisplayName()}
                  </p>

                  <p className="text-xs text-gray-500">
                    Shopkeeper
                  </p>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-700 font-black text-white">
                  {userInitials}
                </div>
              </div>
            </div>
          </div>

          {/* WELCOME BANNER */}

          <div className="mt-6 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-900 p-6 text-white shadow-lg">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
                  Shopkeeper Workspace
                </p>

                <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                  Welcome, {getUserDisplayName()}!
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100">
                  View your store owner's available products,
                  check stock and process customer sales.
                </p>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
                <FiShoppingBag size={34} />
              </div>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <main className="space-y-7 p-4 sm:p-6 lg:p-8">

          {/* ERROR MESSAGE */}

          {authError && (
            <div className="flex flex-col gap-4 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 text-red-700">
                <FiAlertCircle
                  size={22}
                  className="mt-0.5 shrink-0"
                />

                <p className="text-sm font-semibold">
                  {authError}
                </p>
              </div>

              <button
                type="button"
                onClick={loadProducts}
                disabled={isLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {/* STATISTICS */}

          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Products"
              value={stats.totalProducts}
              description="Owner's available products"
              icon={FiBox}
              color="blue"
            />

            <StatCard
              title="Total Units"
              value={stats.totalUnits}
              description="Units available in inventory"
              icon={FiTrendingUp}
              color="green"
            />

            <StatCard
              title="Low Stock"
              value={stats.lowStockItems}
              description="Items needing restock"
              icon={FiAlertCircle}
              color="yellow"
            />

            <StatCard
              title="Out of Stock"
              value={stats.outOfStockItems}
              description="Unavailable products"
              icon={FiPackage}
              color="red"
            />
          </section>

          {/* SEARCH AND FILTER */}

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <FiSearch
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  size={19}
                />

                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(event.target.value)
                  }
                  placeholder="Search products, SKU, size or colour..."
                  className="w-full rounded-xl border border-gray-200 py-3 pl-12 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex items-center gap-2">
                  <FiFilter className="text-gray-400" />

                  <select
                    value={selectedCategory}
                    onChange={(event) =>
                      setSelectedCategory(event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 sm:w-auto"
                  >
                    <option value="all">All Categories</option>

                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={stockFilter}
                  onChange={(event) =>
                    setStockFilter(event.target.value)
                  }
                  className="rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  <option value="all">All Stock</option>
                  <option value="available">In Stock</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value)
                  }
                  className="rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  <option value="name">Sort by Name</option>
                  <option value="stock_high">Stock: High to Low</option>
                  <option value="stock_low">Stock: Low to High</option>
                  <option value="price_high">Price: High to Low</option>
                  <option value="price_low">Price: Low to High</option>
                  <option value="newest">Newest First</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
                >
                  Search: {searchTerm} ×
                </button>
              )}

              {selectedCategory !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700"
                >
                  Category: {selectedCategory} ×
                </button>
              )}
            </div>
          </section>

          {/* PRODUCTS */}

          {isLoading ? (
            <div className="flex min-h-64 items-center justify-center rounded-2xl bg-white">
              <div className="text-center">
                <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />

                <p className="mt-4 font-bold text-gray-700">
                  Loading available products...
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  Fetching your owner's inventory
                </p>
              </div>
            </div>
          ) : currentProducts.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center shadow-sm">
              <FiPackage
                size={52}
                className="mx-auto text-gray-300"
              />

              <h3 className="mt-5 text-xl font-black text-gray-800">
                {products.length === 0
                  ? "No Owner Products Found"
                  : "No Matching Products"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                {products.length === 0
                  ? "Products created by your store owner will appear here once they are available through the backend."
                  : "No products match your search or selected filters."}
              </p>

              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("all");
                  setStockFilter("all");
                  loadProducts();
                }}
                className="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                Refresh Products
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-gray-800">
                    Available Owner Inventory
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    {filteredProducts.length} product(s) found
                  </p>
                </div>

                <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700">
                  Page {safeCurrentPage} of {totalPages}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {currentProducts.map((product) => {
                  const stock = getProductStock(product);
                  const price = getProductPrice(product);
                  const status = getStockStatus(stock);

                  return (
                    <div
                      key={getId(product)}
                      className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                    >
                      {/* IMAGE */}

                      <div className="relative flex h-52 items-center justify-center overflow-hidden bg-gray-100">
                        <img
                          src={getProductImage(product)}
                          alt={getProductName(product)}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src = DEFAULT_IMAGE;
                          }}
                        />

                        <span
                          className={`absolute right-3 top-3 rounded-full border px-3 py-1 text-xs font-bold ${status.className}`}
                        >
                          {status.text}
                        </span>
                      </div>

                      {/* PRODUCT INFORMATION */}

                      <div className="p-5">
                        <div className="mb-3">
                          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                            {getProductCategory(product)}
                          </span>

                          <h3 className="mt-3 line-clamp-2 text-lg font-black text-gray-800">
                            {getProductName(product)}
                          </h3>

                          <p className="mt-1 text-xs text-gray-400">
                            SKU: {product.sku || "Not assigned"}
                          </p>
                        </div>

                        <div className="space-y-3 border-t border-gray-100 py-4">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-500">
                              Available Stock
                            </span>

                            <span
                              className={`font-bold ${
                                stock <= 5
                                  ? "text-red-600"
                                  : "text-gray-800"
                              }`}
                            >
                              {stock} units
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-500">
                              Selling Price
                            </span>

                            <span className="font-black text-green-600">
                              {formatMoney(price)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-500">
                              Size
                            </span>

                            <span className="font-semibold text-gray-700">
                              {getProductSize(product)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-500">
                              Colour
                            </span>

                            <span className="font-semibold text-gray-700">
                              {getProductColor(product)}
                            </span>
                          </div>
                        </div>

                        {/* ACTIONS */}

                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => handleSellClick(product)}
                            disabled={stock <= 0}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:from-green-600 hover:to-emerald-700 disabled:cursor-not-allowed disabled:from-gray-300 disabled:to-gray-300"
                          >
                            <FiShoppingCart size={17} />
                            Sell Product
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(
                              `/product-details/${getId(product)}`
                            )}
                            title="View product details"
                            className="rounded-xl border border-gray-200 px-4 text-gray-600 transition hover:bg-gray-50"
                          >
                            <FiEye size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAGINATION */}

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5">
                  <p className="text-sm text-gray-500">
                    Showing {indexOfFirstItem + 1} to{" "}
                    {Math.min(
                      indexOfLastItem,
                      filteredProducts.length
                    )}{" "}
                    of {filteredProducts.length} products
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.max(1, page - 1)
                        )
                      }
                      disabled={safeCurrentPage === 1}
                      className="rounded-lg border border-gray-200 p-2 disabled:opacity-40"
                    >
                      <FiChevronLeft size={19} />
                    </button>

                    <span className="px-3 text-sm font-bold">
                      {safeCurrentPage} / {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.min(totalPages, page + 1)
                        )
                      }
                      disabled={safeCurrentPage === totalPages}
                      className="rounded-lg border border-gray-200 p-2 disabled:opacity-40"
                    >
                      <FiChevronRight size={19} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>

        {/* FOOTER */}

        <footer className="border-t border-gray-200 bg-white px-5 py-6 sm:px-8">
          <div className="flex flex-col justify-between gap-3 text-xs text-gray-400 sm:flex-row">
            <p>
              © {new Date().getFullYear()} BIE.BRAND. All rights reserved.
            </p>

            <p className="flex items-center gap-2">
              <FiUser />
              {getUserDisplayName()} — Shopkeeper
            </p>
          </div>
        </footer>
      </div>

      {/* =================================================
          SELL PRODUCT MODAL
      ================================================= */}

      {sellModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-xl font-black text-gray-800">
                  Sell Product
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Enter the quantity you want to sell.
                </p>
              </div>

              <button
                type="button"
                onClick={closeSellModal}
                disabled={isProcessingSale}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                <FiX size={22} />
              </button>
            </div>

            <div className="space-y-6 p-5">

              {/* PRODUCT INFORMATION */}

              <div className="rounded-xl bg-gray-50 p-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-blue-100">
                    <img
                      src={getProductImage(selectedProduct)}
                      alt={getProductName(selectedProduct)}
                      className="h-full w-full object-cover"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = DEFAULT_IMAGE;
                      }}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-black text-gray-800">
                      {getProductName(selectedProduct)}
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      {getProductCategory(selectedProduct)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-gray-200 pt-4">
                  <div>
                    <p className="text-xs text-gray-500">
                      Available Stock
                    </p>

                    <p className="mt-1 font-black text-gray-800">
                      {getProductStock(selectedProduct)} units
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Selling Price
                    </p>

                    <p className="mt-1 font-black text-green-600">
                      {formatMoney(getProductPrice(selectedProduct))}
                    </p>
                  </div>
                </div>
              </div>

              {/* QUANTITY */}

              <div>
                <label className="mb-2 block text-sm font-bold text-gray-700">
                  Quantity to Sell
                </label>

                <input
                  type="number"
                  min="1"
                  max={getProductStock(selectedProduct)}
                  step="1"
                  value={sellQuantity}
                  onChange={(event) =>
                    handleQuantityChange(event.target.value)
                  }
                  disabled={isProcessingSale}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <div className="mt-2 flex justify-between text-xs text-gray-500">
                  <span>
                    Maximum: {getProductStock(selectedProduct)}
                  </span>

                  <button
                    type="button"
                    disabled={isProcessingSale}
                    onClick={() =>
                      handleQuantityChange(
                        getProductStock(selectedProduct)
                      )
                    }
                    className="font-bold text-blue-600"
                  >
                    Sell maximum
                  </button>
                </div>
              </div>

              {/* SALE SUMMARY */}

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <h3 className="mb-4 font-black text-gray-800">
                  Sale Summary
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">
                      Quantity
                    </span>

                    <span className="font-bold">
                      {sellQuantity} units
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">
                      Unit Price
                    </span>

                    <span className="font-bold">
                      {formatMoney(getProductPrice(selectedProduct))}
                    </span>
                  </div>

                  <div className="border-t border-blue-200 pt-3">
                    <div className="flex justify-between">
                      <span className="font-black text-gray-800">
                        Total Amount
                      </span>

                      <span className="text-xl font-black text-green-600">
                        {formatMoney(totalSaleAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* SALE ERROR */}

              {saleError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                  {saleError}
                </div>
              )}

              {/* ACTIONS */}

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleProcessSale}
                  disabled={
                    isProcessingSale ||
                    sellQuantity <= 0 ||
                    sellQuantity > getProductStock(selectedProduct)
                  }
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isProcessingSale ? (
                    <>
                      <FiRefreshCw className="animate-spin" />
                      Processing Sale...
                    </>
                  ) : (
                    <>
                      <FiCheck />
                      Confirm Sale
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={closeSellModal}
                  disabled={isProcessingSale}
                  className="rounded-xl border border-gray-200 px-6 py-3 font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =====================================================
// STATISTICS CARD
// =====================================================

const StatCard = ({
  title,
  value,
  description,
  icon: Icon,
  color
}) => {
  const colorClasses = {
    blue: "bg-blue-600 text-blue-100",
    green: "bg-emerald-600 text-emerald-100",
    yellow: "bg-amber-500 text-amber-100",
    red: "bg-red-600 text-red-100"
  };

  return (
    <div
      className={`rounded-2xl p-6 text-white shadow-lg ${
        colorClasses[color] || colorClasses.blue
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold opacity-90">
            {title}
          </p>

          <h3 className="mt-3 break-words text-2xl font-black">
            {value}
          </h3>
        </div>

        <div className="rounded-xl bg-white/15 p-3">
          <Icon size={26} />
        </div>
      </div>

      <p className="mt-5 text-xs opacity-80">
        {description}
      </p>
    </div>
  );
};

export default ShopkeeperProducts;
