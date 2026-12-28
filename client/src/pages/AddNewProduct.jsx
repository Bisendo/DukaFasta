
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { API_BASE_URL } from "../config";

import {
  FiHome,
  FiBox,
  FiShoppingCart,
  FiUsers,
  FiHelpCircle,
  FiLogOut,
  FiMenu,
  FiX,
  FiSave,
  FiTrash2,
  FiImage,
  FiUpload,
  FiDollarSign,
  FiTrendingUp,
  FiUser,
  FiArrowLeft,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiTag,
  FiLayers,
  FiDroplet
} from "react-icons/fi";

// ==========================================
// CONSTANTS
// ==========================================

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&h=500&fit=crop";

const CATEGORIES = [
  "T-Shirts",
  "Shirts",
  "Trousers",
  "Jeans",
  "Shorts",
  "Hoodies",
  "Jackets",
  "Dresses",
  "Skirts",
  "Shoes",
  "Sneakers",
  "Caps",
  "Accessories",
  "Other"
];

const SIZES = [
  "XS",
  "S",
  "M",
  "M_XL",
  "M_2XL",
  "M_3XL",
  "M_4XL",
  "L",
  "XL",
  "XXL",
  "XXXL",
  "Free Size"
];

const COLORS = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Navy Blue",
  "Green",
  "Yellow",
  "Orange",
  "Pink",
  "Purple",
  "Brown",
  "Grey",
  "Beige",
  "Cream",
  "Maroon",
  "Multicolor",
  "Other"
];

const EMPTY_FORM = {
  sku: "",
  description: "",
  category: "",
  size: "",
  color: "",
  purchasePrice: "",
  salesPrice: "",
  stockQuantity: ""
};

// ==========================================
// COMPONENT
// ==========================================

const AddProductForm = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // ==========================================
  // STATE
  // ==========================================

  const [userData, setUserData] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({ ...EMPTY_FORM });

  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ==========================================
  // AUTHENTICATION
  // ==========================================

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
      savedUser.authToken ||
      savedUser.accessToken ||
      savedUser.token ||
      ""
    );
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
      "userType"
    ].forEach((key) => localStorage.removeItem(key));

    setUserData(null);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadUser = () => {
      const token = getToken();

      if (!token) {
        navigate("/login", { replace: true });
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

        id:
          savedUser.id ||
          savedUser.userId ||
          localStorage.getItem("userId") ||
          "",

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

        userType:
          savedUser.userType ||
          savedUser.role ||
          localStorage.getItem("userType") ||
          "Administrator"
      };

      if (mounted) {
        setUserData(user);
        setAuthLoading(false);
      }
    };

    loadUser();

    return () => {
      mounted = false;
    };
  }, [getToken, navigate]);

  // ==========================================
  // USER INFORMATION
  // ==========================================

  const getFullName = () => {
    return [
      userData?.firstName,
      userData?.lastName
    ]
      .filter(Boolean)
      .join(" ");
  };

  const getDisplayName = () => {
    return (
      getFullName() ||
      userData?.businessName ||
      userData?.email?.split("@")[0] ||
      "Admin"
    );
  };

  const getRole = () => {
    const role = String(
      userData?.userType ||
      userData?.role ||
      "Administrator"
    ).toLowerCase();

    if (role === "admin") return "Administrator";

    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  const getInitials = () => {
    const name = getFullName();

    if (name) {
      return name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
    }

    return userData?.email?.[0]?.toUpperCase() || "B";
  };

  // ==========================================
  // FORM HANDLING
  // ==========================================

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...EMPTY_FORM,
      ...previous,
      [name]: value
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  // ==========================================
  // IMAGE UPLOAD
  // ==========================================

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
      setErrorMessage(
        "Please select a JPG, PNG, WEBP or GIF image."
      );
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Image must not exceed 5MB.");
      e.target.value = "";
      return;
    }

    setImage(file);
    setImagePreview(URL.createObjectURL(file));

    setErrorMessage("");
    setSuccessMessage("");
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview("");
  };

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // ==========================================
  // FINANCIAL CALCULATIONS
  // ==========================================

  const purchasePrice =
    Number(formData?.purchasePrice) || 0;

  const salesPrice =
    Number(formData?.salesPrice) || 0;

  const quantity =
    Number(formData?.stockQuantity) || 0;

  const profit = salesPrice - purchasePrice;

  const margin =
    purchasePrice > 0
      ? ((profit / purchasePrice) * 100).toFixed(1)
      : "0.0";

  const totalPurchaseValue = purchasePrice * quantity;
  const totalSalesValue = salesPrice * quantity;
  const totalProfit = profit * quantity;

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-TZ", {
      style: "currency",
      currency: "TZS",
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);

  // ==========================================
  // NAVIGATION
  // ==========================================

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

  const menuItems = [
    { label: "Dashboard", path: "/owner-dashboard", icon: FiHome },
    { label: "Expenses", path: "/owner/expenses", icon: FiShoppingCart },
    { label: "Products", path: "/owner/products", icon: FiBox },
    { label: "Shopkeepers", path: "/owner/users", icon: FiUsers },
    { label: "Help & Support", path: "/owner/help", icon: FiHelpCircle }
  ];

  // ==========================================
  // RESET FORM
  // ==========================================

  const clearForm = () => {
    setFormData({ ...EMPTY_FORM });
    removeImage();
    setErrorMessage("");
    setSuccessMessage("");
  };

  // ==========================================
  // SAVE PRODUCT
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    // Always normalize form values before using them.
    // This prevents undefined.trim() errors.

    const safeForm = {
      ...EMPTY_FORM,
      ...(formData || {})
    };

    const description = String(
      safeForm.description ?? ""
    ).trim();

    const sku = String(
      safeForm.sku ?? ""
    ).trim();

    const category = String(
      safeForm.category ?? ""
    ).trim();

    const size = String(
      safeForm.size ?? ""
    ).trim();

    const color = String(
      safeForm.color ?? ""
    ).trim();

    const purchasePriceValue = String(
      safeForm.purchasePrice ?? ""
    ).trim();

    const salesPriceValue = String(
      safeForm.salesPrice ?? ""
    ).trim();

    const quantityValue = String(
      safeForm.stockQuantity ?? ""
    ).trim();

    const purchasePriceNumber = Number(purchasePriceValue);
    const salesPriceNumber = Number(salesPriceValue);
    const quantityNumber = Number(quantityValue);

    // Authentication

    const token = getToken();

    if (!token) {
      clearUserData();
      navigate("/login", { replace: true });
      return;
    }

    // API validation

    if (!API_BASE_URL) {
      setErrorMessage(
        "API_BASE_URL is missing. Please check your config.js."
      );
      return;
    }

    // Required fields

    if (
      !description ||
      !category ||
      !size ||
      !color ||
      purchasePriceValue === "" ||
      salesPriceValue === "" ||
      quantityValue === ""
    ) {
      setErrorMessage(
        "Please complete all required product fields."
      );
      return;
    }

    // User ID validation

    if (!userData?.id) {
      setErrorMessage(
        "Your account ID is missing. Please sign in again."
      );
      return;
    }

    // Price validation

    if (
      !Number.isFinite(purchasePriceNumber) ||
      !Number.isFinite(salesPriceNumber) ||
      purchasePriceNumber < 0 ||
      salesPriceNumber < 0
    ) {
      setErrorMessage(
        "Please enter valid product prices."
      );
      return;
    }

    // Quantity validation

    if (
      !Number.isInteger(quantityNumber) ||
      quantityNumber < 0
    ) {
      setErrorMessage(
        "Stock quantity must be a non-negative whole number."
      );
      return;
    }

    // Selling price validation

    if (salesPriceNumber <= purchasePriceNumber) {
      setErrorMessage(
        "Selling price must be higher than purchase price."
      );
      return;
    }

    // Prevent duplicate submissions

    if (isLoading) return;

    try {
      setIsLoading(true);

      // Product data matches Sequelize Product model.

      const productData = {
        sku: sku || null,
        description,
        category,
        size,
        color,
        purchasePrice: purchasePriceNumber,
        salesPrice: salesPriceNumber,
        stockQuantity: quantityNumber,
        userId: userData.id
      };

      const config = {
        headers: {
          Authorization: `Bearer ${token}`
        }
      };

      let response;

      if (image) {
        const payload = new FormData();

        Object.entries(productData).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            payload.append(key, String(value));
          }
        });

        // Must match your backend Multer field name.
        payload.append("image", image);

        response = await axios.post(
          `${API_BASE_URL}/products`,
          payload,
          config
        );
      } else {
        response = await axios.post(
          `${API_BASE_URL}/products`,
          productData,
          {
            ...config,
            headers: {
              ...config.headers,
              "Content-Type": "application/json"
            }
          }
        );
      }

      console.log("Product saved:", response.data);

      setSuccessMessage(
        "Your product has been successfully added to BIE STORE!"
      );

      setFormData({ ...EMPTY_FORM });
      removeImage();

    } catch (error) {
      console.error("Add product error:", error);

      if (error.response?.status === 401) {
        clearUserData();
        navigate("/login", { replace: true });
        return;
      }

      setErrorMessage(
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message ||
        "Failed to save product. Please try again."
      );

    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================
  // INPUT STYLE
  // ==========================================

  const inputClass =
    "w-full px-4 py-3 rounded-xl border border-gray-200 bg-white outline-none transition focus:border-[#D9A85A] focus:ring-2 focus:ring-[#D9A85A]/20";

  // ==========================================
  // LOADING
  // ==========================================

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#D9A85A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm font-semibold text-gray-600">
            Preparing BIE STORE...
          </p>
        </div>
      </div>
    );
  }

  if (!userData) return null;

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27251F]">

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
            bg-[#201F1B] text-white flex flex-col
            transition-transform duration-300
            lg:translate-x-0 lg:static lg:shrink-0
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          `}
        >
          <div className="px-7 py-8 border-b border-white/10 flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-black tracking-[0.18em]">
                BIE<span className="text-[#D9A85A]">.</span>
              </h1>
              <p className="text-[10px] uppercase tracking-[0.25em] text-gray-400 mt-1">
                Store management
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden"
              aria-label="Close menu"
            >
              <FiX size={22} />
            </button>
          </div>

          <div className="mx-5 mt-7 p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#D9A85A] text-[#201F1B] flex items-center justify-center font-black">
              {getInitials()}
            </div>

            <div className="min-w-0">
              <p className="font-bold text-sm truncate">
                {getDisplayName()}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {getRole()}
              </p>
            </div>
          </div>

          <nav className="flex-1 px-4 mt-8 space-y-2">
            <p className="px-4 mb-3 text-[10px] uppercase tracking-widest text-gray-500 font-bold">
              Main menu
            </p>

            {menuItems.map((item) => {
              const Icon = item.icon;

              const active =
                item.path === "/products"
                  ? location.pathname.startsWith("/products") ||
                    location.pathname.startsWith("/add-product")
                  : location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavigation(item.path)}
                  className={`
                    w-full flex items-center gap-4 px-4 py-3.5 rounded-xl
                    text-sm font-medium transition
                    ${
                      active
                        ? "bg-[#D9A85A] text-[#201F1B]"
                        : "text-gray-400 hover:text-white hover:bg-white/5"
                    }
                  `}
                >
                  <Icon size={19} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="p-5 border-t border-white/10">
            <div className="flex items-center gap-3 text-gray-400 text-xs mb-5">
              <FiBox size={18} />
              BIE STORE · Clothing inventory
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-300 hover:bg-red-500/10 text-sm"
            >
              <FiLogOut size={18} />
              Sign out
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}

        <div className="flex-1 min-w-0">

          {/* HEADER */}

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
                    <span>/</span>
                    <span>Products</span>
                    <span>/</span>
                    <span className="text-[#B88A45] font-bold">
                      Add Product
                    </span>
                  </div>

                  <h1 className="text-xl sm:text-2xl font-black">
                    Add New Product
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right">
                  <p className="text-sm font-bold">
                    {getDisplayName()}
                  </p>
                  <p className="text-xs text-gray-400">
                    {getRole()}
                  </p>
                </div>

                <div className="w-10 h-10 rounded-full bg-[#27251F] text-white flex items-center justify-center font-bold">
                  {getInitials()}
                </div>
              </div>
            </div>
          </header>

          {/* PAGE BODY */}

          <main className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">

            {/* INTRODUCTION */}

            <section className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] font-bold text-[#B88A45] mb-3">
                  BIE STORE / INVENTORY
                </p>

                {/* <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Bring your new
                  <br />
                  <span className="text-[#B88A45]">
                    collection to life.
                  </span>
                </h2> */}

                <p className="text-sm text-gray-500 mt-3">
                  Add clothing details, sizes, colors, images, prices and stock.
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/products")}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-sm font-bold"
              >
                <FiArrowLeft />
                Back to Products
              </button>
            </section>

            {/* SUCCESS MESSAGE */}

            {successMessage && (
              <div className="mb-6 p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FiCheckCircle className="text-emerald-600" size={24} />

                  <div>
                    <p className="font-bold text-emerald-800">
                      Product added successfully!
                    </p>
                    <p className="text-sm text-emerald-700 mt-1">
                      {successMessage}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/products")}
                  className="px-5 py-3 rounded-xl bg-[#27251F] text-white text-sm font-bold"
                >
                  View Inventory
                </button>
              </div>
            )}

            {/* ERROR MESSAGE */}

            {errorMessage && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
                <FiAlertCircle className="text-red-600 mt-1" />

                <p className="text-sm text-red-700 flex-1">
                  {errorMessage}
                </p>

                <button
                  type="button"
                  onClick={() => setErrorMessage("")}
                  className="text-red-500"
                >
                  <FiX />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">

              {/* PRODUCT CREATOR */}

              <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-7 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-11 h-11 rounded-xl bg-[#F5EBD9] text-[#A87A36] flex items-center justify-center">
                    <FiUser size={21} />
                  </div>

                  <div>
                    <h3 className="font-black text-lg">
                      Product Creator
                    </h3>
                    <p className="text-xs text-gray-400">
                      Current account information
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-4 rounded-xl bg-[#FCFBF9] border border-gray-100">
                  <div className="w-14 h-14 rounded-full bg-[#27251F] text-white flex items-center justify-center text-lg font-black">
                    {getInitials()}
                  </div>

                  <div>
                    <p className="font-bold">
                      {getDisplayName()}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {userData.email || "Administrator"}
                    </p>
                    <p className="text-xs text-[#A87A36] font-semibold mt-1">
                      {getRole()}
                    </p>
                  </div>
                </div>
              </section>

              {/* PRODUCT INFORMATION */}

              <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-7 shadow-sm">

                <div className="flex items-center gap-3 mb-7">
                  <div className="w-11 h-11 rounded-xl bg-[#F5EBD9] text-[#A87A36] flex items-center justify-center">
                    <FiBox size={21} />
                  </div>

                  <div>
                    <h3 className="font-black text-lg">
                      Product Information
                    </h3>
                    <p className="text-xs text-gray-400">
                      Enter your clothing product details.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  {/* SKU */}

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Product SKU
                      <span className="text-gray-400 font-normal ml-2">
                        (Optional)
                      </span>
                    </label>

                    <div className="relative">
                      <FiTag className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                      <input
                        type="text"
                        name="sku"
                        value={formData?.sku ?? ""}
                        onChange={handleInputChange}
                        maxLength={100}
                        placeholder="e.g. BIE-TSH-001"
                        className={`${inputClass} pl-11`}
                      />
                    </div>
                  </div>

                  {/* CATEGORY */}

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Product Category *
                    </label>

                    <select
                      name="category"
                      value={formData?.category ?? ""}
                      onChange={handleInputChange}
                      required
                      className={inputClass}
                    >
                      <option value="">Select category</option>

                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* SIZE */}

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Product Size *
                    </label>

                    <div className="relative">
                      <FiLayers className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />

                      <select
                        name="size"
                        value={formData?.size ?? ""}
                        onChange={handleInputChange}
                        required
                        className={`${inputClass} pl-11`}
                      >
                        <option value="">Select size</option>

                        {SIZES.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* COLOR */}

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Product Color *
                    </label>

                    <div className="relative">
                      <FiDroplet className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />

                      <select
                        name="color"
                        value={formData?.color ?? ""}
                        onChange={handleInputChange}
                        required
                        className={`${inputClass} pl-11`}
                      >
                        <option value="">Select color</option>

                        {COLORS.map((color) => (
                          <option key={color} value={color}>
                            {color}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* STOCK */}

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Stock Quantity *
                    </label>

                    <input
                      type="number"
                      name="stockQuantity"
                      value={formData?.stockQuantity ?? ""}
                      onChange={handleInputChange}
                      min="0"
                      step="1"
                      required
                      placeholder="e.g. 25"
                      className={inputClass}
                    />
                  </div>

                  {/* DESCRIPTION */}

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold mb-2">
                      Product Description *
                    </label>

                    <textarea
                      name="description"
                      value={formData?.description ?? ""}
                      onChange={handleInputChange}
                      required
                      maxLength={5000}
                      rows={4}
                      placeholder="e.g. Premium oversized cotton BIE BRAND T-shirt..."
                      className={`${inputClass} resize-y`}
                    />

                    <p className="text-xs text-gray-400 text-right mt-1">
                      {String(formData?.description ?? "").length}/5000 characters
                    </p>
                  </div>

                </div>
              </section>

              {/* PRODUCT IMAGE */}

              <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-7 shadow-sm">

                <div className="flex items-center gap-3 mb-6">
                  <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <FiImage size={21} />
                  </div>

                  <div>
                    <h3 className="font-black text-lg">
                      Product Image
                    </h3>
                    <p className="text-xs text-gray-400">
                      Upload an image to showcase your product.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  <div className="aspect-square max-w-sm w-full rounded-2xl overflow-hidden bg-[#FCFBF9] border-2 border-dashed border-gray-200 flex items-center justify-center">
                    <img
                      src={imagePreview || DEFAULT_IMAGE}
                      alt="Product preview"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex flex-col justify-center">

                    <label className="flex flex-col items-center justify-center min-h-48 p-6 rounded-2xl border-2 border-dashed border-gray-300 hover:border-[#D9A85A] hover:bg-[#FCFBF9] cursor-pointer transition">

                      <FiUpload size={32} className="text-[#A87A36] mb-4" />

                      <span className="font-bold text-sm">
                        {image
                          ? "Change product image"
                          : "Upload product image"}
                      </span>

                      <span className="text-xs text-gray-400 mt-2">
                        PNG, JPG, WEBP or GIF · Maximum 5MB
                      </span>

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>

                    {image && (
                      <div className="mt-4 flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">
                            {image.name}
                          </p>
                          <p className="text-xs text-gray-400">
                            {(image.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={removeImage}
                          className="text-red-500 p-2"
                          aria-label="Remove image"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    )}

                  </div>
                </div>
              </section>

              {/* PRICING */}

              <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-7 shadow-sm">

                <div className="flex items-center gap-3 mb-7">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <FiDollarSign size={21} />
                  </div>

                  <div>
                    <h3 className="font-black text-lg">
                      Pricing Information
                    </h3>
                    <p className="text-xs text-gray-400">
                      Set your buying and selling prices.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Purchase Price (TZS) *
                    </label>

                    <input
                      type="number"
                      name="purchasePrice"
                      value={formData?.purchasePrice ?? ""}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                      placeholder="e.g. 15000"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Selling Price (TZS) *
                    </label>

                    <input
                      type="number"
                      name="salesPrice"
                      value={formData?.salesPrice ?? ""}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                      placeholder="e.g. 25000"
                      className={inputClass}
                    />
                  </div>

                </div>

                {/* FINANCIAL ANALYSIS */}

                {(purchasePrice > 0 || salesPrice > 0) && (
                  <div className="mt-8 p-5 rounded-2xl bg-[#FCFBF9] border border-gray-100">

                    <div className="flex items-center gap-2 mb-5">
                      <FiTrendingUp className="text-[#A87A36]" />
                      <h4 className="font-black">
                        Financial Analysis
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

                      <div className="p-4 rounded-xl bg-white border border-gray-100">
                        <p className="text-xs text-gray-400">
                          Profit / Unit
                        </p>
                        <p className={`text-lg font-black mt-2 ${
                          profit >= 0
                            ? "text-emerald-600"
                            : "text-red-500"
                        }`}>
                          {formatCurrency(profit)}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-white border border-gray-100">
                        <p className="text-xs text-gray-400">
                          Profit Margin
                        </p>
                        <p className="text-lg font-black mt-2">
                          {margin}%
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-white border border-gray-100">
                        <p className="text-xs text-gray-400">
                          Total Purchase Value
                        </p>
                        <p className="text-lg font-black mt-2">
                          {formatCurrency(totalPurchaseValue)}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-white border border-gray-100">
                        <p className="text-xs text-gray-400">
                          Potential Revenue
                        </p>
                        <p className="text-lg font-black text-emerald-600 mt-2">
                          {formatCurrency(totalSalesValue)}
                        </p>
                      </div>

                    </div>

                    <p className="text-xs text-gray-500 mt-4">
                      Potential gross profit:
                      <span className="font-black text-emerald-600 ml-2">
                        {formatCurrency(totalProfit)}
                      </span>
                    </p>

                  </div>
                )}

                {/* STOCK PREVIEW */}

                {formData?.stockQuantity !== "" && (
                  <div className="mt-5 p-4 rounded-xl bg-gray-50 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">
                        Stock Status Preview
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {quantity} units available
                      </p>
                    </div>

                    <span className={`px-3 py-2 rounded-full text-xs font-bold ${
                      quantity === 0
                        ? "bg-red-100 text-red-700"
                        : quantity <= 5
                        ? "bg-amber-100 text-amber-700"
                        : "bg-emerald-100 text-emerald-700"
                    }`}>
                      {quantity === 0
                        ? "Out of stock"
                        : quantity <= 5
                        ? "Low stock"
                        : "In stock"}
                    </span>
                  </div>
                )}

              </section>

              {/* ACTION BUTTONS */}

              <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-7 shadow-sm">

                <div className="flex flex-col sm:flex-row gap-3">

                  <button
                    type="submit"
                    disabled={isLoading || Boolean(successMessage)}
                    className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-[#27251F] text-white font-bold hover:bg-[#403D35] transition disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <FiRefreshCw className="animate-spin" />
                        Saving Product...
                      </>
                    ) : (
                      <>
                        <FiSave size={19} />
                        Save Product
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={clearForm}
                    disabled={isLoading}
                    className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-xl border border-gray-200 font-bold hover:bg-gray-50 disabled:opacity-50"
                  >
                    <FiTrash2 />
                    Clear Form
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate("/products")}
                    disabled={isLoading}
                    className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-xl border border-[#D9A85A] text-[#A87A36] font-bold hover:bg-[#F5EBD9] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                </div>

                <p className="text-xs text-gray-400 text-center mt-5">
                  All fields marked with * are required.
                  Product information will be saved to your BIE STORE inventory.
                </p>

              </section>

            </form>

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

export default AddProductForm;
