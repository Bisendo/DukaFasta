
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../config";
import Navbar from "../../Components/Navbar";

import {
  FiLogOut,
  FiBox,
  FiShoppingCart,
  FiPlus,
  FiRefreshCw,
  FiAlertCircle,
  FiCheckCircle,
  FiX,
  FiPackage,
  FiDollarSign,
  FiEye,
  FiTag,
  FiLayers,
  FiHash,
  FiSearch
} from "react-icons/fi";

// ==========================================
// CONFIGURATION
// ==========================================

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&h=500&fit=crop";

// ==========================================
// PRODUCT HELPERS
// ==========================================

const getId = (item) =>
  item?.id ?? item?.productId ?? item?._id ?? null;

const getProductName = (product) =>
  product?.description ||
  product?.name ||
  product?.productName ||
  product?.title ||
  "Unnamed Product";

const getStock = (product) =>
  Math.max(
    0,
    Number(
      product?.stockQuantity ??
      product?.quantity ??
      product?.stock ??
      0
    ) || 0
  );

const getPurchasePrice = (product) =>
  Number(
    product?.purchasePrice ??
    product?.buyPrice ??
    product?.buyingPrice ??
    0
  ) || 0;

const getSellingPrice = (product) =>
  Number(
    product?.salesPrice ??
    product?.sellPrice ??
    product?.sellingPrice ??
    product?.price ??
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

// ==========================================
// API RESPONSE HELPERS
// ==========================================

const extractArray = (response, keys = []) => {
  if (Array.isArray(response)) return response;

  if (!response || typeof response !== "object") {
    return [];
  }

  for (const key of keys) {
    if (Array.isArray(response[key])) {
      return response[key];
    }
  }

  for (const key of keys) {
    if (
      response[key] &&
      typeof response[key] === "object"
    ) {
      const result = extractArray(
        response[key],
        keys
      );

      if (result.length) return result;
    }
  }

  return [];
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Something went wrong. Please try again.";

const formatCurrency = (amount) =>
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

  return parsed.toLocaleString("en-TZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

const getSaleRevenue = (sale) => {
  const total = Number(sale?.totalPrice);

  if (
    sale?.totalPrice != null &&
    Number.isFinite(total)
  ) {
    return total;
  }

  return (
    Number(sale?.unitSellPrice || 0) *
    Number(sale?.quantity || 0)
  );
};

const getStockStatus = (stock) => {
  if (stock <= 0) {
    return {
      label: "Out of Stock",
      style: "bg-red-100 text-red-700"
    };
  }

  if (stock <= 5) {
    return {
      label: "Low Stock",
      style: "bg-amber-100 text-amber-700"
    };
  }

  return {
    label: "In Stock",
    style: "bg-green-100 text-green-700"
  };
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const ShopkeeperDashboard = () => {
  const navigate = useNavigate();

  // ==========================================
  // STATE
  // ==========================================

  const [shopkeeper, setShopkeeper] = useState(null);

  const [productsList, setProductsList] = useState([]);
  const [salesList, setSalesList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [fetchError, setFetchError] = useState("");
  const [notification, setNotification] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState("All");

  const [showSaleModal, setShowSaleModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [saleForm, setSaleForm] = useState({
    productId: "",
    quantity: ""
  });

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  const getToken = useCallback(() => {
    let user = {};

    try {
      user = JSON.parse(
        localStorage.getItem("user") || "{}"
      );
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
  }, []);

  const getAuthConfig = useCallback(() => ({
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  }), [getToken]);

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

  const showNotification = useCallback(
    (message, type = "success") => {
      setNotification({ message, type });

      window.setTimeout(() => {
        setNotification((current) =>
          current?.message === message
            ? null
            : current
        );
      }, 4500);
    },
    []
  );

  // ==========================================
  // FETCH OWNER PRODUCTS AND SHOPKEEPER SALES
  // ==========================================

  const fetchData = useCallback(
    async (user) => {
      if (!user?.id) {
        setFetchError("Shopkeeper ID is missing.");
        return;
      }

      if (!API_URL) {
        setFetchError("API_BASE_URL is missing.");
        return;
      }

      setFetchError("");

      const config = getAuthConfig();

      const results = await Promise.allSettled([
        // IMPORTANT:
        // Backend must return products belonging
        // to the owner linked to this shopkeeper.
        axios.get(`${API_URL}/products`, config),

        axios.get(`${API_URL}/sales`, config)
      ]);

      const errors = [];

      // ==================================
      // PRODUCTS CREATED BY OWNER
      // ==================================

      if (results[0].status === "fulfilled") {
        const response = results[0].value.data;

        console.log("OWNER PRODUCTS RESPONSE:", response);

        const products = extractArray(response, [
          "products",
          "data",
          "items",
          "results",
          "rows",
          "records"
        ]).filter(
          (product) =>
            product &&
            typeof product === "object" &&
            getId(product) != null
        );

        // Do not filter by shopkeeper.id.
        // Product.userId belongs to the OWNER.
        setProductsList(products);

        console.log(
          "PRODUCTS DISPLAYED TO SHOPKEEPER:",
          products
        );
      } else {
        console.error(
          "PRODUCT FETCH ERROR:",
          results[0].reason?.response?.data ||
          results[0].reason
        );

        setProductsList([]);
        errors.push("Could not load owner's products.");
      }

      // ==================================
      // SHOPKEEPER SALES
      // ==================================

      if (results[1].status === "fulfilled") {
        const response = results[1].value.data;

        const allSales = extractArray(response, [
          "sales",
          "data",
          "items",
          "results",
          "rows",
          "records"
        ]);

        const mySales = allSales.filter((sale) => {
          const sellerId =
            sale?.shopkeeperId ??
            sale?.shopkeeper?.id ??
            sale?.shopkeeper?._id;

          return (
            sellerId != null &&
            String(sellerId) === String(user.id)
          );
        });

        setSalesList(mySales);

        console.log("SHOPKEEPER SALES:", mySales);
      } else {
        console.error(
          "SALES FETCH ERROR:",
          results[1].reason?.response?.data ||
          results[1].reason
        );

        setSalesList([]);
        errors.push("Could not load sales history.");
      }

      if (errors.length) {
        setFetchError(errors.join(" "));
      }
    },
    [getAuthConfig]
  );

  // ==========================================
  // INITIAL LOAD
  // ==========================================

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = getToken();

    if (!storedUser || !token) {
      handleLogout();
      return;
    }

    try {
      const parsed = JSON.parse(storedUser);

      const user = {
        ...parsed,

        id:
          parsed?.id ??
          parsed?.userId ??
          parsed?._id,

        firstName:
          parsed?.firstName ||
          localStorage.getItem("firstName") ||
          "",

        lastName:
          parsed?.lastName ||
          localStorage.getItem("lastName") ||
          "",

        email:
          parsed?.email ||
          localStorage.getItem("email") ||
          ""
      };

      const role = String(
        user.role || user.userType || ""
      ).toLowerCase();

      if (role !== "shopkeeper" || !user.id) {
        handleLogout();
        return;
      }

      setShopkeeper(user);

      fetchData(user).finally(() => {
        setLoading(false);
      });
    } catch (error) {
      console.error("USER AUTH ERROR:", error);
      handleLogout();
    }
  }, [fetchData, getToken, handleLogout]);

  // ==========================================
  // REFRESH
  // ==========================================

  const refreshData = async () => {
    if (refreshing || !shopkeeper) return;

    setRefreshing(true);

    try {
      await fetchData(shopkeeper);

      showNotification(
        "Dashboard refreshed successfully.",
        "success"
      );
    } catch (error) {
      showNotification(getErrorMessage(error), "error");
    } finally {
      setRefreshing(false);
    }
  };

  // ==========================================
  // STATISTICS
  // ==========================================

  const stats = useMemo(() => {
    const totalUnits = productsList.reduce(
      (sum, product) => sum + getStock(product),
      0
    );

    const totalRevenue = salesList.reduce(
      (sum, sale) => sum + getSaleRevenue(sale),
      0
    );

    return {
      products: productsList.length,
      sales: salesList.length,
      totalUnits,
      totalRevenue,

      lowStock: productsList.filter(
        (product) =>
          getStock(product) > 0 &&
          getStock(product) <= 5
      ).length,

      outOfStock: productsList.filter(
        (product) => getStock(product) <= 0
      ).length
    };
  }, [productsList, salesList]);

  // ==========================================
  // PRODUCT SEARCH AND FILTER
  // ==========================================

  const filteredProducts = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();

    return productsList.filter((product) => {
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

      const stock = getStock(product);

      const matchesSearch =
        !term || searchable.includes(term);

      const matchesStock =
        stockFilter === "All" ||
        (stockFilter === "Available" && stock > 5) ||
        (stockFilter === "Low" && stock > 0 && stock <= 5) ||
        (stockFilter === "Out" && stock <= 0);

      return matchesSearch && matchesStock;
    });
  }, [productsList, searchQuery, stockFilter]);

  // ==========================================
  // PRODUCTS AVAILABLE FOR SALE
  // ==========================================

  const availableProducts = useMemo(
    () =>
      productsList.filter(
        (product) => getStock(product) > 0
      ),
    [productsList]
  );

  const saleProduct = useMemo(
    () =>
      productsList.find(
        (product) =>
          String(getId(product)) ===
          String(saleForm.productId)
      ) || null,
    [productsList, saleForm.productId]
  );

  // ==========================================
  // SALE FORM
  // ==========================================

  const handleSaleChange = (event) => {
    const { name, value } = event.target;

    setSaleForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const closeSaleModal = () => {
    if (submitting) return;

    setShowSaleModal(false);

    setSaleForm({
      productId: "",
      quantity: ""
    });
  };

  // ==========================================
  // CREATE SALE
  // ==========================================

  const submitSale = async (event) => {
    event.preventDefault();

    if (submitting || !shopkeeper) return;

    const product = saleProduct;
    const quantity = Number(saleForm.quantity);

    if (!product) {
      showNotification("Select a valid product.", "error");
      return;
    }

    if (
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      showNotification("Enter a valid quantity.", "error");
      return;
    }

    if (quantity > getStock(product)) {
      showNotification(
        `Insufficient stock. Available: ${getStock(product)} units.`,
        "error"
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await axios.post(
        `${API_URL}/sales`,
        {
          productId: getId(product),
          quantity,
          shopkeeperId: shopkeeper.id
        },
        getAuthConfig()
      );

      console.log("SALE CREATED:", response.data);

      setShowSaleModal(false);

      setSaleForm({
        productId: "",
        quantity: ""
      });

      // Reload the owner's inventory and sales.
      // The database remains the source of truth.
      await fetchData(shopkeeper);

      showNotification(
        "Sale recorded successfully!",
        "success"
      );
    } catch (error) {
      console.error(
        "SALE CREATION ERROR:",
        error.response?.data || error
      );

      showNotification(
        getErrorMessage(error),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto" />

          <p className="mt-4 font-semibold text-gray-600">
            Loading your BIE STORE dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (!shopkeeper) return null;

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800">
      <Navbar />

      {/* NOTIFICATION */}

      {notification && (
        <div className="fixed top-5 right-5 z-[200] w-[calc(100%-40px)] max-w-md bg-white rounded-xl shadow-xl border p-4">
          <div className="flex items-start gap-3">
            {notification.type === "success" ? (
              <FiCheckCircle className="text-green-600 text-xl shrink-0" />
            ) : (
              <FiAlertCircle className="text-red-600 text-xl shrink-0" />
            )}

            <p className="flex-1 text-sm font-semibold">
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
        </div>
      )}

      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">

        {/* HEADER */}

        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-yellow-600 font-bold">
              BIE STORE / MANAGEMENT
            </p>

            <h1 className="text-3xl font-black text-gray-900 mt-2">
              Shopkeeper Dashboard
            </h1>

            <p className="text-sm text-gray-500 mt-2">
              Welcome back, {shopkeeper.firstName || "Shopkeeper"}{" "}
              {shopkeeper.lastName || ""}.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={refreshData}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white border font-semibold text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500 text-white font-semibold text-sm hover:bg-red-600"
            >
              <FiLogOut />
              Logout
            </button>
          </div>
        </section>

        {/* FETCH ERROR */}

        {fetchError && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
            <div className="flex gap-2 items-start">
              <FiAlertCircle className="shrink-0 mt-0.5" />
              <p>{fetchError}</p>
            </div>
          </div>
        )}

        {/* PROFILE */}

        <section className="mb-8 p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-gray-900 to-gray-700 text-white shadow-lg">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-300">
                Store Staff
              </p>

              <h2 className="text-2xl font-black mt-2">
                {shopkeeper.firstName} {shopkeeper.lastName}
              </h2>

              <p className="text-sm text-gray-300 mt-2">
                {shopkeeper.email || "No email available"}
              </p>

              <p className="text-xs text-gray-400 mt-1">
                Role: Shopkeeper
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSaleModal(true)}
              disabled={
                availableProducts.length === 0 ||
                submitting
              }
              className="flex items-center gap-2 px-6 py-3 bg-yellow-500 hover:bg-yellow-600 text-gray-900 rounded-xl font-bold text-sm disabled:opacity-50"
            >
              <FiPlus />
              Make New Sale
            </button>
          </div>
        </section>

        {/* STATISTICS */}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <StatCard
            icon={<FiBox />}
            title="Total Products"
            value={stats.products}
            description="Owner's products"
            color="green"
          />

          <StatCard
            icon={<FiPackage />}
            title="Units in Stock"
            value={stats.totalUnits}
            description="Available clothing units"
            color="blue"
          />

          <StatCard
            icon={<FiShoppingCart />}
            title="Sales Made"
            value={stats.sales}
            description="Your transactions"
            color="yellow"
          />

          <StatCard
            icon={<FiDollarSign />}
            title="Total Revenue"
            value={formatCurrency(stats.totalRevenue)}
            description="Your sales revenue"
            color="purple"
          />
        </section>

        {/* STOCK ALERTS */}

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <FiAlertCircle className="text-amber-600 text-2xl" />

              <div>
                <h3 className="font-black text-amber-900">
                  Low Stock
                </h3>

                <p className="text-sm text-amber-800 mt-1">
                  {stats.lowStock} products need restocking.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-red-50 border border-red-100 rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <FiPackage className="text-red-600 text-2xl" />

              <div>
                <h3 className="font-black text-red-900">
                  Out of Stock
                </h3>

                <p className="text-sm text-red-800 mt-1">
                  {stats.outOfStock} products unavailable.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* OWNER PRODUCTS */}

        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6 mb-8">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl font-black">
                Owner's Products
              </h2>

              <p className="text-xs text-gray-400 mt-1">
                Products created and managed by your store owner.
              </p>
            </div>

            <span className="text-sm font-bold text-blue-600">
              {filteredProducts.length} products
            </span>
          </div>

          {/* SEARCH */}

          <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-3 mb-5">
            <div className="relative">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search product, SKU, category, size or colour..."
                className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-100 text-sm"
              />
            </div>

            <select
              value={stockFilter}
              onChange={(event) => setStockFilter(event.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-yellow-500 text-sm bg-white"
            >
              <option value="All">All stock status</option>
              <option value="Available">In stock</option>
              <option value="Low">Low stock</option>
              <option value="Out">Out of stock</option>
            </select>
          </div>

          {/* PRODUCTS TABLE */}

          {productsList.length === 0 ? (
            <EmptyState
              icon={<FiPackage />}
              message="No owner products found."
              description="Products created by your store owner will appear here once the backend returns the owner's inventory."
            />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={<FiSearch />}
              message="No matching products."
              description="Try another search or change the stock filter."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-4">Product</th>
                    <th className="px-4 py-4">Category</th>
                    <th className="px-4 py-4">Size</th>
                    <th className="px-4 py-4">Colour</th>
                    <th className="px-4 py-4">Selling Price</th>
                    <th className="px-4 py-4">Stock</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredProducts.map((product) => {
                    const stock = getStock(product);
                    const purchase = getPurchasePrice(product);
                    const selling = getSellingPrice(product);
                    const status = getStockStatus(stock);

                    return (
                      <tr
                        key={getId(product)}
                        className="hover:bg-gray-50 transition"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={getProductImage(product)}
                              alt={getProductName(product)}
                              className="w-14 h-14 rounded-xl object-cover border border-gray-100 shrink-0"
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = DEFAULT_IMAGE;
                              }}
                            />

                            <div className="min-w-0">
                              <p className="font-bold text-sm max-w-[170px] truncate">
                                {getProductName(product)}
                              </p>

                              <p className="text-xs text-gray-400 mt-1">
                                SKU: {product.sku || "Not assigned"}
                              </p>

                              <p className="text-xs text-gray-400 mt-1">
                                ID: {getId(product)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <span className="px-3 py-1.5 bg-yellow-50 text-yellow-800 rounded-full text-xs font-bold">
                            {getProductCategory(product)}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm">
                          {getProductSize(product)}
                        </td>

                        <td className="px-4 py-4 text-sm">
                          {getProductColor(product)}
                        </td>

                       

                        <td className="px-4 py-4">
                          <p className="font-bold text-sm">
                            {formatCurrency(selling)}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <span className="font-black text-lg">
                            {stock}
                          </span>

                          <span className="text-xs text-gray-400 ml-1">
                            units
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <span className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${status.style}`}>
                            {status.label}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs"
                          >
                            <FiEye />
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row justify-between gap-2 text-xs text-gray-400">
            <p>
              Showing {filteredProducts.length} of {productsList.length} products
            </p>

            <p className="font-semibold">
              BIE STORE INVENTORY
            </p>
          </div>
        </section>

        {/* SALES HISTORY */}

        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6 mb-8">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl font-black">
                My Sales History
              </h2>

              <p className="text-xs text-gray-400 mt-1">
                Your recorded sales transactions.
              </p>
            </div>

            <span className="text-sm font-bold text-purple-600">
              {salesList.length} sales
            </span>
          </div>

          {salesList.length === 0 ? (
            <EmptyState
              icon={<FiShoppingCart />}
              message="No sales recorded yet."
              description="Your completed sales will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-4">Sale ID</th>
                    <th className="px-4 py-4">Product</th>
                    <th className="px-4 py-4">Quantity</th>
                    <th className="px-4 py-4">Unit Price</th>
                    <th className="px-4 py-4">Total Revenue</th>
                    <th className="px-4 py-4">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {[...salesList].reverse().map((sale, index) => {
                    const productId =
                      sale.productId ??
                      sale.product?.id ??
                      sale.product?._id;

                    const product = productsList.find(
                      (item) =>
                        String(getId(item)) === String(productId)
                    );

                    const unitPrice = Number(
                      sale.unitSellPrice ??
                      sale.product?.salesPrice ??
                      product?.salesPrice ??
                      0
                    );

                    return (
                      <tr
                        key={sale.id ?? sale._id ?? index}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-4 py-4 text-sm font-bold">
                          #{sale.id ?? sale._id ?? "—"}
                        </td>

                        <td className="px-4 py-4 text-sm font-semibold">
                          {product
                            ? getProductName(product)
                            : sale.product?.description ||
                              sale.product?.name ||
                              `Product #${productId || "—"}`}
                        </td>

                        <td className="px-4 py-4 text-sm">
                          {sale.quantity || 0}
                        </td>

                        <td className="px-4 py-4 text-sm">
                          {formatCurrency(unitPrice)}
                        </td>

                        <td className="px-4 py-4 text-sm font-bold text-green-700">
                          {formatCurrency(getSaleRevenue(sale))}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-500">
                          {formatDate(sale.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* FOOTER */}

        <footer className="py-6 border-t border-gray-200 flex flex-col sm:flex-row justify-between gap-2 text-xs text-gray-400">
          <p>
            © {new Date().getFullYear()} BIE STORE. All rights reserved.
          </p>

          <p className="font-bold tracking-wider">
            STYLE • QUALITY • CONFIDENCE
          </p>
        </footer>
      </main>

      {/* =====================================
          PRODUCT INSPECTION MODAL
      ====================================== */}

      {selectedProduct && (
        <Modal
          title="Product Inspection"
          onClose={() => setSelectedProduct(null)}
        >
          <div className="space-y-5">
            <div className="w-full h-56 rounded-xl bg-gray-100 overflow-hidden">
              <img
                src={getProductImage(selectedProduct)}
                alt={getProductName(selectedProduct)}
                className="w-full h-full object-contain"
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = DEFAULT_IMAGE;
                }}
              />
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-yellow-600 font-bold">
                Product Information
              </p>

              <h3 className="text-2xl font-black text-gray-900 mt-2">
                {getProductName(selectedProduct)}
              </h3>

              <p className="text-sm text-gray-500 mt-1">
                Product ID: {getId(selectedProduct)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <DetailItem
                icon={<FiHash />}
                label="SKU"
                value={selectedProduct.sku || "—"}
              />

              <DetailItem
                icon={<FiTag />}
                label="Category"
                value={getProductCategory(selectedProduct)}
              />

              <DetailItem
                icon={<FiLayers />}
                label="Size"
                value={getProductSize(selectedProduct)}
              />

              <DetailItem
                icon={<FiPackage />}
                label="Colour"
                value={getProductColor(selectedProduct)}
              />

          

              <DetailItem
                icon={<FiDollarSign />}
                label="Selling Price"
                value={formatCurrency(getSellingPrice(selectedProduct))}
              />
            </div>

            <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
              <p className="text-xs uppercase font-bold text-blue-600">
                Current Stock
              </p>

              <h3 className="text-3xl font-black text-blue-800 mt-2">
                {getStock(selectedProduct)} units
              </h3>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-gray-500">Owner ID</span>
                <span className="font-semibold">
                  {selectedProduct.userId ?? "—"}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500">Created</span>
                <span className="font-semibold text-right">
                  {formatDate(selectedProduct.createdAt)}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500">Last Updated</span>
                <span className="font-semibold text-right">
                  {formatDate(selectedProduct.updatedAt)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800"
            >
              Close Inspection
            </button>
          </div>
        </Modal>
      )}

      {/* =====================================
          CREATE SALE MODAL
      ====================================== */}

      {showSaleModal && (
        <Modal
          title="Create New Sale"
          onClose={closeSaleModal}
        >
          <form onSubmit={submitSale} className="space-y-4">

            <div>
              <label className="block text-sm font-bold mb-2">
                Select Owner's Product
              </label>

              <select
                name="productId"
                value={saleForm.productId}
                onChange={handleSaleChange}
                required
                disabled={submitting}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-yellow-100 focus:border-yellow-500"
              >
                <option value="">Choose a product</option>

                {availableProducts.map((product) => (
                  <option
                    key={getId(product)}
                    value={getId(product)}
                  >
                    {getProductName(product)} —{" "}
                    {formatCurrency(getSellingPrice(product))} —{" "}
                    Stock: {getStock(product)}
                  </option>
                ))}
              </select>
            </div>

            {saleProduct && (
              <div className="p-3 rounded-xl bg-gray-50 border flex items-center gap-3">
                <img
                  src={getProductImage(saleProduct)}
                  alt={getProductName(saleProduct)}
                  className="w-14 h-14 rounded-lg object-cover"
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = DEFAULT_IMAGE;
                  }}
                />

                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">
                    {getProductName(saleProduct)}
                  </p>

                  <p className="text-xs text-gray-500 mt-1">
                    {getProductCategory(saleProduct)}
                  </p>

                  <p className="text-xs text-green-700 font-bold mt-1">
                    {formatCurrency(getSellingPrice(saleProduct))}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold mb-2">
                Quantity
              </label>

              <input
                type="number"
                name="quantity"
                min="1"
                step="1"
                max={saleProduct ? getStock(saleProduct) : undefined}
                value={saleForm.quantity}
                onChange={handleSaleChange}
                required
                disabled={submitting || !saleProduct}
                placeholder="Enter quantity"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-yellow-100 focus:border-yellow-500"
              />

              {saleProduct && (
                <p className="text-xs text-gray-500 mt-2">
                  Available stock: {getStock(saleProduct)} units
                </p>
              )}
            </div>

            {saleProduct && Number(saleForm.quantity) > 0 && (
              <div className="p-4 rounded-xl bg-yellow-50 border border-yellow-100">
                <p className="text-xs text-gray-500">
                  Estimated Sale Total
                </p>

                <h3 className="text-2xl font-black text-yellow-700 mt-1">
                  {formatCurrency(
                    getSellingPrice(saleProduct) *
                    Number(saleForm.quantity)
                  )}
                </h3>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={closeSaleModal}
                disabled={submitting}
                className="px-5 py-3 border rounded-xl font-semibold disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !saleForm.productId ||
                  !saleForm.quantity ||
                  !saleProduct ||
                  Number(saleForm.quantity) <= 0 ||
                  Number(saleForm.quantity) > getStock(saleProduct)
                }
                className="flex items-center gap-2 px-5 py-3 bg-yellow-500 hover:bg-yellow-600 text-gray-900 rounded-xl font-bold disabled:opacity-50"
              >
                <FiShoppingCart />
                {submitting ? "Processing..." : "Complete Sale"}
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
  icon,
  title,
  value,
  description,
  color
}) => {
  const colors = {
    green: "bg-green-50 text-green-600",
    blue: "bg-blue-50 text-blue-600",
    yellow: "bg-yellow-50 text-yellow-600",
    purple: "bg-purple-50 text-purple-600"
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 font-semibold">
            {title}
          </p>

          <h3 className="text-2xl font-black text-gray-900 mt-3 break-words">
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
// DETAIL ITEM
// ==========================================

const DetailItem = ({ icon, label, value }) => (
  <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
    <div className="flex items-center gap-2 text-gray-400 text-xs">
      {icon}
      <span>{label}</span>
    </div>

    <p className="font-bold text-gray-800 mt-2 break-words">
      {value}
    </p>
  </div>
);

// ==========================================
// EMPTY STATE
// ==========================================

const EmptyState = ({
  icon,
  message,
  description
}) => (
  <div className="py-12 text-center">
    <div className="text-4xl text-gray-300 flex justify-center">
      {icon}
    </div>

    <h3 className="font-bold text-gray-700 mt-4">
      {message}
    </h3>

    <p className="text-sm text-gray-400 mt-2 max-w-md mx-auto">
      {description}
    </p>
  </div>
);

// ==========================================
// MODAL
// ==========================================

const Modal = ({
  title,
  onClose,
  children
}) => (
  <div
    className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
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

export default ShopkeeperDashboard;
