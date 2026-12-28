
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback
} from "react";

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
  FiEye,
  FiFilter,
  FiSearch,
  FiDownload,
  FiRefreshCw,
  FiCalendar,
  FiChevronRight,
  FiChevronLeft,
  FiDollarSign,
  FiTrendingUp,
  FiAlertCircle,
  FiEdit,
  FiTrash2,
  FiLayers,
  FiPackage,
  FiArrowUpRight,
  FiShoppingBag,
  FiSliders
} from "react-icons/fi";

import {
  useNavigate,
  useLocation
} from "react-router-dom";

import axios from "axios";

const PAGE_SIZE = 8;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&h=500&fit=crop";

// ==========================================
// HELPERS
// ==========================================

const normalizeProducts = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data?.products)) return data.data.products;

  return [];
};

const getProductId = (product) =>
  product?.id ?? product?.productId ?? product?._id;

const getProductName = (product) =>
  product?.name ||
  product?.productName ||
  product?.title ||
  product?.description ||
  "Unnamed Product";

const getQuantity = (product) => {
  const value =
    product?.stockQuantity ??
    product?.quantity ??
    product?.stock ??
    0;

  return Math.max(0, Number(value) || 0);
};

const getPurchasePrice = (product) =>
  Number(
    product?.purchasePrice ??
    product?.buyingPrice ??
    product?.costPrice ??
    0
  ) || 0;

const getSalesPrice = (product) =>
  Number(
    product?.salesPrice ??
    product?.sellingPrice ??
    product?.price ??
    0
  ) || 0;

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const getStockStatus = (quantity) => {
  const qty = Number(quantity) || 0;

  if (qty <= 0) {
    return {
      label: "Out of stock",
      color: "bg-red-50 text-red-700 border-red-100",
      dot: "bg-red-500"
    };
  }

  if (qty <= 5) {
    return {
      label: "Low stock",
      color: "bg-amber-50 text-amber-700 border-amber-100",
      dot: "bg-amber-500"
    };
  }

  return {
    label: "In stock",
    color: "bg-emerald-50 text-emerald-700 border-emerald-100",
    dot: "bg-emerald-500"
  };
};

const getProductSizes = (product) => {
  const sizes =
    product?.sizes ??
    product?.size ??
    product?.availableSizes;

  if (Array.isArray(sizes)) return sizes.join(", ");

  return sizes || "Not specified";
};

const getProductColors = (product) => {
  const colors =
    product?.colors ??
    product?.color ??
    product?.availableColors;

  if (Array.isArray(colors)) return colors.join(", ");

  return colors || "Not specified";
};

const formatDate = (date) => {
  if (!date) return "N/A";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "N/A";

  return parsed.toLocaleDateString("en-TZ", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

// ==========================================
// PRODUCTS PAGE
// ==========================================

const Products = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // ==========================================
  // STATE
  // ==========================================

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [userData, setUserData] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  // ==========================================
  // API CONFIGURATION
  // ==========================================

  const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

  // Support all token names used by the login page
  // and OwnerDashboard.
  const getToken = useCallback(() => {
    let savedUser = {};

    try {
      savedUser = JSON.parse(
        localStorage.getItem("user") || "{}"
      );
    } catch {
      savedUser = {};
    }

    return (
      localStorage.getItem("authToken") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      savedUser?.authToken ||
      savedUser?.accessToken ||
      savedUser?.token ||
      ""
    );
  }, []);

  // ==========================================
  // AUTHENTICATION
  // ==========================================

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
      "userType"
    ].forEach((key) => localStorage.removeItem(key));

    setUserData(null);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const checkAuthentication = () => {
      const token = getToken();

      if (!token) {
        if (isMounted) {
          setAuthLoading(false);
          navigate("/login", { replace: true });
        }
        return;
      }

      let savedUser = {};

      try {
        savedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );
      } catch {
        savedUser = {};
      }

      const user = {
        ...savedUser,

        firstName:
          savedUser?.firstName ||
          localStorage.getItem("firstName") ||
          "",

        lastName:
          savedUser?.lastName ||
          localStorage.getItem("lastName") ||
          "",

        email:
          savedUser?.email ||
          localStorage.getItem("email") ||
          "",

        userType:
          savedUser?.userType ||
          savedUser?.role ||
          localStorage.getItem("userType") ||
          "Administrator",

        id:
          savedUser?.id ||
          savedUser?.userId ||
          localStorage.getItem("userId") ||
          ""
      };

      if (isMounted) {
        setUserData(user);
        setAuthLoading(false);
      }
    };

    checkAuthentication();

    return () => {
      isMounted = false;
    };
  }, [getToken, navigate]);

  // ==========================================
  // USER INFORMATION
  // ==========================================

  const getUserFullName = () => {
    if (!userData) return "";

    return [
      userData.firstName,
      userData.lastName
    ].filter(Boolean).join(" ");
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
      "Administrator"
    ).toLowerCase();

    if (role === "storekeeper") return "Storekeeper";
    if (role === "shopkeeper") return "Shopkeeper";
    if (role === "admin") return "Administrator";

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

  // ==========================================
  // PRODUCT IMAGE
  // ==========================================

  const getProductImage = (product) => {
    const image =
      product?.image ||
      product?.imageUrl ||
      product?.productImage ||
      product?.photo;

    if (typeof image !== "string" || !image.trim()) {
      return DEFAULT_IMAGE;
    }

    if (/^https?:\/\//i.test(image)) {
      return image;
    }

    return `${API_URL}/${image.replace(/^\/+/, "")}`;
  };

  // ==========================================
  // FETCH PRODUCTS
  // ==========================================

  const fetchProducts = useCallback(async () => {
    const token = getToken();

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    if (!API_URL) {
      setErrorMessage(
        "API_BASE_URL is missing. Please check your config.js file."
      );
      return;
    }

    try {
      setIsLoading(true);
      setErrorMessage("");

      const response = await axios.get(
        `${API_URL}/products`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const result = normalizeProducts(response.data);

      setProducts(
        result.filter(
          (product) => product && getProductId(product) != null
        )
      );
    } catch (error) {
      console.error("Failed to fetch products:", error);

      if (error.response?.status === 401) {
        clearUserData();
        navigate("/login", { replace: true });
        return;
      }

      setErrorMessage(
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message ||
        "Unable to load your products. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    API_URL,
    getToken,
    navigate,
    clearUserData
  ]);

  useEffect(() => {
    if (userData) {
      fetchProducts();
    }
  }, [userData, fetchProducts]);

  // ==========================================
  // CATEGORIES
  // ==========================================

  const categories = useMemo(() => {
    const available = products
      .map((product) => product.category)
      .filter(Boolean)
      .map((category) => String(category).trim());

    return [
      "All",
      ...new Set(available)
    ];
  }, [products]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredProducts = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const name = getProductName(product).toLowerCase();

      const category = String(
        product.category || ""
      ).toLowerCase();

      const sku = String(
        product.sku || ""
      ).toLowerCase();

      const id = String(
        getProductId(product)
      ).toLowerCase();

      const color = String(
        product.color || product.colors || ""
      ).toLowerCase();

      const size = String(
        product.size || product.sizes || ""
      ).toLowerCase();

      const matchesSearch =
        !term ||
        name.includes(term) ||
        category.includes(term) ||
        sku.includes(term) ||
        id.includes(term) ||
        color.includes(term) ||
        size.includes(term);

      const matchesCategory =
        categoryFilter === "All" ||
        String(product.category || "") === categoryFilter;

      const quantity = getQuantity(product);

      const matchesStock =
        stockFilter === "All" ||
        (stockFilter === "Available" && quantity > 5) ||
        (stockFilter === "Low" && quantity > 0 && quantity <= 5) ||
        (stockFilter === "Out" && quantity <= 0);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStock
      );
    });
  }, [
    products,
    searchQuery,
    categoryFilter,
    stockFilter
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, stockFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE)
  );

  // Keep the current page valid after deleting products.
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;

    return filteredProducts.slice(
      start,
      start + PAGE_SIZE
    );
  }, [filteredProducts, currentPage]);

  // ==========================================
  // INVENTORY STATISTICS
  // ==========================================

  const statistics = useMemo(() => {
    const total = products.length;

    const inStock = products.filter(
      (product) => getQuantity(product) > 5
    ).length;

    const lowStock = products.filter(
      (product) =>
        getQuantity(product) > 0 &&
        getQuantity(product) <= 5
    ).length;

    const outOfStock = products.filter(
      (product) => getQuantity(product) <= 0
    ).length;

    const totalUnits = products.reduce(
      (sum, product) => sum + getQuantity(product),
      0
    );

    const inventoryCost = products.reduce(
      (sum, product) =>
        sum +
        getPurchasePrice(product) *
        getQuantity(product),
      0
    );

    const potentialRevenue = products.reduce(
      (sum, product) =>
        sum +
        getSalesPrice(product) *
        getQuantity(product),
      0
    );

    return {
      total,
      inStock,
      lowStock,
      outOfStock,
      totalUnits,
      inventoryCost,
      potentialRevenue,
      potentialProfit: potentialRevenue - inventoryCost
    };
  }, [products]);

  // ==========================================
  // NAVIGATION
  // ==========================================

  const menuItems = [
    {
      icon: FiHome,
      label: "Dashboard",
      path: "/owner-dashboard"
    },
    {
      icon: FiShoppingCart,
      label: "Expenses",
      path: "/owner/expenses"
    },
    {
      icon: FiBox,
      label: "Products",
      path: "/products"
    },
    {
      icon: FiUsers,
      label: "shopkeepers",
      path: "/owner/users"
    },
    {
      icon: FiHelpCircle,
      label: "Help & Support",
      path: "/help"
    }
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
    navigate("/login", { replace: true });
  };

  // ==========================================
  // PRODUCT ACTIONS
  // ==========================================

  // Opens the Add Product form.
  const handleAddProduct = () => {
    if (!getToken()) {
      navigate("/login", { replace: true });
      return;
    }

    navigate("/products/add");
  };

  const handleEditProduct = (id) => {
    if (id == null) return;
    navigate(`/products/edit/${id}`);
  };

  const handleViewProduct = (id) => {
    if (id == null) return;
    navigate(`/products/${id}`);
  };

  const handleDeleteProduct = async (id) => {
    const token = getToken();

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    if (id == null) {
      window.alert("Product ID is missing.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this product? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      await axios.delete(
        `${API_URL}/products/${id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setProducts((previous) =>
        previous.filter(
          (product) =>
            String(getProductId(product)) !== String(id)
        )
      );

      setErrorMessage("");
    } catch (error) {
      console.error("Delete product error:", error);

      if (error.response?.status === 401) {
        clearUserData();
        navigate("/login", { replace: true });
        return;
      }

      window.alert(
        error.response?.data?.error ||
        error.response?.data?.message ||
        "Failed to delete product. Please try again."
      );
    }
  };

  // ==========================================
  // CSV EXPORT
  // ==========================================

  const handleExport = () => {
    if (!filteredProducts.length) {
      window.alert("There are no products to export.");
      return;
    }

    const headers = [
      "Product",
      "Category",
      "SKU",
      "Size",
      "Color",
      "Quantity",
      "Purchase Price",
      "Selling Price",
      "Potential Profit",
      "Stock Status"
    ];

    const escapeCSV = (value) => {
      const safe = String(value ?? "");
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const rows = filteredProducts.map((product) => {
      const quantity = getQuantity(product);
      const buyPrice = getPurchasePrice(product);
      const sellPrice = getSalesPrice(product);

      return [
        getProductName(product),
        product.category || "",
        product.sku || "",
        getProductSizes(product),
        getProductColors(product),
        quantity,
        buyPrice,
        sellPrice,
        (sellPrice - buyPrice) * quantity,
        getStockStatus(quantity).label
      ];
    });

    const csv = [
      headers,
      ...rows
    ]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `bie-store-products-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  // ==========================================
  // CLEAR FILTERS
  // ==========================================

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("All");
    setStockFilter("All");
    setCurrentPage(1);
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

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

  if (!userData) {
    return null;
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27251F]">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex min-h-screen">

        {/* SIDEBAR */}

        <aside
          className={`
            fixed inset-y-0 left-0 z-50 w-[270px]
            bg-[#201F1B] text-white
            flex flex-col
            transform transition-transform duration-300
            lg:translate-x-0 lg:static lg:shrink-0
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          `}
        >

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
                  Clothing inventory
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

        {/* MAIN CONTENT */}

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
                      Products
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                    Products & Inventory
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

          {/* PAGE BODY */}

          <main className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">

            {/* INTRODUCTION */}

            <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 mb-8">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] font-bold text-[#B88A45] mb-3">
                  BIE STORE / STOCK CONTROL
                </p>
{/* 
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Your fashion business,
                  <br className="hidden sm:block" />

                  <span className="text-[#B88A45]">
                    organized beautifully.
                  </span>
                </h1> */}

                <p className="text-sm text-gray-500 mt-3 max-w-xl">
                  Manage your clothes, sizes, colours, prices and
                  stock levels from one simple workspace.
                </p>

                <div className="flex items-center gap-2 text-xs text-gray-400 mt-4">
                  <FiCalendar />

                  {new Date().toLocaleDateString("en-TZ", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* <button
                  type="button"
                  onClick={fetchProducts}
                  disabled={isLoading}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold disabled:opacity-50"
                >
                  <FiRefreshCw className={isLoading ? "animate-spin" : ""} />
                  Refresh
                </button> */}

                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#27251F] text-white hover:bg-[#403D35] text-sm font-bold shadow-lg transition"
                >
                  <FiPlus size={18} />
                  Add New Product
                </button>
              </div>
            </section>

            {/* ERROR MESSAGE */}

            {errorMessage && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
                <FiAlertCircle className="text-red-600 mt-0.5" />

                <div className="flex-1">
                  <p className="text-sm font-bold text-red-800">
                    Products could not be loaded
                  </p>

                  <p className="text-sm text-red-700 mt-1">
                    {errorMessage}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchProducts}
                  className="text-sm font-bold text-red-700 underline"
                >
                  Retry
                </button>
              </div>
            )}

            {/* STATISTICS */}

            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
              <StatCard
                title="Total products"
                value={statistics.total}
                description={`${statistics.totalUnits} total clothing units`}
                icon={<FiPackage />}
                iconBg="bg-[#F5EBD9]"
                iconColor="text-[#A87A36]"
              />

              <StatCard
                title="Available products"
                value={statistics.inStock}
                description="Products with more than 5 units"
                icon={<FiBox />}
                iconBg="bg-emerald-50"
                iconColor="text-emerald-600"
              />

              <StatCard
                title="Low stock alerts"
                value={statistics.lowStock}
                description="Products needing attention"
                icon={<FiAlertCircle />}
                iconBg="bg-amber-50"
                iconColor="text-amber-600"
              />

              <StatCard
                title="Out of stock"
                value={statistics.outOfStock}
                description="Products that need restocking"
                icon={<FiLayers />}
                iconBg="bg-red-50"
                iconColor="text-red-600"
              />
            </section>

            {/* FINANCIAL OVERVIEW */}

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
              <div className="bg-[#27251F] text-white p-6 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-300">
                    Inventory purchase value
                  </p>

                  <FiDollarSign className="text-[#D9A85A]" size={21} />
                </div>

                <h3 className="text-2xl font-black mt-5 break-words">
                  {formatCurrency(statistics.inventoryCost)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Total cost of current stock
                </p>
              </div>

              <div className="bg-white border border-gray-200 p-6 rounded-2xl">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">
                    Potential sales value
                  </p>

                  <FiTrendingUp className="text-blue-600" size={21} />
                </div>

                <h3 className="text-2xl font-black mt-5 break-words">
                  {formatCurrency(statistics.potentialRevenue)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  If all current stock is sold at listed prices
                </p>
              </div>

              <div className="bg-white border border-gray-200 p-6 rounded-2xl">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">
                    Potential gross profit
                  </p>

                  <FiArrowUpRight className="text-emerald-600" size={21} />
                </div>

                <h3 className="text-2xl font-black mt-5 text-emerald-600 break-words">
                  {formatCurrency(statistics.potentialProfit)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Potential sales value minus purchase value
                </p>
              </div>
            </section>

            {/* INVENTORY SECTION */}

            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

              {/* SECTION HEADER */}

              <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black">
                    Clothing inventory
                  </h2>

                  <p className="text-xs text-gray-400 mt-1">
                    View and manage all products in your store.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {/* <button
                    type="button"
                    onClick={handleExport}
                    className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold hover:bg-gray-50"
                  >
                    <FiDownload />
                    Export CSV
                  </button> */}

                  <button
                    type="button"
                    onClick={handleAddProduct}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#D9A85A] text-[#27251F] rounded-xl text-sm font-bold hover:bg-[#c99a4b]"
                  >
                    <FiPlus />
                    Add Product
                  </button>
                </div>
              </div>

              {/* SEARCH AND FILTER */}

              <div className="p-5 sm:p-6 bg-[#FCFBF9] border-b border-gray-100">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px_180px] gap-3">
                  <div className="relative">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search product name, SKU, size or colour..."
                      className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20"
                    />
                  </div>

                  <div className="relative">
                    <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />

                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="w-full appearance-none pl-10 pr-3 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A]"
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category === "All" ? "All categories" : category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative">
                    <FiSliders className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />

                    <select
                      value={stockFilter}
                      onChange={(e) => setStockFilter(e.target.value)}
                      className="w-full appearance-none pl-10 pr-3 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#D9A85A]"
                    >
                      <option value="All">All stock status</option>
                      <option value="Available">In stock</option>
                      <option value="Low">Low stock</option>
                      <option value="Out">Out of stock</option>
                    </select>
                  </div>
                </div>

                {(searchQuery || categoryFilter !== "All" || stockFilter !== "All") && (
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-xs text-gray-500">
                      Showing filtered products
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

              {/* PRODUCT TABLE */}

              {isLoading && products.length === 0 ? (
                <div className="py-20 text-center">
                  <div className="w-10 h-10 border-4 border-[#D9A85A] border-t-transparent rounded-full animate-spin mx-auto" />

                  <p className="mt-4 text-sm text-gray-500">
                    Loading your clothing inventory...
                  </p>
                </div>
              ) : paginatedProducts.length === 0 ? (
                <div className="py-20 px-6 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-[#F5EBD9] text-[#A87A36] flex items-center justify-center mx-auto">
                    <FiShoppingBag size={30} />
                  </div>

                  <h3 className="text-lg font-black mt-5">
                    {products.length === 0
                      ? "Your store is waiting for products"
                      : "No matching products found"}
                  </h3>

                  <p className="text-sm text-gray-400 mt-2 max-w-md mx-auto">
                    {products.length === 0
                      ? "Start adding your clothes, sizes, colours and prices to manage your BIE STORE inventory."
                      : "Try another search or change your filters."}
                  </p>

                  {products.length === 0 ? (
                    <button
                      type="button"
                      onClick={handleAddProduct}
                      className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#27251F] text-white font-bold text-sm"
                    >
                      <FiPlus />
                      Add your first product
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
                  <table className="w-full min-w-[950px] text-left">
                    <thead className="bg-[#FCFBF9] text-[11px] uppercase tracking-wider text-gray-400">
                      <tr>
                        <th className="px-6 py-4 font-bold">Product</th>
                        <th className="px-4 py-4 font-bold">Category</th>
                        <th className="px-4 py-4 font-bold">Size / Colour</th>
                        <th className="px-4 py-4 font-bold">Purchase price</th>
                        <th className="px-4 py-4 font-bold">Selling price</th>
                        <th className="px-4 py-4 font-bold">Stock</th>
                        <th className="px-4 py-4 font-bold">Status</th>
                        <th className="px-6 py-4 text-right font-bold">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {paginatedProducts.map((product) => {
                        const id = getProductId(product);
                        const quantity = getQuantity(product);
                        const purchasePrice = getPurchasePrice(product);
                        const salesPrice = getSalesPrice(product);
                        const profit = salesPrice - purchasePrice;
                        const status = getStockStatus(quantity);

                        return (
                          <tr
                            key={id}
                            className="hover:bg-[#FCFBF9] transition-colors"
                          >
                            {/* PRODUCT */}

                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 border border-gray-100">
                                  <img
                                    src={getProductImage(product)}
                                    alt={getProductName(product)}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = DEFAULT_IMAGE;
                                    }}
                                  />
                                </div>

                                <div className="min-w-0">
                                  <p className="font-bold text-sm text-gray-800 max-w-[190px] truncate">
                                    {getProductName(product)}
                                  </p>

                                  <p className="text-[11px] text-gray-400 mt-1">
                                    SKU: {product.sku || "Not assigned"}
                                  </p>

                                  <p className="text-[10px] text-gray-400 mt-1">
                                    Added: {formatDate(product.createdAt)}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* CATEGORY */}

                            <td className="px-4 py-4">
                              <span className="inline-flex items-center px-3 py-1.5 bg-[#F5EBD9] text-[#91682E] rounded-full text-xs font-bold">
                                {product.category || "Uncategorized"}
                              </span>
                            </td>

                            {/* SIZE / COLOUR */}

                            <td className="px-4 py-4">
                              <p className="text-xs font-semibold text-gray-700">
                                Size: {getProductSizes(product)}
                              </p>

                              <p className="text-xs text-gray-400 mt-1">
                                Colour: {getProductColors(product)}
                              </p>
                            </td>

                            {/* PURCHASE PRICE */}

                            <td className="px-4 py-4">
                              <p className="text-sm font-semibold text-gray-700">
                                {formatCurrency(purchasePrice)}
                              </p>
                            </td>

                            {/* SELLING PRICE */}

                            <td className="px-4 py-4">
                              <p className="text-sm font-bold text-gray-900">
                                {formatCurrency(salesPrice)}
                              </p>

                              <p className={`text-[10px] mt-1 font-semibold ${
                                profit >= 0
                                  ? "text-emerald-600"
                                  : "text-red-500"
                              }`}>
                                {profit >= 0 ? "+" : ""}
                                {formatCurrency(profit)} / unit
                              </p>
                            </td>

                            {/* STOCK */}

                            <td className="px-4 py-4">
                              <span className="font-black text-lg text-gray-800">
                                {quantity}
                              </span>

                              <span className="text-[10px] text-gray-400 ml-1">
                                units
                              </span>
                            </td>

                            {/* STATUS */}

                            <td className="px-4 py-4">
                              <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold border ${status.color}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                                {status.label}
                              </span>
                            </td>

                            {/* ACTIONS */}

                            <td className="px-6 py-4">
                              <div className="flex justify-end items-center gap-1">
                                <ActionButton
                                  title="View product"
                                  onClick={() => handleViewProduct(id)}
                                  icon={<FiEye />}
                                />

                                <ActionButton
                                  title="Edit product"
                                  onClick={() => handleEditProduct(id)}
                                  icon={<FiEdit />}
                                />

                                <ActionButton
                                  title="Delete product"
                                  onClick={() => handleDeleteProduct(id)}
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
                    {filteredProducts.length === 0
                      ? 0
                      : (currentPage - 1) * PAGE_SIZE + 1}

                    {" - "}

                    {Math.min(
                      currentPage * PAGE_SIZE,
                      filteredProducts.length
                    )}
                  </span>

                  {" "}of{" "}

                  <span className="font-bold text-gray-700">
                    {filteredProducts.length}
                  </span>

                  {" "}products
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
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

            {/* STOCK ALERTS */}

            <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white text-amber-600 flex items-center justify-center">
                    <FiAlertCircle size={20} />
                  </div>

                  <div>
                    <h3 className="font-black text-amber-900">
                      Restock reminder
                    </h3>

                    <p className="text-xs text-amber-800 mt-1">
                      You have {statistics.lowStock} products with 5 or fewer units remaining.
                    </p>

                    <button
                      type="button"
                      onClick={() => setStockFilter("Low")}
                      className="text-xs font-bold text-amber-900 mt-3 underline"
                    >
                      View low-stock products
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[#F5EBD9] border border-[#E9D7B8]">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white text-[#A87A36] flex items-center justify-center">
                    <FiTrendingUp size={20} />
                  </div>

                  <div>
                    <h3 className="font-black text-[#765324]">
                      Keep growing BIE STORE
                    </h3>

                    <p className="text-xs text-[#8C6938] mt-1">
                      Keep your product prices and stock quantities up to date to improve inventory management.
                    </p>

                    <button
                      type="button"
                      onClick={handleAddProduct}
                      className="text-xs font-bold text-[#765324] mt-3 underline"
                    >
                      Add another product
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* FOOTER */}

            <footer className="mt-10 py-6 border-t border-gray-200 flex flex-col sm:flex-row justify-between gap-3 text-xs text-gray-400">
              <p>
                © {new Date().getFullYear()} BIE STORE. All rights reserved.
              </p>

              <p className="font-semibold tracking-wider">
                STYLE • QUALITY • CONFIDENCE
              </p>
            </footer>

          </main>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// STATISTIC CARD
// ==========================================

const StatCard = ({
  title,
  value,
  description,
  icon,
  iconBg,
  iconColor
}) => (
  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs text-gray-500 font-semibold">
          {title}
        </p>

        <h3 className="text-3xl font-black mt-3 text-[#27251F]">
          {value}
        </h3>
      </div>

      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl ${iconBg} ${iconColor}`}>
        {icon}
      </div>
    </div>

    <p className="text-[11px] text-gray-400 mt-4">
      {description}
    </p>
  </div>
);

// ==========================================
// ACTION BUTTON
// ==========================================

const ActionButton = ({
  title,
  icon,
  onClick,
  danger = false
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

export default Products;
