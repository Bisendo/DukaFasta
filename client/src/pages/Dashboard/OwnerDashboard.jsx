
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import { API_BASE_URL } from "../../config";
import Navbar from "../../Components/Navbar";

import {
  FiLogOut,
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
  FiEdit2
} from "react-icons/fi";

// ==========================================
// CONFIGURATION
// ==========================================

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=300&h=300&fit=crop";

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

// ==========================================
// PRODUCT HELPERS
// ==========================================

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
      style: "bg-red-100 text-red-700"
    };
  }

  if (qty <= 5) {
    return {
      label: "Low Stock",
      style: "bg-amber-100 text-amber-700"
    };
  }

  return {
    label: "In Stock",
    style: "bg-emerald-100 text-emerald-700"
  };
};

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
    day: "numeric",
    month: "short",
    year: "numeric"
  });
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

const getSaleProductId = (sale) =>
  sale?.productId ??
  sale?.product?.id ??
  sale?.product?._id ??
  null;

const getShopkeeperId = (shopkeeper) =>
  shopkeeper?.id ??
  shopkeeper?.userId ??
  shopkeeper?._id ??
  null;

// ==========================================
// API RESPONSE NORMALIZER
// ==========================================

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

// ==========================================
// ERROR HELPER
// ==========================================

const getApiErrorMessage = (error) => {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }

  if (error.response?.data?.error) {
    return error.response.data.error;
  }

  if (error.response?.status === 404) {
    return "API endpoint not found. Check your backend route.";
  }

  if (error.response?.status === 403) {
    return "You do not have permission to access this resource.";
  }

  if (error.response?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }

  if (error.response?.status === 500) {
    return "Server error. Check your backend and database connection.";
  }

  if (error.code === "ERR_NETWORK") {
    return "Cannot connect to the backend. Check your API URL and server.";
  }

  return error.message || "An unexpected error occurred.";
};

// ==========================================
// OWNER DASHBOARD
// ==========================================

const OwnerDashboard = () => {
  const navigate = useNavigate();

  // ==========================================
  // STATE
  // ==========================================

  const [owner, setOwner] = useState(null);

  const [shopkeepersList, setShopkeepersList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [salesList, setSalesList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "success",
    details: ""
  });

  const [productSearch, setProductSearch] = useState("");
  const [productStockFilter, setProductStockFilter] = useState("All");

  const [showShopkeeperModal, setShowShopkeeperModal] = useState(false);
  const [showSaleModal, setShowSaleModal] = useState(false);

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

  // ==========================================
  // OWNER ID
  // ==========================================

  const ownerId = useMemo(
    () =>
      owner?.id ??
      owner?.userId ??
      owner?._id ??
      null,
    [owner]
  );

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  const getAuthToken = useCallback(() => {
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

  const getAuthConfig = useCallback(() => {
    const token = getAuthToken();

    return {
      headers: token
        ? {
          Authorization: `Bearer ${token}`
        }
        : {}
    };
  }, [getAuthToken]);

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

  // ==========================================
  // NOTIFICATIONS
  // ==========================================

  const showToast = useCallback(
    (message, type = "success", details = "") => {
      setToast({
        show: true,
        message,
        type,
        details
      });
    },
    []
  );

  const closeToast = useCallback(() => {
    setToast({
      show: false,
      message: "",
      type: "success",
      details: ""
    });
  }, []);

  useEffect(() => {
    if (!toast.show) return;

    const timer = setTimeout(closeToast, 6000);

    return () => clearTimeout(timer);
  }, [toast.show, closeToast]);

  // ==========================================
  // FINANCIAL CALCULATIONS
  // ==========================================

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

    // Use the actual Sale model fields.
    const totalRevenue = salesList.reduce(
      (sum, sale) => {
        const revenue = Number(
          sale?.totalPrice ??
          (
            Number(sale?.unitSellPrice || 0) *
            Number(sale?.quantity || 0)
          )
        ) || 0;

        return sum + revenue;
      },
      0
    );

    const totalProfit = salesList.reduce(
      (sum, sale) => {
        const profit = Number(
          sale?.profit ??
          (
            (
              Number(sale?.unitSellPrice || 0) -
              Number(sale?.unitBuyPrice || 0)
            ) * Number(sale?.quantity || 0)
          )
        ) || 0;

        return sum + profit;
      },
      0
    );

    return {
      totalBuyPrice,
      totalSellPrice,
      totalRevenue,
      totalProfit
    };
  }, [productsList, salesList]);

  // ==========================================
  // INVENTORY STATISTICS
  // ==========================================

  const inventoryStats = useMemo(() => {
    const totalUnits = productsList.reduce(
      (sum, product) => sum + getQuantity(product),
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

  const stats = useMemo(
    () => ({
      shopkeepers: shopkeepersList.length,
      products: productsList.length,
      sales: salesList.length
    }),
    [shopkeepersList, productsList, salesList]
  );

  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================

  const fetchDashboardData = useCallback(
    async (showLoading = false) => {
      const storedUser = localStorage.getItem("user");
      const token = getAuthToken();

      if (!storedUser || !token) {
        handleLogout();
        return false;
      }

      let parsedUser;

      try {
        parsedUser = JSON.parse(storedUser);
      } catch {
        handleLogout();
        return false;
      }

      const currentOwnerId =
        parsedUser?.id ??
        parsedUser?.userId ??
        parsedUser?._id ??
        localStorage.getItem("userId");

      if (!currentOwnerId) {
        setOwner(parsedUser);

        showToast(
          "Owner ID is missing.",
          "error",
          "Please sign in again."
        );

        setLoading(false);
        return false;
      }

      if (!API_URL) {
        showToast(
          "API configuration is missing.",
          "error",
          "Check your config.js file."
        );

        setLoading(false);
        return false;
      }

      setOwner(parsedUser);

      if (showLoading) {
        setLoading(true);
      }

      const config = {
        headers: {
          Authorization: `Bearer ${token}`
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

        results.forEach((result, index) => {
          const request = requests[index];

          if (result.status === "fulfilled") {
            const data = result.value.data;

            const normalizedData = getArrayData(
              data,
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
              data
            );

          } else {
            const error = result.reason;

            console.error(
              `${request.name} API error:`,
              {
                url: request.url,
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
              }
            );

            if (error.response?.status !== 401) {
              failedRequests.push(
                `${request.name}: ${getApiErrorMessage(error)}`
              );
            }
          }
        });

        const hasUnauthorizedError = results.some(
          (result) =>
            result.status === "rejected" &&
            result.reason?.response?.status === 401
        );

        if (hasUnauthorizedError) {
          handleLogout();
          return false;
        }

        if (failedRequests.length > 0) {
          showToast(
            "Some dashboard information could not be loaded.",
            "warning",
            failedRequests.join(" | ")
          );

          return false;
        }

        return true;

      } catch (error) {
        console.error("Dashboard fetch error:", error);

        showToast(
          "Unable to load dashboard data.",
          "error",
          getApiErrorMessage(error)
        );

        return false;

      } finally {
        setLoading(false);
      }
    },
    [getAuthToken, handleLogout, showToast]
  );

  // ==========================================
  // INITIAL FETCH
  // ==========================================

  useEffect(() => {
    fetchDashboardData(true);
  }, [fetchDashboardData]);

  // ==========================================
  // REFRESH
  // ==========================================

  const refreshData = async () => {
    if (refreshing) return;

    setRefreshing(true);

    try {
      const success = await fetchDashboardData(false);

      if (success) {
        showToast(
          "Dashboard refreshed successfully!",
          "success"
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  // ==========================================
  // PRODUCT SEARCH AND FILTER
  // ==========================================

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
  }, [productsList, productSearch, productStockFilter]);

  // ==========================================
  // NAVIGATION
  // ==========================================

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

  // ==========================================
  // PRINT PRODUCTS
  // ==========================================

  const handlePrintProducts = () => {
    if (productsList.length === 0) {
      showToast(
        "No products available to print.",
        "warning"
      );
      return;
    }

    window.print();
  };

  // ==========================================
  // SHOPKEEPER FORM
  // ==========================================

  const handleShopkeeperChange = (e) => {
    const { name, value } = e.target;

    setShopkeeperForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const submitShopkeeper = async (e) => {
    e.preventDefault();

    if (submitting) return;

    if (!ownerId) {
      showToast(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    if (!API_URL) {
      showToast(
        "API configuration is missing.",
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

      const shopkeeper =
        responseData.shopkeeper ||
        responseData.user ||
        responseData.data ||
        responseData;

      if (
        shopkeeper &&
        (
          shopkeeper.id ||
          shopkeeper._id ||
          shopkeeper.userId
        )
      ) {
        setShopkeepersList((previous) => [
          ...previous,
          shopkeeper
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
        showToast(
          "Shopkeeper created, but email was not sent.",
          "warning",
          responseData.emailError ||
          responseData.message ||
          ""
        );
      } else {
        showToast(
          "Shopkeeper created successfully!",
          "success"
        );
      }

    } catch (error) {
      console.error("Shopkeeper creation error:", {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      showToast(
        "Failed to create shopkeeper.",
        "error",
        getApiErrorMessage(error)
      );

    } finally {
      setSubmitting(false);
    }
  };

  // ==========================================
  // SALE FORM
  // ==========================================

  const handleSaleChange = (e) => {
    const { name, value } = e.target;

    setSaleForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // Open sale modal with the owner selected by default.
  const openSaleModal = () => {
    if (!ownerId) {
      showToast(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    if (productsList.length === 0) {
      showToast(
        "No products available.",
        "warning",
        "Please add a product before creating a sale."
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

  const submitSale = async (e) => {
    e.preventDefault();

    if (submitting) return;

    if (!ownerId) {
      showToast(
        "Owner information is missing.",
        "error"
      );
      return;
    }

    const selectedProduct = productsList.find(
      (product) =>
        String(getProductId(product)) ===
        String(saleForm.productId)
    );

    if (!selectedProduct) {
      showToast(
        "Please select a valid product.",
        "error"
      );
      return;
    }

    // This field now represents the seller.
    // It can be the owner ID or a shopkeeper ID.
    const sellerId = Number(saleForm.shopkeeperId);

    if (!Number.isInteger(sellerId) || sellerId <= 0) {
      showToast(
        "Please select who made this sale.",
        "error"
      );
      return;
    }

    const validSeller =
      String(sellerId) === String(ownerId) ||
      shopkeepersList.some(
        (shopkeeper) =>
          String(getShopkeeperId(shopkeeper)) ===
          String(sellerId)
      );

    if (!validSeller) {
      showToast(
        "Invalid seller selected.",
        "error",
        "Choose the owner or one of the registered shopkeepers."
      );
      return;
    }

    const quantity = Number(saleForm.quantity);

    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > getQuantity(selectedProduct)
    ) {
      showToast(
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

      const newSale =
        response.data?.sale ||
        response.data?.data ||
        response.data;

      if (newSale && typeof newSale === "object") {
        setSalesList((previous) => [
          ...previous,
          newSale
        ]);
      }

      // Update stock immediately.
      setProductsList((previous) =>
        previous.map((product) => {
          if (
            String(getProductId(product)) !==
            String(saleForm.productId)
          ) {
            return product;
          }

          const newQuantity = Math.max(
            0,
            getQuantity(product) - quantity
          );

          if (product.stockQuantity !== undefined) {
            return {
              ...product,
              stockQuantity: newQuantity
            };
          }

          if (product.stock !== undefined) {
            return {
              ...product,
              stock: newQuantity
            };
          }

          return {
            ...product,
            quantity: newQuantity
          };
        })
      );

      setSaleForm({
        productId: "",
        quantity: "",
        shopkeeperId: ""
      });

      setShowSaleModal(false);

      showToast(
        String(sellerId) === String(ownerId)
          ? "Owner sale recorded successfully!"
          : "Shopkeeper sale recorded successfully!",
        "success"
      );

      // Always refresh stock and sales from the database.
      await fetchDashboardData(false);

    } catch (error) {
      console.error("Sale creation error:", {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      showToast(
        "Failed to create sale.",
        "error",
        getApiErrorMessage(error)
      );

    } finally {
      setSubmitting(false);
    }
  };

  // ==========================================
  // SELLER NAME HELPER
  // ==========================================

  const getSellerName = (sale) => {
    const sellerId =
      sale?.shopkeeperId ??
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
        String(getShopkeeperId(item)) ===
        String(sellerId)
    );

    if (shopkeeper) {
      return `${shopkeeper.firstName || ""} ${shopkeeper.lastName || ""}`.trim();
    }

    if (sale?.shopkeeper) {
      return `${sale.shopkeeper.firstName || ""} ${sale.shopkeeper.lastName || ""}`.trim() || "Shopkeeper";
    }

    return "Unknown Seller";
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />

          <p className="mt-4 text-gray-600 font-semibold">
            Preparing BIE STORE dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (!owner) return null;

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800">

      <Navbar />

      {/* PRINT STYLES */}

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

      {/* TOAST */}

      {toast.show && (
        <div className="fixed top-5 right-5 z-[100] max-w-md w-[calc(100%-40px)] bg-white rounded-xl shadow-xl border p-4">
          <div className="flex items-start gap-3">
            {toast.type === "success" ? (
              <FiCheckCircle className="text-green-600 text-xl shrink-0" />
            ) : (
              <FiAlertCircle className="text-red-500 text-xl shrink-0" />
            )}

            <div className="flex-1">
              <p className="font-bold text-sm">
                {toast.message}
              </p>

              {toast.details && (
                <p className="text-xs text-gray-500 mt-1 break-words">
                  {toast.details}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={closeToast}
              aria-label="Close notification"
            >
              <FiX />
            </button>
          </div>
        </div>
      )}

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1700px] mx-auto">

        {/* HEADER */}

        <section className="flex flex-col lg:flex-row justify-between gap-4 mb-8">
          <div>
            <p className="text-xs text-blue-600 uppercase font-bold tracking-widest mb-2">
              BIE STORE / MANAGEMENT
            </p>

            <h1 className="text-3xl font-black text-gray-900">
              Owner Dashboard
            </h1>

            <p className="text-sm text-gray-500 mt-2">
              Welcome back, {owner.firstName || "Owner"}{" "}
              {owner.lastName || ""}.
              Manage your clothing business from one place.
            </p>

            <p className="text-xs text-gray-400 mt-2 flex items-center gap-2">
              <FiCalendar />

              {new Date().toLocaleDateString("en-TZ", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
            </p>
          </div>

          <div className="flex flex-wrap gap-1">
            {/* <button
              type="button"
              onClick={refreshData}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white border hover:bg-gray-50 font-semibold text-sm disabled:opacity-50"
            >
              <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button> */}

          

            {/* <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm"
            >
              <FiLogOut />
              Logout
            </button> */}
          </div>
        </section>

        {/* OWNER INFORMATION */}

        <section className="mb-8 p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-gray-900 to-gray-700 text-white shadow-lg">
          <div className="flex flex-col xl:flex-row justify-between gap-6">
            <div>
              <p className="text-sm text-gray-300">
                STORE OWNER
              </p>

              <h2 className="text-2xl font-black mt-2">
                {owner.firstName || ""} {owner.lastName || ""}
              </h2>

              <p className="text-sm text-gray-300 mt-2">
                {owner.email || "No email available"}
              </p>

              <p className="text-xs text-gray-400 mt-2">
                Role: {owner.role || owner.userType || "Owner"}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              <button
                type="button"
                onClick={() => setShowShopkeeperModal(true)}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-bold text-sm disabled:opacity-50"
              >
                <FiUsers />
                Add Shopkeeper
              </button>

              <button
                type="button"
                onClick={handleAddProduct}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-500 text-gray-900 font-bold text-sm"
              >
                <FiPlus />
                Add Product
              </button>

              <button
                type="button"
                onClick={openSaleModal}
                disabled={submitting || productsList.length === 0}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-purple-500 hover:bg-purple-600 font-bold text-sm disabled:opacity-50"
              >
                <FiShoppingCart />
                New Sale
              </button>

                <Link
              to="/owner/reports"
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-purple-500 hover:bg-purple-600 font-bold text-sm disabled:opacity-50"
            >
              <FiBarChart2 size={18} />
              Reports
            </Link>
            </div>
          </div>
        </section>

        {/* MAIN STATISTICS */}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <StatCard
            title="Total Shopkeepers"
            value={stats.shopkeepers}
            description="Registered store staff"
            icon={<FiUsers />}
            color="blue"
          />

          <StatCard
            title="Total Products"
            value={stats.products}
            description={`${inventoryStats.totalUnits} units in stock`}
            icon={<FiPackage />}
            color="emerald"
          />

          <StatCard
            title="Total Sales"
            value={stats.sales}
            description="Recorded transactions"
            icon={<FiShoppingCart />}
            color="purple"
          />

          <StatCard
            title="Low Stock Products"
            value={inventoryStats.lowStock}
            description={`${inventoryStats.outOfStock} products out of stock`}
            icon={<FiAlertCircle />}
            color="amber"
          />
        </section>

        {/* FINANCIAL SUMMARY */}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <FinancialCard
            title="Inventory Purchase Value"
            value={formatTZS(totals.totalBuyPrice)}
            description="Cost of remaining stock"
            icon={<FiDollarSign />}
            color="amber"
          />

          <FinancialCard
            title="Potential Sales Value"
            value={formatTZS(totals.totalSellPrice)}
            description="Value of remaining stock"
            icon={<FiTrendingUp />}
            color="emerald"
          />

          <FinancialCard
            title="Total Revenue"
            value={formatTZS(totals.totalRevenue)}
            description="Revenue from recorded sales"
            icon={<FiShoppingCart />}
            color="blue"
          />

          <FinancialCard
            title="Total Profit"
            value={formatTZS(totals.totalProfit)}
            description="Profit from recorded sales"
            icon={<FiBarChart2 />}
            color="purple"
          />
        </section>

        {/* INVENTORY OVERVIEW */}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-sm text-gray-500">In Stock</p>
            <h3 className="text-3xl font-black text-emerald-600 mt-2">
              {inventoryStats.inStock}
            </h3>
            <p className="text-xs text-gray-400 mt-2">
              Products with more than 5 units
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-sm text-gray-500">Low Stock</p>
            <h3 className="text-3xl font-black text-amber-600 mt-2">
              {inventoryStats.lowStock}
            </h3>
            <p className="text-xs text-gray-400 mt-2">
              Products with 1–5 units remaining
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-sm text-gray-500">Out of Stock</p>
            <h3 className="text-3xl font-black text-red-600 mt-2">
              {inventoryStats.outOfStock}
            </h3>
            <p className="text-xs text-gray-400 mt-2">
              Products requiring restocking
            </p>
          </div>
        </section>

        {/* COMPLETE PRODUCTS INVENTORY */}

        <section
          id="products-print-area"
          className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden mb-8"
        >
          <div className="print-title hidden p-5 border-b-2 border-gray-300">
            <h1 className="text-2xl font-black">BIE STORE</h1>
            <p className="text-sm mt-1">
              Complete Clothing Products Inventory
            </p>
            <p className="text-xs mt-2">
              Report date: {new Date().toLocaleDateString("en-TZ")}
            </p>
            <p className="text-xs mt-1">
              Total products: {productsList.length} |
              Total units: {inventoryStats.totalUnits}
            </p>
          </div>

          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col xl:flex-row justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <FiBox size={22} />
              </div>

              <div>
                <h2 className="text-xl font-black">
                  Complete Products Inventory
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  All clothing details, prices, sizes, colours and stock.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={handlePrintProducts}
                className="flex items-center gap-2 px-4 py-3 bg-gray-900 hover:bg-gray-700 text-white rounded-xl text-sm font-bold"
              >
                <FiPrinter size={17} />
                Print Products
              </button>

              <button
                type="button"
                onClick={handleAddProduct}
                className="flex items-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold"
              >
                <FiPlus />
                Add Product
              </button>
            </div>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="p-5 bg-gray-50 border-b border-gray-100 no-print">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-3">
              <div className="relative">
                <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search product name, SKU, size, colour..."
                  className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 text-sm"
                />
              </div>

              <select
                value={productStockFilter}
                onChange={(e) => setProductStockFilter(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white outline-none focus:border-blue-500 text-sm"
              >
                <option value="All">All Stock Status</option>
                <option value="Available">In Stock</option>
                <option value="Low">Low Stock</option>
                <option value="Out">Out of Stock</option>
              </select>
            </div>

            <p className="text-xs text-gray-500 mt-3">
              Showing {filteredProducts.length} of {productsList.length} products.
            </p>
          </div>

          {/* PRODUCT TABLE */}

          {productsList.length === 0 ? (
            <div className="py-16 px-5 text-center">
              <FiPackage className="text-5xl text-gray-300 mx-auto" />

              <h3 className="font-black text-lg mt-4">
                No Products Found
              </h3>

              <p className="text-sm text-gray-400 mt-2">
                Start adding clothing products to your BIE STORE.
              </p>

              <button
                type="button"
                onClick={handleAddProduct}
                className="mt-5 px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm no-print"
              >
                <FiPlus className="inline mr-2" />
                Add First Product
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-14 text-center">
              <FiSearch className="text-4xl text-gray-300 mx-auto" />
              <p className="text-gray-500 mt-3 font-semibold">
                No matching products.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1250px] text-left">
                <thead className="bg-gray-50 text-[10px] uppercase tracking-wider text-gray-500">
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
                    <th className="px-4 py-4 no-print">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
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
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={getProductImage(product)}
                              alt={name}
                              className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = DEFAULT_IMAGE;
                              }}
                            />

                            <div className="min-w-[130px]">
                              <p className="text-sm font-bold text-gray-900">
                                {name}
                              </p>
                              <p className="text-[10px] text-gray-400 mt-1">
                                ID: {id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <span className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-xs font-bold">
                            {product.category || "Uncategorized"}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-xs font-semibold">
                          {product.sku || "—"}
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

                        <td className={`px-4 py-4 text-xs font-bold ${profit >= 0
                            ? "text-emerald-600"
                            : "text-red-600"
                          }`}>
                          {formatTZS(profit)}
                        </td>

                        <td className="px-4 py-4">
                          <span className="text-lg font-black">
                            {quantity}
                          </span>
                          <span className="text-[10px] text-gray-400 ml-1">
                            units
                          </span>
                        </td>

                        <td className="px-4 py-4 text-xs font-bold text-gray-900">
                          {formatTZS(totalValue)}
                        </td>

                        <td className="px-4 py-4">
                          <span className={`px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap ${status.style}`}>
                            {status.label}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-xs text-gray-500">
                          {formatDate(
                            product.createdAt ||
                            product.created_at
                          )}
                        </td>

                        <td className="px-4 py-4 no-print">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewProduct(id)}
                              title="View product"
                              aria-label="View product"
                              className="w-8 h-8 rounded-lg text-blue-600 hover:bg-blue-50 flex items-center justify-center"
                            >
                              <FiEye />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEditProduct(id)}
                              title="Edit product"
                              aria-label="Edit product"
                              className="w-8 h-8 rounded-lg text-amber-600 hover:bg-amber-50 flex items-center justify-center"
                            >
                              <FiEdit2 />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="bg-gray-50 font-bold text-xs">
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

          <div className="p-5 border-t border-gray-100 flex flex-col sm:flex-row justify-between gap-3 text-xs text-gray-400">
            <p>
              Total registered products: {productsList.length}
            </p>
            <p>
              BIE STORE • Clothing Inventory Management
            </p>
          </div>
        </section>

        {/* SHOPKEEPERS */}

        <DataTable
          title={`Shopkeepers (${shopkeepersList.length})`}
          data={shopkeepersList}
          columns={[
            "Name",
            "Email",
            "Phone",
            "Role",
            "Status"
          ]}
          renderCell={(item, column) => {
            if (column === "Name") {
              return (
                `${item.firstName || ""} ${item.lastName || ""}`.trim() ||
                "—"
              );
            }

            if (column === "Email") {
              return item.email || "—";
            }

            if (column === "Phone") {
              return item.phoneNumber || "—";
            }

            if (column === "Role") {
              return item.role || "Shopkeeper";
            }

            if (column === "Status") {
              const hasSales = salesList.some(
                (sale) =>
                  String(
                    sale.shopkeeperId ??
                    sale.shopkeeper?.id ??
                    sale.shopkeeper?._id
                  ) === String(getShopkeeperId(item))
              );

              return (
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${hasSales
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-gray-100 text-gray-600"
                  }`}>
                  {hasSales ? "Active" : "Inactive"}
                </span>
              );
            }

            return "—";
          }}
        />

        {/* RECENT SALES */}

        <DataTable
          title={`Recent Sales (${salesList.length})`}
          data={[...salesList].slice(-10).reverse()}
          columns={[
            "Product",
            "Sold By",
            "Quantity",
            "Revenue",
            "Profit",
            "Date"
          ]}
          renderCell={(item, column) => {
            const product = productsList.find(
              (p) =>
                String(getProductId(p)) ===
                String(getSaleProductId(item))
            );

            const revenue = Number(
              item?.totalPrice ??
              (
                Number(item?.unitSellPrice || 0) *
                Number(item?.quantity || 0)
              )
            ) || 0;

            const profit = Number(
              item?.profit ??
              (
                (
                  Number(item?.unitSellPrice || 0) -
                  Number(item?.unitBuyPrice || 0)
                ) * Number(item?.quantity || 0)
              )
            ) || 0;

            if (column === "Product") {
              return product
                ? getProductName(product)
                : item.product?.name ||
                `Product ${item.productId || ""}`;
            }

            if (column === "Sold By") {
              return getSellerName(item);
            }

            if (column === "Quantity") {
              return item.quantity || 0;
            }

            if (column === "Revenue") {
              return formatTZS(revenue);
            }

            if (column === "Profit") {
              return formatTZS(profit);
            }

            if (column === "Date") {
              return formatDate(
                item.createdAt ||
                item.created_at
              );
            }

            return "—";
          }}
        />

        {/* FOOTER */}

        <footer className="mt-10 py-6 border-t border-gray-200 flex flex-col sm:flex-row justify-between gap-3 text-xs text-gray-400">
          <p>
            © {new Date().getFullYear()} BIE STORE. All rights reserved.
          </p>

          <p className="font-bold tracking-wider">
            STYLE • QUALITY • CONFIDENCE
          </p>
        </footer>
      </main>

      {/* =====================================
          SHOPKEEPER MODAL
      ====================================== */}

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
                  field.name === "password" ? 6 : undefined
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            ))}

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setShowShopkeeperModal(false)}
                disabled={submitting}
                className="px-5 py-3 border rounded-xl font-semibold disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-3 bg-emerald-600 text-white rounded-xl font-bold disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Shopkeeper"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =====================================
          SALE MODAL
      ====================================== */}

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
            className="space-y-4"
          >
            {/* PRODUCT */}

            <div>
              <label className="block text-sm font-bold mb-2">
                Select Product
              </label>

              <select
                name="productId"
                value={saleForm.productId}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
              >
                <option value="">
                  Choose a product
                </option>

                {productsList
                  .filter(
                    (product) => getQuantity(product) > 0
                  )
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

            {/* SELLER: OWNER OR SHOPKEEPER */}

            <div>
              <label className="block text-sm font-bold mb-2">
                Sold By
              </label>

              <select
                name="shopkeeperId"
                value={saleForm.shopkeeperId}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-purple-500"
              >
                <option value="">
                  Select who made this sale
                </option>

                {/* OWNER OPTION */}

                <option value={ownerId}>
                  {owner.firstName || "Owner"}{" "}
                  {owner.lastName || ""} (Owner - Me)
                </option>

                {/* SHOPKEEPER OPTIONS */}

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

              <p className="text-xs text-gray-400 mt-2">
                You can record a sale made by yourself or by a registered shopkeeper.
              </p>
            </div>

            {/* QUANTITY */}

            <div>
              <label className="block text-sm font-bold mb-2">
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
                        (p) =>
                          String(getProductId(p)) ===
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
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
              />
            </div>

            {/* BUTTONS */}

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setShowSaleModal(false)}
                disabled={submitting}
                className="px-5 py-3 border rounded-xl font-semibold disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold disabled:opacity-50"
              >
                {submitting ? "Processing..." : "Create Sale"}
              </button>
            </div>
          </form>
        </Modal>
      )}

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
  color
}) => {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600",
    amber: "bg-amber-50 text-amber-600"
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 font-semibold">
            {title}
          </p>

          <h3 className="text-3xl font-black mt-3 text-gray-900">
            {value}
          </h3>
        </div>

        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="text-xs text-gray-400 mt-4">
        {description}
      </p>
    </div>
  );
};

// ==========================================
// FINANCIAL CARD
// ==========================================

const FinancialCard = ({
  title,
  value,
  description,
  icon,
  color
}) => {
  const colors = {
    amber: "bg-amber-50 text-amber-600",
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    purple: "bg-purple-50 text-purple-600"
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-500">
          {title}
        </p>

        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <h3 className="text-xl sm:text-2xl font-black mt-5 break-words text-gray-900">
        {value}
      </h3>

      <p className="text-xs text-gray-400 mt-2">
        {description}
      </p>
    </div>
  );
};

// ==========================================
// REUSABLE MODAL
// ==========================================

const Modal = ({
  title,
  onClose,
  children
}) => (
  <div
    className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    }}
  >
    <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-black">
          {title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
          aria-label="Close modal"
        >
          <FiX size={20} />
        </button>
      </div>

      {children}
    </div>
  </div>
);

// ==========================================
// REUSABLE DATA TABLE
// ==========================================

const DataTable = ({
  title,
  data,
  columns,
  renderCell
}) => {
  const safeData = Array.isArray(data) ? data : [];

  return (
    <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6 mb-8">
      <h2 className="text-xl font-black mb-5">
        {title}
      </h2>

      {safeData.length === 0 ? (
        <div className="py-8 text-center text-gray-400 text-sm">
          No records available.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-sm text-left">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    className="px-4 py-4 font-bold"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {safeData.map((item, index) => (
                <tr
                  key={
                    item?.id ??
                    item?._id ??
                    item?.userId ??
                    index
                  }
                  className="hover:bg-gray-50"
                >
                  {columns.map((column) => (
                    <td
                      key={column}
                      className="px-4 py-4 text-gray-700"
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

export default OwnerDashboard;
