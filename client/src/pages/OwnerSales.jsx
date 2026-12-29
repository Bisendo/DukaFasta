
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
  FiHome,
  FiUsers,
  FiBox,
  FiShoppingCart,
  FiPlus,
  FiBarChart2,
  FiDollarSign,
  FiAlertCircle,
  FiCheckCircle,
  FiRefreshCw,
  FiPrinter,
  FiPackage,
  FiEye,
  FiCalendar,
  FiSearch,
  FiX,
  FiTrendingUp,
  FiEdit2,
  FiLogOut,
  FiMenu,
  FiChevronRight,
  FiUser,
  FiMail,
  FiPhone,
  FiSettings,
  FiClipboard
} from "react-icons/fi";

// =====================================================
// CONFIGURATION
// =====================================================

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=300&h=300&fit=crop";

const COLORS = {
  dark: "#151515",
  orange: "#F97316",
  background: "#F7F7F7"
};

// =====================================================
// AUTHENTICATION HELPERS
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

const getUserId = (user) =>
  user?.id ??
  user?.userId ??
  user?._id ??
  localStorage.getItem("userId") ??
  null;

const getInitials = (firstName, lastName) =>
  `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "BI";

// =====================================================
// PRODUCT HELPERS
// =====================================================

const getProductId = (product) =>
  product?.id ??
  product?.productId ??
  product?._id ??
  null;

const getProductName = (product) =>
  product?.name ||
  product?.productName ||
  product?.title ||
  product?.description ||
  "Unnamed Product";

const getPurchasePrice = (product) =>
  Number(
    product?.purchasePrice ??
    product?.buyingPrice ??
    product?.costPrice ??
    product?.buyPrice ??
    0
  ) || 0;

const getSalesPrice = (product) =>
  Number(
    product?.salesPrice ??
    product?.sellingPrice ??
    product?.sellPrice ??
    product?.price ??
    0
  ) || 0;

const getQuantity = (product) =>
  Math.max(
    0,
    Number(
      product?.stockQuantity ??
      product?.quantity ??
      product?.stock ??
      0
    ) || 0
  );

const getSizes = (product) => {
  const value =
    product?.sizes ??
    product?.size ??
    product?.availableSizes;

  return Array.isArray(value)
    ? value.join(", ")
    : value || "Not specified";
};

const getColors = (product) => {
  const value =
    product?.colors ??
    product?.color ??
    product?.availableColors;

  return Array.isArray(value)
    ? value.join(", ")
    : value || "Not specified";
};

const getStockStatus = (quantity) => {
  const qty = Number(quantity) || 0;

  if (qty <= 0) {
    return {
      label: "Out of Stock",
      style: "bg-red-50 text-red-600"
    };
  }

  if (qty <= 5) {
    return {
      label: "Low Stock",
      style: "bg-amber-50 text-amber-700"
    };
  }

  return {
    label: "In Stock",
    style: "bg-emerald-50 text-emerald-700"
  };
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

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  return `${API_URL}/${image.replace(/^\/+/, "")}`;
};

// =====================================================
// SALES HELPERS
// =====================================================

const getSaleProductId = (sale) =>
  sale?.productId ??
  sale?.Product?.id ??
  sale?.Product?._id ??
  sale?.product?.id ??
  sale?.product?._id ??
  null;

const getSaleRevenue = (sale) => {
  const total = Number(sale?.totalPrice);

  if (Number.isFinite(total)) {
    return total;
  }

  return (
    Number(sale?.unitSellPrice || 0) *
    Number(sale?.quantity || 0)
  );
};

const getSaleProfit = (sale) => {
  const profit = Number(sale?.profit);

  if (Number.isFinite(profit)) {
    return profit;
  }

  return (
    (
      Number(sale?.unitSellPrice || 0) -
      Number(sale?.unitBuyPrice || 0)
    ) * Number(sale?.quantity || 0)
  );
};

const getSaleDate = (sale) =>
  sale?.createdAt ||
  sale?.created_at ||
  sale?.saleDate ||
  sale?.date ||
  null;

const getShopkeeperId = (shopkeeper) =>
  shopkeeper?.id ??
  shopkeeper?.userId ??
  shopkeeper?._id ??
  null;

// =====================================================
// FORMATTING
// =====================================================

const formatTZS = (amount) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const formatDate = (date) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }

  return parsed.toLocaleDateString("en-TZ", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const formatLongDate = () =>
  new Date().toLocaleDateString("en-TZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

// =====================================================
// API RESPONSE HELPERS
// =====================================================

const getArrayData = (response, type = "") => {
  if (Array.isArray(response)) {
    return response;
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const possibleArrays = [
    response[type],
    response.data,
    response.data?.[type],
    response.data?.data,
    response.rows,
    response.results,
    response.items,
    type === "shopkeepers" ? response.users : null,
    type === "shopkeepers" ? response.data?.users : null
  ];

  return possibleArrays.find(Array.isArray) || [];
};

const getErrorMessage = (error) => {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }

  if (error.response?.data?.error) {
    return error.response.data.error;
  }

  if (error.response?.status === 404) {
    return "API endpoint not found. Check your backend route.";
  }

  if (error.response?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }

  if (error.response?.status === 403) {
    return "You do not have permission to access this resource.";
  }

  if (error.response?.status === 500) {
    return "Server error. Check your backend and database connection.";
  }

  if (error.code === "ERR_NETWORK") {
    return "Cannot connect to the backend. Check your API URL and server.";
  }

  return error.message || "Something went wrong.";
};

// =====================================================
// SMALL COMPONENTS
// =====================================================

const StatCard = ({
  title,
  value,
  description,
  icon: Icon,
  color = "orange"
}) => {
  const colors = {
    orange: "bg-orange-50 text-orange-600",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600",
    amber: "bg-amber-50 text-amber-600"
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-stone-500">
            {title}
          </p>

          <h3 className="mt-3 break-words text-2xl font-black text-[#151515] sm:text-3xl">
            {value}
          </h3>

          <p className="mt-3 text-xs text-stone-400">
            {description}
          </p>
        </div>

        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${colors[color]}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
};

const FinancialCard = ({
  title,
  value,
  description,
  icon: Icon,
  color = "orange"
}) => {
  const colors = {
    orange: "bg-orange-50 text-orange-600",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600"
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-stone-500">
          {title}
        </p>

        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colors[color]}`}>
          <Icon size={19} />
        </div>
      </div>

      <h3 className="mt-5 break-words text-xl font-black text-[#151515] sm:text-2xl">
        {value}
      </h3>

      <p className="mt-2 text-xs text-stone-400">
        {description}
      </p>
    </div>
  );
};

const SectionHeading = ({
  title,
  description,
  icon: Icon
}) => (
  <div className="flex items-center gap-3">
    {Icon && (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
        <Icon size={21} />
      </div>
    )}

    <div>
      <h2 className="text-lg font-black text-[#151515] sm:text-xl">
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-xs text-stone-400">
          {description}
        </p>
      )}
    </div>
  </div>
);

const Modal = ({
  title,
  onClose,
  children
}) => (
  <div
    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        onClose();
      }
    }}
  >
    <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[2px] text-orange-500">
            BIE STORE MANAGEMENT
          </p>

          <h2 className="mt-1 text-xl font-black text-[#151515]">
            {title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100"
          aria-label="Close modal"
        >
          <FiX size={20} />
        </button>
      </div>

      {children}
    </div>
  </div>
);

const DataTable = ({
  title,
  description,
  icon: Icon,
  data,
  columns,
  renderCell,
  emptyMessage = "No records available."
}) => {
  const safeData = Array.isArray(data) ? data : [];

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-stone-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <SectionHeading
          title={title}
          description={description}
          icon={Icon}
        />

        <span className="w-fit rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-600">
          {safeData.length} Records
        </span>
      </div>

      {safeData.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <FiClipboard className="mx-auto text-4xl text-stone-300" />

          <p className="mt-3 text-sm font-semibold text-stone-500">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-stone-50 text-[10px] uppercase tracking-wider text-stone-500">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    className="px-5 py-4 font-bold"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100">
              {safeData.map((item, index) => (
                <tr
                  key={
                    item?.id ??
                    item?._id ??
                    item?.userId ??
                    index
                  }
                  className="transition hover:bg-stone-50"
                >
                  {columns.map((column) => (
                    <td
                      key={column}
                      className="px-5 py-4 text-sm text-stone-700"
                    >
                      {renderCell
                        ? renderCell(item, column)
                        : String(item?.[column] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

// =====================================================
// OWNER DASHBOARD
// =====================================================

const OwnerDashboard = () => {
  const navigate = useNavigate();

  // ===================================================
  // AUTHENTICATION
  // ===================================================

  const [token] = useState(getToken);

  const [owner, setOwner] = useState(() => getStoredUser());

  const ownerId = useMemo(
    () => getUserId(owner),
    [owner]
  );

  // ===================================================
  // DATA STATES
  // ===================================================

  const [shopkeepersList, setShopkeepersList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [salesList, setSalesList] = useState([]);

  // ===================================================
  // UI STATES
  // ===================================================

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [notification, setNotification] = useState(null);

  const [productSearch, setProductSearch] = useState("");
  const [productStockFilter, setProductStockFilter] = useState("All");

  const [showShopkeeperModal, setShowShopkeeperModal] = useState(false);
  const [showSaleModal, setShowSaleModal] = useState(false);

  // ===================================================
  // FORMS
  // ===================================================

  const [shopkeeperForm, setShopkeeperForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    password: ""
  });

  const [saleForm, setSaleForm] = useState({
    productId: "",
    quantity: "",
    shopkeeperId: ""
  });

  // ===================================================
  // NOTIFICATIONS
  // ===================================================

  const showNotification = useCallback(
    (message, type = "success", details = "") => {
      setNotification({
        message,
        type,
        details
      });
    },
    []
  );

  useEffect(() => {
    if (!notification) return;

    const timer = window.setTimeout(() => {
      setNotification(null);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [notification]);

  // ===================================================
  // AUTH HEADERS
  // ===================================================

  const getAuthConfig = useCallback(() => ({
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  }), [token]);

  // ===================================================
  // LOGOUT
  // ===================================================

  const handleLogout = useCallback(() => {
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
    ].forEach((key) => {
      localStorage.removeItem(key);
    });

    navigate("/login", { replace: true });
  }, [navigate]);

  // ===================================================
  // FETCH DASHBOARD DATA
  // ===================================================

  const fetchDashboardData = useCallback(
    async (showLoader = false) => {
      const storedUser = getStoredUser();
      const currentOwnerId = getUserId(storedUser);

      if (!token || !storedUser || !currentOwnerId) {
        handleLogout();
        return false;
      }

      if (!API_URL) {
        showNotification(
          "API configuration is missing.",
          "error",
          "Check your config.js file."
        );

        setLoading(false);
        return false;
      }

      setOwner(storedUser);

      if (showLoader) {
        setLoading(true);
      }

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      };

      const requests = [
        {
          name: "Shopkeepers",
          url: `${API_URL}/users/shopkeepers/${currentOwnerId}`,
          type: "shopkeepers"
        },
        {
          name: "Products",
          url: `${API_URL}/products`,
          type: "products"
        },
        {
          name: "Sales",
          url: `${API_URL}/sales/owner/${currentOwnerId}`,
          type: "sales"
        }
      ];

      try {
        const results = await Promise.allSettled(
          requests.map((request) =>
            axios.get(request.url, config)
          )
        );

        const failedRequests = [];
        let unauthorized = false;

        results.forEach((result, index) => {
          const request = requests[index];

          if (result.status === "fulfilled") {
            const normalizedData = getArrayData(
              result.value.data,
              request.type
            );

            if (request.type === "shopkeepers") {
              setShopkeepersList(normalizedData);
            }

            if (request.type === "products") {
              setProductsList(
                normalizedData.filter(
                  (product) =>
                    product &&
                    getProductId(product) != null
                )
              );
            }

            if (request.type === "sales") {
              setSalesList(normalizedData);
            }

            console.log(
              `${request.name} API response:`,
              result.value.data
            );
          } else {
            const error = result.reason;

            console.error(`${request.name} API error:`, {
              url: request.url,
              status: error.response?.status,
              data: error.response?.data,
              message: error.message
            });

            if (error.response?.status === 401) {
              unauthorized = true;
            } else {
              failedRequests.push(
                `${request.name}: ${getErrorMessage(error)}`
              );
            }
          }
        });

        if (unauthorized) {
          handleLogout();
          return false;
        }

        if (failedRequests.length > 0) {
          showNotification(
            "Some dashboard information could not be loaded.",
            "error",
            failedRequests.join(" | ")
          );

          return false;
        }

        return true;

      } catch (error) {
        console.error("Dashboard fetch error:", error);

        showNotification(
          "Unable to load dashboard data.",
          "error",
          getErrorMessage(error)
        );

        return false;

      } finally {
        setLoading(false);
      }
    },
    [token, handleLogout, showNotification]
  );

  // ===================================================
  // INITIAL FETCH
  // ===================================================

  useEffect(() => {
    if (!token || !getUserId(getStoredUser())) {
      navigate("/login", { replace: true });
      return;
    }

    fetchDashboardData(true);
  }, [token, navigate, fetchDashboardData]);

  // ===================================================
  // REFRESH
  // ===================================================

  const refreshData = async () => {
    if (refreshing) return;

    setRefreshing(true);

    try {
      const success = await fetchDashboardData(false);

      if (success) {
        showNotification(
          "Dashboard refreshed successfully.",
          "success"
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  // ===================================================
  // FINANCIAL CALCULATIONS
  // ===================================================

  const totals = useMemo(() => {
    const totalBuyPrice = productsList.reduce(
      (sum, product) =>
        sum +
        getPurchasePrice(product) * getQuantity(product),
      0
    );

    const totalSellPrice = productsList.reduce(
      (sum, product) =>
        sum +
        getSalesPrice(product) * getQuantity(product),
      0
    );

    const totalRevenue = salesList.reduce(
      (sum, sale) =>
        sum + getSaleRevenue(sale),
      0
    );

    const totalProfit = salesList.reduce(
      (sum, sale) =>
        sum + getSaleProfit(sale),
      0
    );

    return {
      totalBuyPrice,
      totalSellPrice,
      totalRevenue,
      totalProfit
    };
  }, [productsList, salesList]);

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const inventoryStats = useMemo(() => {
    const totalUnits = productsList.reduce(
      (sum, product) =>
        sum + getQuantity(product),
      0
    );

    const inStock = productsList.filter(
      (product) => getQuantity(product) > 5
    ).length;

    const lowStock = productsList.filter((product) => {
      const quantity = getQuantity(product);
      return quantity > 0 && quantity <= 5;
    }).length;

    const outOfStock = productsList.filter(
      (product) => getQuantity(product) <= 0
    ).length;

    return {
      totalUnits,
      inStock,
      lowStock,
      outOfStock
    };
  }, [productsList]);

  // ===================================================
  // DASHBOARD STATISTICS
  // ===================================================

  const stats = useMemo(() => ({
    shopkeepers: shopkeepersList.length,
    products: productsList.length,
    sales: salesList.length
  }), [
    shopkeepersList,
    productsList,
    salesList
  ]);

  // ===================================================
  // RECENT SALES
  // ===================================================

  const recentSales = useMemo(() => {
    return [...salesList]
      .sort((a, b) => {
        const dateA = new Date(getSaleDate(a) || 0).getTime();
        const dateB = new Date(getSaleDate(b) || 0).getTime();

        return dateB - dateA;
      })
      .slice(0, 10);
  }, [salesList]);

  // ===================================================
  // PRODUCT SEARCH AND FILTER
  // ===================================================

  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();

    return productsList.filter((product) => {
      const matchesSearch =
        !term ||
        getProductName(product).toLowerCase().includes(term) ||
        String(product?.sku || "").toLowerCase().includes(term) ||
        String(product?.category || "").toLowerCase().includes(term) ||
        String(getProductId(product)).toLowerCase().includes(term) ||
        String(getColors(product)).toLowerCase().includes(term) ||
        String(getSizes(product)).toLowerCase().includes(term);

      const quantity = getQuantity(product);

      const matchesStock =
        productStockFilter === "All" ||
        (productStockFilter === "Available" && quantity > 5) ||
        (productStockFilter === "Low" && quantity > 0 && quantity <= 5) ||
        (productStockFilter === "Out" && quantity <= 0);

      return matchesSearch && matchesStock;
    });
  }, [
    productsList,
    productSearch,
    productStockFilter
  ]);

  // ===================================================
  // SELLER NAME
  // ===================================================

  const getSellerName = (sale) => {
    const sellerId =
      sale?.shopkeeperId ??
      sale?.User?.id ??
      sale?.User?._id ??
      sale?.shopkeeper?.id ??
      sale?.shopkeeper?._id ??
      sale?.sellerId ??
      sale?.seller?.id;

    if (
      sellerId != null &&
      String(sellerId) === String(ownerId)
    ) {
      return `${owner?.firstName || "Owner"} ${owner?.lastName || ""} (Owner)`.trim();
    }

    const shopkeeper = shopkeepersList.find(
      (item) =>
        String(getShopkeeperId(item)) === String(sellerId)
    );

    if (shopkeeper) {
      return `${shopkeeper.firstName || ""} ${shopkeeper.lastName || ""}`.trim() || "Shopkeeper";
    }

    const saleUser = sale?.User || sale?.shopkeeper;

    if (saleUser) {
      return `${saleUser.firstName || ""} ${saleUser.lastName || ""}`.trim() || "Shopkeeper";
    }

    return "Unknown Seller";
  };

  // ===================================================
  // NAVIGATION
  // ===================================================

  const handleAddProduct = () => {
    navigate("/products/add");
  };

  const handleViewProduct = (id) => {
    if (id == null) return;
    navigate(`/products/${id}`);
  };

  const handleEditProduct = (id) => {
    if (id == null) return;
    navigate(`/products/edit/${id}`);
  };

  const closeMobileMenu = () => {
    setMobileMenu(false);
  };

  // ===================================================
  // PRINT PRODUCTS
  // ===================================================

  const handlePrintProducts = () => {
    if (productsList.length === 0) {
      showNotification(
        "No products available to print.",
        "error"
      );
      return;
    }

    window.print();
  };

  // ===================================================
  // SHOPKEEPER FORM
  // ===================================================

  const handleShopkeeperChange = (event) => {
    const { name, value } = event.target;

    setShopkeeperForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const submitShopkeeper = async (event) => {
    event.preventDefault();

    if (submitting) return;

    if (!ownerId) {
      showNotification(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await axios.post(
        `${API_URL}/users/shopkeeper/${ownerId}`,
        shopkeeperForm,
        getAuthConfig()
      );

      const responseData = response.data || {};

      const newShopkeeper =
        responseData.shopkeeper ||
        responseData.user ||
        responseData.data ||
        responseData;

      if (
        newShopkeeper &&
        (
          newShopkeeper.id ||
          newShopkeeper._id ||
          newShopkeeper.userId
        )
      ) {
        setShopkeepersList((previous) => [
          ...previous,
          newShopkeeper
        ]);
      } else {
        await fetchDashboardData(false);
      }

      setShopkeeperForm({
        firstName: "",
        lastName: "",
        email: "",
        phoneNumber: "",
        password: ""
      });

      setShowShopkeeperModal(false);

      if (
        responseData.emailSent === false ||
        responseData.emailError
      ) {
        showNotification(
          "Shopkeeper created, but email was not sent.",
          "error",
          responseData.emailError || ""
        );
      } else {
        showNotification(
          "Shopkeeper created successfully.",
          "success"
        );
      }

    } catch (error) {
      console.error("Shopkeeper creation error:", error);

      showNotification(
        "Failed to create shopkeeper.",
        "error",
        getErrorMessage(error)
      );

    } finally {
      setSubmitting(false);
    }
  };

  // ===================================================
  // SALE FORM
  // ===================================================

  const handleSaleChange = (event) => {
    const { name, value } = event.target;

    setSaleForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const openSaleModal = () => {
    if (!ownerId) {
      showNotification(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    if (!productsList.some((product) => getQuantity(product) > 0)) {
      showNotification(
        "No products available.",
        "error",
        "Add products or restock before recording a sale."
      );
      return;
    }

    setSaleForm({
      productId: "",
      quantity: "",
      shopkeeperId: String(ownerId)
    });

    setShowSaleModal(true);
  };

  const submitSale = async (event) => {
    event.preventDefault();

    if (submitting) return;

    if (!ownerId) {
      showNotification(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    const selectedProduct = productsList.find(
      (product) =>
        String(getProductId(product)) === String(saleForm.productId)
    );

    if (!selectedProduct) {
      showNotification(
        "Please select a valid product.",
        "error"
      );
      return;
    }

    const sellerId = Number(saleForm.shopkeeperId);

    if (!Number.isInteger(sellerId) || sellerId <= 0) {
      showNotification(
        "Please select who made this sale.",
        "error"
      );
      return;
    }

    const validSeller =
      String(sellerId) === String(ownerId) ||
      shopkeepersList.some(
        (shopkeeper) =>
          String(getShopkeeperId(shopkeeper)) === String(sellerId)
      );

    if (!validSeller) {
      showNotification(
        "Invalid seller selected.",
        "error"
      );
      return;
    }

    const quantity = Number(saleForm.quantity);

    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > getQuantity(selectedProduct)
    ) {
      showNotification(
        "Invalid sale quantity.",
        "error",
        `Available stock: ${getQuantity(selectedProduct)}`
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await axios.post(
        `${API_URL}/sales`,
        {
          productId: Number(saleForm.productId),
          quantity,
          shopkeeperId: sellerId
        },
        getAuthConfig()
      );

      const responseData = response.data || {};

      const newSale =
        responseData.sale ||
        responseData.data?.sale ||
        responseData.data ||
        responseData;

      if (
        newSale &&
        typeof newSale === "object" &&
        (
          newSale.id ||
          newSale._id ||
          newSale.productId
        )
      ) {
        setSalesList((previous) => [
          ...previous,
          newSale
        ]);
      }

      setShowSaleModal(false);

      setSaleForm({
        productId: "",
        quantity: "",
        shopkeeperId: ""
      });

      showNotification(
        "Sale recorded successfully.",
        "success"
      );

      // Reload products and sales from the database.
      await fetchDashboardData(false);

    } catch (error) {
      console.error("Sale creation error:", {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      showNotification(
        "Failed to create sale.",
        "error",
        getErrorMessage(error)
      );

    } finally {
      setSubmitting(false);
    }
  };

  // ===================================================
  // USER INFORMATION
  // ===================================================

  const fullName = [
    owner?.firstName,
    owner?.lastName
  ].filter(Boolean).join(" ") || "BIE STORE OWNER";

  const initials = getInitials(
    owner?.firstName,
    owner?.lastName
  );

  // ===================================================
  // LOADING SCREEN
  // ===================================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7]">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-stone-200 border-t-orange-500" />

          <p className="mt-4 text-sm font-bold text-stone-600">
            Preparing your BIE STORE dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (!owner) return null;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="min-h-screen bg-[#F7F7F7] text-[#151515]">

      {/* =================================================
          PRINT STYLES
      ================================================= */}

      <style>
        {`
          @media print {
            @page {
              size: landscape;
              margin: 12mm;
            }

            body * {
              visibility: hidden !important;
            }

            #products-print-area,
            #products-print-area * {
              visibility: visible !important;
            }

            #products-print-area {
              display: block !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              background: white !important;
              color: black !important;
            }

            #products-print-area .no-print {
              display: none !important;
            }

            #products-print-area table {
              width: 100% !important;
              border-collapse: collapse !important;
              font-size: 9px !important;
            }

            #products-print-area th,
            #products-print-area td {
              border: 1px solid #999 !important;
              padding: 7px 5px !important;
              color: black !important;
            }

            #products-print-area thead {
              display: table-header-group;
            }

            #products-print-area tr {
              break-inside: avoid;
            }

            #products-print-area img {
              width: 45px !important;
              height: 45px !important;
              object-fit: cover !important;
            }

            #products-print-area .print-title {
              display: block !important;
            }
          }
        `}
      </style>

      {/* =================================================
          MOBILE OVERLAY
      ================================================= */}

      {mobileMenu && (
        <div
          onClick={closeMobileMenu}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      {/* =================================================
          SIDEBAR
      ================================================= */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#111111] text-white transition-transform duration-300 ${
          mobileMenu
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >

        {/* BRAND */}

        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div>
            <h1 className="text-2xl font-black tracking-[3px]">
              BIE<span className="text-orange-500">.</span>STORE
            </h1>

            <p className="mt-1 text-[9px] font-semibold tracking-[3px] text-stone-500">
              STYLE • QUALITY • CONFIDENCE
            </p>
          </div>

          <button
            type="button"
            onClick={closeMobileMenu}
            className="rounded-lg p-2 text-stone-300 hover:bg-white/10 lg:hidden"
            aria-label="Close menu"
          >
            <FiX size={22} />
          </button>
        </div>

        {/* OWNER SUMMARY */}

        <div className="border-b border-white/10 px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-lg font-black text-white">
              {initials}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {fullName}
              </p>

              <p className="mt-1 text-xs capitalize text-stone-400">
                Owner Account
              </p>
            </div>
          </div>
        </div>

        {/* SIDEBAR NAVIGATION */}

        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Main Menu
          </p>

          <a
            href="#dashboard"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/10"
          >
            <FiHome size={19} />
            Dashboard
          </a>

          <a
            href="#products"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiBox size={19} />
            Products
          </a>

          <a
            href="#shopkeepers"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiUsers size={19} />
            Shopkeepers
          </a>

          <a
            href="#sales"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiShoppingCart size={19} />
            Sales
          </a>

          <div className="my-6 border-t border-white/10" />

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Management
          </p>

          <Link
            to="/owner/reports"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiBarChart2 size={19} />
            Reports
          </Link>

          <button
            type="button"
            onClick={() => {
              closeMobileMenu();
              openSaleModal();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiPlus size={19} />
            Record New Sale
          </button>

          <div className="my-6 border-t border-white/10" />

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Account
          </p>

          <Link
            to="/profile"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiUser size={19} />
            My Profile
          </Link>

          <Link
            to="/owner/settings"
            onClick={closeMobileMenu}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiSettings size={19} />
            Settings
          </Link>

        </nav>

        {/* SIDEBAR FOOTER */}

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-red-400 transition hover:bg-red-500/10"
          >
            <FiLogOut size={19} />
            Logout
          </button>
        </div>

      </aside>

      {/* =================================================
          MAIN CONTENT
      ================================================= */}

      <main
        id="dashboard"
        className="min-h-screen lg:ml-72"
      >

        {/* =================================================
            TOP HEADER
        ================================================= */}

        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur md:px-8">

          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="rounded-lg p-2 transition hover:bg-stone-100 lg:hidden"
              aria-label="Open menu"
            >
              <FiMenu size={23} />
            </button>

            <div className="min-w-0">
              <h2 className="truncate text-lg font-black md:text-xl">
                Owner Dashboard
              </h2>

              <p className="hidden text-xs text-stone-500 sm:block">
                Manage your BIE STORE business.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">

            <button
              type="button"
              onClick={refreshData}
              disabled={refreshing}
              title="Refresh dashboard"
              className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-bold text-stone-600 transition hover:bg-stone-100 disabled:opacity-50"
            >
              <FiRefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />

              <span className="hidden sm:inline">
                {refreshing ? "Refreshing..." : "Refresh"}
              </span>
            </button>

            <div className="hidden items-center gap-3 border-l border-stone-200 pl-4 sm:flex">
              <div className="text-right">
                <p className="text-sm font-bold">
                  {owner.firstName || "Owner"}
                </p>

                <p className="text-xs text-stone-400">
                  Store Owner
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#151515] text-sm font-black text-orange-500">
                {initials}
              </div>
            </div>

          </div>

        </header>

        {/* =================================================
            PAGE CONTENT
        ================================================= */}

        <div className="space-y-7 p-4 md:p-8">

          {/* BREADCRUMB AND TITLE */}

          <section>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
              <span>Management</span>
              <FiChevronRight size={13} />

              <span className="text-orange-500">
                Owner Dashboard
              </span>
            </div>

            <div className="mt-3 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
              <div>
                <h1 className="text-2xl font-black tracking-tight md:text-3xl">
                  Welcome back, {owner.firstName || "Owner"}!
                </h1>

                <p className="mt-2 text-sm text-stone-500">
                  Here is an overview of your store performance and inventory.
                </p>

                <p className="mt-3 flex items-center gap-2 text-xs font-medium text-stone-400">
                  <FiCalendar className="text-orange-500" />
                  {formatLongDate()}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowShopkeeperModal(true)}
                  className="flex items-center gap-2 rounded-xl bg-[#151515] px-4 py-3 text-sm font-bold text-white transition hover:bg-stone-800"
                >
                  <FiUsers />
                  Add Shopkeeper
                </button>

                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
                >
                  <FiPlus />
                  Add Product
                </button>
              </div>
            </div>
          </section>

          {/* OWNER HERO */}

          <section className="relative overflow-hidden rounded-2xl bg-[#151515] text-white shadow-xl">

            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border-[35px] border-orange-500/10" />

            <div className="absolute -bottom-28 right-32 h-64 w-64 rounded-full bg-orange-500/10 blur-3xl" />

            <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">

              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-orange-500 bg-[#252525] text-2xl font-black text-orange-500 sm:h-24 sm:w-24">
                {initials}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-[3px] text-orange-500">
                  BIE STORE OWNER
                </p>

                <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                  {fullName}
                </h2>

                <p className="mt-2 flex items-center gap-2 break-all text-sm text-stone-400">
                  <FiMail className="shrink-0 text-orange-500" />
                  {owner.email || "No email available"}
                </p>

                <p className="mt-2 flex items-center gap-2 text-xs text-stone-400">
                  <FiPhone className="text-orange-500" />
                  {owner.phoneNumber || "No phone number available"}
                </p>
              </div>

              <div className="hidden rounded-xl border border-white/10 bg-white/5 p-5 text-center sm:block">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
                  Owner ID
                </p>

                <p className="mt-2 text-2xl font-black text-orange-500">
                  #{ownerId}
                </p>
              </div>

            </div>

            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4 sm:px-8">
              <p className="text-xs font-medium tracking-wide text-stone-400">
                WEAR YOUR IDENTITY. OWN YOUR BUSINESS.
              </p>

              <span className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-400">
                Owner Account
              </span>
            </div>

          </section>

          {/* =================================================
              MAIN STATISTICS
          ================================================= */}

          <section>
            <SectionHeading
              title="Business Overview"
              description="A quick look at your store activity."
              icon={FiBarChart2}
            />

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <StatCard
                title="Total Shopkeepers"
                value={stats.shopkeepers}
                description="Registered store staff"
                icon={FiUsers}
                color="orange"
              />

              <StatCard
                title="Total Products"
                value={stats.products}
                description={`${inventoryStats.totalUnits} units in stock`}
                icon={FiPackage}
                color="blue"
              />

              <StatCard
                title="Total Sales"
                value={stats.sales}
                description="Recorded transactions"
                icon={FiShoppingCart}
                color="purple"
              />

              <StatCard
                title="Low Stock Products"
                value={inventoryStats.lowStock}
                description={`${inventoryStats.outOfStock} products out of stock`}
                icon={FiAlertCircle}
                color="amber"
              />

            </div>
          </section>

          {/* =================================================
              FINANCIAL SUMMARY
          ================================================= */}

          <section>
            <SectionHeading
              title="Financial Summary"
              description="Your inventory value, revenue and recorded profit."
              icon={FiDollarSign}
            />

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <FinancialCard
                title="Inventory Purchase Value"
                value={formatTZS(totals.totalBuyPrice)}
                description="Cost of remaining stock"
                icon={FiDollarSign}
                color="orange"
              />

              <FinancialCard
                title="Potential Sales Value"
                value={formatTZS(totals.totalSellPrice)}
                description="Value of remaining stock"
                icon={FiTrendingUp}
                color="green"
              />

              <FinancialCard
                title="Total Revenue"
                value={formatTZS(totals.totalRevenue)}
                description="Revenue from recorded sales"
                icon={FiShoppingCart}
                color="blue"
              />

              <FinancialCard
                title="Total Profit"
                value={formatTZS(totals.totalProfit)}
                description="Profit from recorded sales"
                icon={FiBarChart2}
                color="purple"
              />

            </div>
          </section>

          {/* =================================================
              STOCK OVERVIEW
          ================================================= */}

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-stone-500">
                  In Stock
                </p>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <FiCheckCircle size={19} />
                </div>
              </div>

              <h3 className="mt-3 text-3xl font-black text-emerald-600">
                {inventoryStats.inStock}
              </h3>

              <p className="mt-2 text-xs text-stone-400">
                Products with more than 5 units.
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-stone-500">
                  Low Stock
                </p>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <FiAlertCircle size={19} />
                </div>
              </div>

              <h3 className="mt-3 text-3xl font-black text-amber-600">
                {inventoryStats.lowStock}
              </h3>

              <p className="mt-2 text-xs text-stone-400">
                Products with 1–5 units remaining.
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-stone-500">
                  Out of Stock
                </p>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <FiPackage size={19} />
                </div>
              </div>

              <h3 className="mt-3 text-3xl font-black text-red-600">
                {inventoryStats.outOfStock}
              </h3>

              <p className="mt-2 text-xs text-stone-400">
                Products requiring restocking.
              </p>
            </div>

          </section>

          {/* =================================================
              PRODUCTS INVENTORY
          ================================================= */}

          <section
            id="products"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
          >

            {/* PRODUCTS HEADER */}

            <div className="flex flex-col gap-4 border-b border-stone-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">

              <SectionHeading
                title="Products Inventory"
                description="Manage your clothing products, prices, sizes and stock."
                icon={FiBox}
              />

              <div className="no-print flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handlePrintProducts}
                  className="flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-50"
                >
                  <FiPrinter />
                  Print
                </button>

                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
                >
                  <FiPlus />
                  Add Product
                </button>
              </div>

            </div>

            {/* PRINT TITLE */}

            <div className="print-title hidden border-b-2 border-stone-300 p-5">
              <h1 className="text-2xl font-black">
                BIE STORE
              </h1>

              <p className="mt-1 text-sm">
                Complete Clothing Products Inventory
              </p>

              <p className="mt-2 text-xs">
                Report date: {new Date().toLocaleDateString("en-TZ")}
              </p>

              <p className="mt-1 text-xs">
                Total products: {productsList.length} |
                Total units: {inventoryStats.totalUnits}
              </p>
            </div>

            {/* SEARCH AND FILTER */}

            <div className="no-print border-b border-stone-100 bg-stone-50 p-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px]">

                <div className="relative">
                  <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />

                  <input
                    type="search"
                    value={productSearch}
                    onChange={(event) => setProductSearch(event.target.value)}
                    placeholder="Search product, SKU, size, colour..."
                    className="w-full rounded-xl border border-stone-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>

                <select
                  value={productStockFilter}
                  onChange={(event) => setProductStockFilter(event.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-500"
                >
                  <option value="All">All Stock Status</option>
                  <option value="Available">In Stock</option>
                  <option value="Low">Low Stock</option>
                  <option value="Out">Out of Stock</option>
                </select>

              </div>

              <p className="mt-3 text-xs text-stone-500">
                Showing {filteredProducts.length} of {productsList.length} products.
              </p>
            </div>

            {/* PRODUCTS EMPTY STATE */}

            {productsList.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <FiPackage className="mx-auto text-5xl text-stone-300" />

                <h3 className="mt-4 text-lg font-black">
                  No Products Found
                </h3>

                <p className="mt-2 text-sm text-stone-400">
                  Start adding clothing products to your BIE STORE.
                </p>

                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="no-print mt-5 rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
                >
                  <FiPlus className="mr-2 inline" />
                  Add First Product
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <FiSearch className="mx-auto text-4xl text-stone-300" />

                <p className="mt-3 text-sm font-semibold text-stone-500">
                  No matching products found.
                </p>
              </div>
            ) : (

              /* PRODUCTS TABLE */

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1250px] text-left">

                  <thead className="bg-stone-50 text-[10px] uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-4 py-4">Product</th>
                      <th className="px-4 py-4">Category</th>
                      <th className="px-4 py-4">SKU / ID</th>
                      <th className="px-4 py-4">Size</th>
                      <th className="px-4 py-4">Colour</th>
                      <th className="px-4 py-4">Buying Price</th>
                      <th className="px-4 py-4">Selling Price</th>
                      <th className="px-4 py-4">Profit / Unit</th>
                      <th className="px-4 py-4">Stock</th>
                      <th className="px-4 py-4">Total Value</th>
                      <th className="px-4 py-4">Status</th>
                      <th className="px-4 py-4">Date Added</th>
                      <th className="no-print px-4 py-4">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-stone-100">
                    {filteredProducts.map((product) => {
                      const id = getProductId(product);
                      const name = getProductName(product);

                      const buyPrice = getPurchasePrice(product);
                      const sellPrice = getSalesPrice(product);
                      const quantity = getQuantity(product);

                      const profit = sellPrice - buyPrice;
                      const totalValue = sellPrice * quantity;
                      const status = getStockStatus(quantity);

                      return (
                        <tr
                          key={id}
                          className="transition hover:bg-stone-50"
                        >

                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={getProductImage(product)}
                                alt={name}
                                className="h-12 w-12 shrink-0 rounded-xl border border-stone-200 object-cover"
                                onError={(event) => {
                                  event.currentTarget.onerror = null;
                                  event.currentTarget.src = DEFAULT_IMAGE;
                                }}
                              />

                              <div className="min-w-[130px]">
                                <p className="text-sm font-bold text-[#151515]">
                                  {name}
                                </p>

                                <p className="mt-1 text-[10px] text-stone-400">
                                  ID: {id}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700">
                              {product.category || "Uncategorized"}
                            </span>
                          </td>

                          <td className="px-4 py-4 text-xs font-semibold">
                            {product.sku || id || "—"}
                          </td>

                          <td className="px-4 py-4 text-xs">
                            {getSizes(product)}
                          </td>

                          <td className="px-4 py-4 text-xs">
                            {getColors(product)}
                          </td>

                          <td className="px-4 py-4 text-xs font-semibold">
                            {formatTZS(buyPrice)}
                          </td>

                          <td className="px-4 py-4 text-xs font-bold">
                            {formatTZS(sellPrice)}
                          </td>

                          <td className={`px-4 py-4 text-xs font-bold ${
                            profit >= 0
                              ? "text-emerald-600"
                              : "text-red-600"
                          }`}>
                            {formatTZS(profit)}
                          </td>

                          <td className="px-4 py-4">
                            <span className="text-lg font-black">
                              {quantity}
                            </span>

                            <span className="ml-1 text-[10px] text-stone-400">
                              units
                            </span>
                          </td>

                          <td className="px-4 py-4 text-xs font-bold text-[#151515]">
                            {formatTZS(totalValue)}
                          </td>

                          <td className="px-4 py-4">
                            <span className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-bold ${status.style}`}>
                              {status.label}
                            </span>
                          </td>

                          <td className="px-4 py-4 text-xs text-stone-500">
                            {formatDate(
                              product.createdAt ||
                              product.created_at
                            )}
                          </td>

                          <td className="no-print px-4 py-4">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleViewProduct(id)}
                                title="View product"
                                aria-label="View product"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-600 transition hover:bg-blue-50"
                              >
                                <FiEye />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleEditProduct(id)}
                                title="Edit product"
                                aria-label="Edit product"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-orange-600 transition hover:bg-orange-50"
                              >
                                <FiEdit2 />
                              </button>
                            </div>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot className="bg-stone-50 text-xs font-bold">
                    <tr>
                      <td className="px-4 py-4" colSpan={8}>
                        TOTAL INVENTORY
                      </td>

                      <td className="px-4 py-4">
                        {filteredProducts.reduce(
                          (sum, product) =>
                            sum + getQuantity(product),
                          0
                        )} units
                      </td>

                      <td className="px-4 py-4">
                        {formatTZS(
                          filteredProducts.reduce(
                            (sum, product) =>
                              sum +
                              getSalesPrice(product) *
                              getQuantity(product),
                            0
                          )
                        )}
                      </td>

                      <td colSpan={3} />
                    </tr>
                  </tfoot>

                </table>
              </div>
            )}

            <div className="flex flex-col justify-between gap-2 border-t border-stone-100 p-5 text-xs text-stone-400 sm:flex-row">
              <p>
                Total registered products: {productsList.length}
              </p>

              <p className="font-semibold tracking-wider">
                BIE STORE • CLOTHING INVENTORY MANAGEMENT
              </p>
            </div>

          </section>

          {/* =================================================
              SHOPKEEPERS
          ================================================= */}

          <section
            id="shopkeepers"
            className="scroll-mt-24"
          >
            <DataTable
              title="Shopkeepers"
              description="Your registered store staff."
              icon={FiUsers}
              data={shopkeepersList}
              columns={[
                "Name",
                "Email",
                "Phone",
                "Role",
                "Status"
              ]}
              emptyMessage="You have not registered any shopkeepers yet."
              renderCell={(item, column) => {
                if (column === "Name") {
                  return (
                    <span className="font-bold text-[#151515]">
                      {`${item.firstName || ""} ${item.lastName || ""}`.trim() || "—"}
                    </span>
                  );
                }

                if (column === "Email") {
                  return item.email || "—";
                }

                if (column === "Phone") {
                  return item.phoneNumber || "—";
                }

                if (column === "Role") {
                  return (
                    <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                      {item.role || "Shopkeeper"}
                    </span>
                  );
                }

                if (column === "Status") {
                  const hasSales = salesList.some(
                    (sale) =>
                      String(
                        sale.shopkeeperId ??
                        sale.User?.id ??
                        sale.User?._id ??
                        sale.shopkeeper?.id ??
                        sale.shopkeeper?._id
                      ) === String(getShopkeeperId(item))
                  );

                  return (
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                      hasSales
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-stone-100 text-stone-600"
                    }`}>
                      {hasSales ? "Active" : "No Sales Yet"}
                    </span>
                  );
                }

                return "—";
              }}
            />
          </section>

          {/* =================================================
              RECENT SALES
          ================================================= */}

          <section
            id="sales"
            className="scroll-mt-24"
          >
            <DataTable
              title="Recent Sales"
              description="The latest recorded transactions in your store."
              icon={FiShoppingCart}
              data={recentSales}
              columns={[
                "Product",
                "Sold By",
                "Quantity",
                "Revenue",
                "Profit",
                "Date"
              ]}
              emptyMessage="No sales have been recorded yet."
              renderCell={(item, column) => {
                const product = productsList.find(
                  (productItem) =>
                    String(getProductId(productItem)) ===
                    String(getSaleProductId(item))
                );

                if (column === "Product") {
                  return (
                    <span className="font-bold text-[#151515]">
                      {product
                        ? getProductName(product)
                        : item.Product?.name ||
                          item.product?.name ||
                          `Product ${getSaleProductId(item) || ""}`}
                    </span>
                  );
                }

                if (column === "Sold By") {
                  return getSellerName(item);
                }

                if (column === "Quantity") {
                  return (
                    <span className="font-bold">
                      {Number(item.quantity) || 0}
                    </span>
                  );
                }

                if (column === "Revenue") {
                  return (
                    <span className="font-bold text-[#151515]">
                      {formatTZS(getSaleRevenue(item))}
                    </span>
                  );
                }

                if (column === "Profit") {
                  const profit = getSaleProfit(item);

                  return (
                    <span className={`font-bold ${
                      profit >= 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}>
                      {formatTZS(profit)}
                    </span>
                  );
                }

                if (column === "Date") {
                  return formatDate(getSaleDate(item));
                }

                return "—";
              }}
            />
          </section>

          {/* =================================================
              QUICK ACTIONS
          ================================================= */}

          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">

            <SectionHeading
              title="Quick Actions"
              description="Shortcuts to common store management tasks."
              icon={FiPlus}
            />

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

              <button
                type="button"
                onClick={handleAddProduct}
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-4 text-left transition hover:border-orange-300 hover:bg-orange-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <FiPackage size={20} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Add Product
                  </p>

                  <p className="mt-1 text-xs text-stone-400">
                    Register new stock
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowShopkeeperModal(true)}
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-4 text-left transition hover:border-orange-300 hover:bg-orange-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <FiUsers size={20} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Add Shopkeeper
                  </p>

                  <p className="mt-1 text-xs text-stone-400">
                    Register store staff
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={openSaleModal}
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-4 text-left transition hover:border-orange-300 hover:bg-orange-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <FiShoppingCart size={20} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Record Sale
                  </p>

                  <p className="mt-1 text-xs text-stone-400">
                    Create a transaction
                  </p>
                </div>
              </button>

              <Link
                to="/owner/reports"
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-4 transition hover:border-orange-300 hover:bg-orange-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <FiBarChart2 size={20} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    View Reports
                  </p>

                  <p className="mt-1 text-xs text-stone-400">
                    Review store performance
                  </p>
                </div>
              </Link>

            </div>
          </section>

          {/* =================================================
              FOOTER
          ================================================= */}

          <footer className="border-t border-stone-200 py-5 text-center">
            <p className="text-xs font-semibold tracking-wide text-stone-400">
              © {new Date().getFullYear()} BIE STORE.
              STYLE • QUALITY • CONFIDENCE.
            </p>
          </footer>

        </div>
      </main>

      {/* =================================================
          SHOPKEEPER MODAL
      ================================================= */}

      {showShopkeeperModal && (
        <Modal
          title="Create Shopkeeper"
          onClose={() => {
            if (!submitting) {
              setShowShopkeeperModal(false);
            }
          }}
        >
          <form
            onSubmit={submitShopkeeper}
            className="space-y-4"
          >
            {[
              {
                name: "firstName",
                placeholder: "First Name",
                type: "text"
              },
              {
                name: "lastName",
                placeholder: "Last Name",
                type: "text"
              },
              {
                name: "email",
                placeholder: "Email Address",
                type: "email"
              },
              {
                name: "phoneNumber",
                placeholder: "Phone Number",
                type: "tel"
              },
              {
                name: "password",
                placeholder: "Password",
                type: "password"
              }
            ].map((field) => (
              <input
                key={field.name}
                type={field.type}
                name={field.name}
                placeholder={field.placeholder}
                value={shopkeeperForm[field.name]}
                onChange={handleShopkeeperChange}
                required
                disabled={submitting}
                minLength={
                  field.name === "password"
                    ? 6
                    : undefined
                }
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:bg-stone-100"
              />
            ))}

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setShowShopkeeperModal(false)}
                disabled={submitting}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Shopkeeper"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =================================================
          NEW SALE MODAL
      ================================================= */}

      {showSaleModal && (
        <Modal
          title="Create New Sale"
          onClose={() => {
            if (!submitting) {
              setShowSaleModal(false);
            }
          }}
        >
          <form
            onSubmit={submitSale}
            className="space-y-5"
          >

            {/* PRODUCT */}

            <div>
              <label className="mb-2 block text-sm font-bold text-[#151515]">
                Select Product
              </label>

              <select
                name="productId"
                value={saleForm.productId}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-500"
              >
                <option value="">
                  Choose a product
                </option>

                {productsList
                  .filter((product) => getQuantity(product) > 0)
                  .map((product) => (
                    <option
                      key={getProductId(product)}
                      value={getProductId(product)}
                    >
                      {getProductName(product)} -{" "}
                      {formatTZS(getSalesPrice(product))} -{" "}
                      Stock: {getQuantity(product)}
                    </option>
                  ))}
              </select>
            </div>

            {/* SELLER */}

            <div>
              <label className="mb-2 block text-sm font-bold text-[#151515]">
                Sold By
              </label>

              <select
                name="shopkeeperId"
                value={saleForm.shopkeeperId}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-500"
              >
                <option value="">
                  Select who made this sale
                </option>

                <option value={ownerId}>
                  {owner.firstName || "Owner"}{" "}
                  {owner.lastName || ""} (Owner - Me)
                </option>

                {shopkeepersList.map((shopkeeper) => {
                  const id = getShopkeeperId(shopkeeper);

                  if (!id) return null;

                  return (
                    <option
                      key={id}
                      value={id}
                    >
                      {shopkeeper.firstName || ""}{" "}
                      {shopkeeper.lastName || ""} (Shopkeeper)
                    </option>
                  );
                })}
              </select>

              <p className="mt-2 text-xs text-stone-400">
                Select yourself or the registered shopkeeper who made this sale.
              </p>
            </div>

            {/* QUANTITY */}

            <div>
              <label className="mb-2 block text-sm font-bold text-[#151515]">
                Quantity
              </label>

              <input
                type="number"
                name="quantity"
                min="1"
                max={
                  saleForm.productId
                    ? getQuantity(
                        productsList.find(
                          (product) =>
                            String(getProductId(product)) ===
                            String(saleForm.productId)
                        ) || {}
                      )
                    : undefined
                }
                value={saleForm.quantity}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                placeholder="Enter quantity"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-500"
              />

              {saleForm.productId && (
                <p className="mt-2 text-xs text-stone-400">
                  Available stock:{" "}
                  {getQuantity(
                    productsList.find(
                      (product) =>
                        String(getProductId(product)) ===
                        String(saleForm.productId)
                    ) || {}
                  )} units
                </p>
              )}
            </div>

            {/* BUTTONS */}

            <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={() => setShowSaleModal(false)}
                disabled={submitting}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting ? "Processing..." : "Create Sale"}
              </button>
            </div>

          </form>
        </Modal>
      )}

      {/* =================================================
          NOTIFICATION
      ================================================= */}

      {notification && (
        <div className="fixed bottom-5 right-5 z-[150] w-[calc(100%-40px)] max-w-sm">

          <div className={`flex items-start gap-3 rounded-xl p-4 text-white shadow-2xl ${
            notification.type === "success"
              ? "bg-emerald-600"
              : notification.type === "warning"
                ? "bg-amber-500"
                : "bg-red-600"
          }`}>

            {notification.type === "success"
              ? <FiCheckCircle className="mt-0.5 shrink-0" size={21} />
              : <FiAlertCircle className="mt-0.5 shrink-0" size={21} />
            }

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">
                {notification.message}
              </p>

              {notification.details && (
                <p className="mt-1 break-words text-xs text-white/80">
                  {notification.details}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setNotification(null)}
              className="rounded-lg p-1 transition hover:bg-white/10"
              aria-label="Close notification"
            >
              <FiX />
            </button>

          </div>
        </div>
      )}

    </div>
  );
};

export default OwnerDashboard;
