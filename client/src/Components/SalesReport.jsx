
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../config";

import {
  FiArrowLeft,
  FiAward,
  FiBarChart2,
  FiCalendar,
  FiDownload,
  FiDollarSign,
  FiRefreshCw,
  FiShoppingCart,
  FiTrendingUp,
  FiUsers,
  FiBox,
  FiAlertCircle,
  FiFileText
} from "react-icons/fi";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ArcElement
} from "chart.js";

import { Bar, Line, Pie } from "react-chartjs-2";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ArcElement
);

// ==================================================
// HELPERS
// ==================================================

const getArray = (response) => {
  const data = response?.data ?? response;

  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.sales)) return data.sales;
  if (Array.isArray(data?.shopkeepers)) return data.shopkeepers;
  if (Array.isArray(data?.users)) return data.users;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

const money = (value) => {
  const amount = Number(value) || 0;

  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDate = (dateString) => {
  if (!dateString) return "-";

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const getDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getProductName = (product) =>
  product?.description ||
  product?.name ||
  product?.productName ||
  "Unnamed product";

const getShopkeeperName = (shopkeeper) => {
  const fullName = [
    shopkeeper?.firstName,
    shopkeeper?.lastName
  ].filter(Boolean).join(" ");

  return (
    fullName ||
    shopkeeper?.name ||
    shopkeeper?.username ||
    shopkeeper?.email ||
    "Unknown shopkeeper"
  );
};

const getSaleDate = (sale) => {
  const date = new Date(
    sale?.createdAt ||
    sale?.date ||
    sale?.saleDate
  );

  return Number.isNaN(date.getTime()) ? null : date;
};

const getErrorMessage = (error) => {
  if (error.response) {
    return (
      error.response.data?.message ||
      error.response.data?.error ||
      `Server error: ${error.response.status}`
    );
  }

  if (error.request) {
    return "Cannot connect to the server. Check your backend connection.";
  }

  return error.message || "Something went wrong.";
};

// ==================================================
// DATE RANGE HELPERS
// ==================================================

const getWeekRange = () => {
  const today = new Date();
  const start = new Date(today);
  const day = today.getDay();

  // Monday is the first day of the week.
  const difference = day === 0 ? 6 : day - 1;

  start.setDate(today.getDate() - difference);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    startDate: getDateKey(start),
    endDate: getDateKey(end)
  };
};

const getMonthRange = (date = new Date()) => {
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    1
  );

  const end = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0
  );

  return {
    startDate: getDateKey(start),
    endDate: getDateKey(end)
  };
};

const getLast30DaysRange = () => {
  const today = new Date();
  const start = new Date(today);

  start.setDate(today.getDate() - 29);

  return {
    startDate: getDateKey(start),
    endDate: getDateKey(today)
  };
};

// ==================================================
// REPORT CALCULATION
// ==================================================

const buildReport = (
  sales,
  products,
  shopkeepers,
  dateRange
) => {
  const productMap = new Map();
  const shopkeeperMap = new Map();
  const dailyMap = new Map();
  const monthlyMap = new Map();

  products.forEach((product) => {
    productMap.set(String(product.id), {
      id: product.id,
      name: getProductName(product),
      quantity: 0,
      revenue: 0,
      profit: 0,
      purchasePrice: Number(product.purchasePrice) || 0,
      salesPrice: Number(product.salesPrice) || 0
    });
  });

  shopkeepers.forEach((shopkeeper) => {
    shopkeeperMap.set(String(shopkeeper.id), {
      id: shopkeeper.id,
      name: getShopkeeperName(shopkeeper),
      sales: 0,
      quantity: 0,
      revenue: 0,
      profit: 0
    });
  });

  let totalRevenue = 0;
  let totalProfit = 0;
  let totalSales = 0;
  let totalQuantity = 0;

  const filteredSales = sales.filter((sale) => {
    const date = getSaleDate(sale);

    if (!date) return false;

    const dateKey = getDateKey(date);

    return (
      dateKey >= dateRange.startDate &&
      dateKey <= dateRange.endDate
    );
  });

  filteredSales.forEach((sale) => {
    const productId = String(sale.productId);
    const shopkeeperId = String(sale.shopkeeperId);

    const product = productMap.get(productId);
    const quantity = Number(sale.quantity) || 0;

    if (quantity <= 0) return;

    const buyPrice = Number(
      sale.unitBuyPrice ??
      sale.purchasePrice ??
      product?.purchasePrice ??
      0
    );

    const sellPrice = Number(
      sale.unitSellPrice ??
      sale.salesPrice ??
      product?.salesPrice ??
      0
    );

    const saleTotal = Number(sale.totalPrice);

    const revenue = Number.isFinite(saleTotal) && sale.totalPrice !== null
      ? saleTotal
      : sellPrice * quantity;

    const profit = (sellPrice - buyPrice) * quantity;

    const date = getSaleDate(sale);
    const dateKey = getDateKey(date);
    const monthKey = dateKey.substring(0, 7);

    totalRevenue += revenue;
    totalProfit += profit;
    totalSales += 1;
    totalQuantity += quantity;

    // Daily performance
    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, {
        date: dateKey,
        revenue: 0,
        profit: 0,
        sales: 0
      });
    }

    const daily = dailyMap.get(dateKey);

    daily.revenue += revenue;
    daily.profit += profit;
    daily.sales += 1;

    // Monthly performance
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, {
        month: monthKey,
        revenue: 0,
        profit: 0,
        sales: 0
      });
    }

    const monthly = monthlyMap.get(monthKey);

    monthly.revenue += revenue;
    monthly.profit += profit;
    monthly.sales += 1;

    // Product performance
    if (product) {
      product.quantity += quantity;
      product.revenue += revenue;
      product.profit += profit;
    } else {
      productMap.set(productId, {
        id: productId,
        name:
          sale.product?.description ||
          sale.product?.name ||
          `Product #${productId}`,
        quantity,
        revenue,
        profit,
        purchasePrice: buyPrice,
        salesPrice: sellPrice
      });
    }

    // Shopkeeper performance
    if (shopkeeperMap.has(shopkeeperId)) {
      const shopkeeper = shopkeeperMap.get(shopkeeperId);

      shopkeeper.sales += 1;
      shopkeeper.quantity += quantity;
      shopkeeper.revenue += revenue;
      shopkeeper.profit += profit;
    } else if (sale.shopkeeper) {
      shopkeeperMap.set(shopkeeperId, {
        id: shopkeeperId,
        name: getShopkeeperName(sale.shopkeeper),
        sales: 1,
        quantity,
        revenue,
        profit
      });
    }
  });

  const dailySales = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthlyTrend = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month));

  const productSales = Array.from(productMap.values())
    .filter((product) => product.quantity > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const shopkeeperSales = Array.from(shopkeeperMap.values())
    .filter((shopkeeper) => shopkeeper.sales > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const bestDay = dailySales.reduce(
    (best, day) =>
      !best || day.revenue > best.revenue ? day : best,
    null
  );

  return {
    dailySales,
    monthlyTrend,
    productSales,
    shopkeeperSales,
    filteredSales,
    summary: {
      totalRevenue,
      totalProfit,
      totalSales,
      totalQuantity,

      averageOrderValue:
        totalSales > 0 ? totalRevenue / totalSales : 0,

      profitMargin:
        totalRevenue > 0
          ? (totalProfit / totalRevenue) * 100
          : 0,

      topProduct: productSales[0] || null,
      topShopkeeper: shopkeeperSales[0] || null,
      bestDay
    }
  };
};

// ==================================================
// PROFESSIONAL PDF GENERATOR
// ==================================================

const generateSalesPDF = (report, dateRange, reportTitle) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const primary = [30, 41, 59];
  const blue = [37, 99, 235];
  const green = [5, 150, 105];
  const light = [241, 245, 249];
  const muted = [100, 116, 139];

  const summary = report.summary;

  // Header
  const drawHeader = () => {
    doc.setFillColor(...primary);
    doc.rect(0, 0, pageWidth, 43, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(23);
    doc.text("BIE STORE", 15, 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text("CLOTHING & FASHION BUSINESS", 15, 24);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(reportTitle.toUpperCase(), pageWidth - 15, 17, {
      align: "right"
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `${formatDate(dateRange.startDate)} - ${formatDate(dateRange.endDate)}`,
      pageWidth - 15,
      25,
      { align: "right" }
    );
  };

  drawHeader();

  // Report introduction
  let y = 55;

  doc.setTextColor(...primary);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Business Performance Overview", 15, y);

  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text(
    "A summary of sales, revenue, profit and business performance.",
    15,
    y
  );

  y += 12;

  // KPI cards
  const gap = 4;
  const cardWidth = (pageWidth - 30 - gap * 3) / 4;
  const cardHeight = 25;

  const cards = [
    {
      label: "TOTAL REVENUE",
      value: money(summary.totalRevenue),
      color: blue
    },
    {
      label: "TOTAL PROFIT",
      value: money(summary.totalProfit),
      color: green
    },
    {
      label: "TRANSACTIONS",
      value: String(summary.totalSales),
      color: [124, 58, 237]
    },
    {
      label: "UNITS SOLD",
      value: String(summary.totalQuantity),
      color: [217, 119, 6]
    }
  ];

  cards.forEach((card, index) => {
    const x = 15 + index * (cardWidth + gap);

    doc.setFillColor(...light);
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2, "F");

    doc.setFillColor(...card.color);
    doc.roundedRect(x, y, 2, cardHeight, 1, 1, "F");

    doc.setTextColor(...muted);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(card.label, x + 5, y + 8);

    doc.setTextColor(...primary);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(card.value, x + 5, y + 18);
  });

  y += cardHeight + 13;

  // Financial summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...primary);
  doc.text("Financial Summary", 15, y);

  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "grid",
    head: [["Metric", "Result"]],
    body: [
      ["Total revenue", money(summary.totalRevenue)],
      ["Total profit", money(summary.totalProfit)],
      ["Profit margin", `${summary.profitMargin.toFixed(2)}%`],
      ["Average transaction value", money(summary.averageOrderValue)],
      ["Total transactions", String(summary.totalSales)],
      ["Total units sold", String(summary.totalQuantity)],
      [
        "Best sales day",
        summary.bestDay
          ? `${formatDate(summary.bestDay.date)} (${money(summary.bestDay.revenue)})`
          : "No sales"
      ]
    ],
    margin: { left: 15, right: 15 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 3,
      textColor: primary,
      lineColor: [226, 232, 240]
    },
    headStyles: {
      fillColor: blue,
      textColor: [255, 255, 255],
      fontStyle: "bold"
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 105 },
      1: { halign: "right" }
    }
  });

  y = doc.lastAutoTable.finalY + 12;

  // Product performance
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...primary);
  doc.text("Product Performance", 15, y);

  y += 4;

  const productRows = report.productSales.map((product) => {
    const margin = product.revenue > 0
      ? (product.profit / product.revenue) * 100
      : 0;

    return [
      product.name,
      String(product.quantity),
      money(product.revenue),
      money(product.profit),
      `${margin.toFixed(1)}%`
    ];
  });

  autoTable(doc, {
    startY: y,
    theme: "striped",
    head: [[
      "Product",
      "Units",
      "Revenue",
      "Profit",
      "Margin"
    ]],
    body: productRows.length
      ? productRows
      : [["No product sales", "-", "-", "-", "-"]],
    margin: { left: 15, right: 15 },
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: 2.5,
      textColor: primary,
      overflow: "linebreak"
    },
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255],
      fontStyle: "bold"
    },
    columnStyles: {
      0: { cellWidth: 57 },
      1: { halign: "center", cellWidth: 20 },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right", cellWidth: 22 }
    }
  });

  y = doc.lastAutoTable.finalY + 12;

  // Shopkeeper performance
  if (y > pageHeight - 55) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...primary);
  doc.text("Shopkeeper Performance", 15, y);

  y += 4;

  const shopkeeperRows = report.shopkeeperSales.map((shopkeeper) => {
    const contribution = summary.totalRevenue > 0
      ? (shopkeeper.revenue / summary.totalRevenue) * 100
      : 0;

    return [
      shopkeeper.name,
      String(shopkeeper.sales),
      String(shopkeeper.quantity),
      money(shopkeeper.revenue),
      money(shopkeeper.profit),
      `${contribution.toFixed(1)}%`
    ];
  });

  autoTable(doc, {
    startY: y,
    theme: "striped",
    head: [[
      "Shopkeeper",
      "Sales",
      "Units",
      "Revenue",
      "Profit",
      "Share"
    ]],
    body: shopkeeperRows.length
      ? shopkeeperRows
      : [["No shopkeeper sales", "-", "-", "-", "-", "-"]],
    margin: { left: 15, right: 15 },
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: 2.5,
      textColor: primary,
      overflow: "linebreak"
    },
    headStyles: {
      fillColor: blue,
      textColor: [255, 255, 255],
      fontStyle: "bold"
    },
    columnStyles: {
      0: { cellWidth: 43 },
      1: { halign: "center" },
      2: { halign: "center" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" }
    }
  });

  // Daily sales table
  y = doc.lastAutoTable.finalY + 12;

  if (y > pageHeight - 55) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...primary);
  doc.text("Daily Sales Breakdown", 15, y);

  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "striped",
    head: [[
      "Date",
      "Transactions",
      "Revenue",
      "Profit"
    ]],
    body: report.dailySales.length
      ? report.dailySales.map((day) => [
          formatDate(day.date),
          String(day.sales),
          money(day.revenue),
          money(day.profit)
        ])
      : [["No sales recorded", "-", "-", "-"]],
    margin: { left: 15, right: 15 },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      cellPadding: 2.5,
      textColor: primary
    },
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255]
    }
  });

  // Footer on every page
  const totalPages = doc.internal.getNumberOfPages();

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    doc.setDrawColor(226, 232, 240);
    doc.line(15, pageHeight - 14, pageWidth - 15, pageHeight - 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...muted);

    doc.text(
      "BIE STORE | Confidential Business Report",
      15,
      pageHeight - 8
    );

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - 15,
      pageHeight - 8,
      { align: "right" }
    );
  }

  const safeTitle = reportTitle
    .replace(/[^a-z0-9]/gi, "_")
    .toUpperCase();

  doc.save(
    `BIE_STORE_${safeTitle}_${dateRange.startDate}_to_${dateRange.endDate}.pdf`
  );
};

// ==================================================
// MAIN COMPONENT
// ==================================================

const SalesReport = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");

  const [user, setUser] = useState(null);

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [shopkeepers, setShopkeepers] = useState([]);

  const [chartView, setChartView] = useState("revenue");
  const [timeRange, setTimeRange] = useState("daily");

  const [dateRange, setDateRange] = useState(
    getLast30DaysRange
  );

  // ==================================================
  // FETCH DATA
  // ==================================================

  const fetchAllData = useCallback(async (
    userData,
    isRefresh = false
  ) => {
    if (!userData?.id) {
      setError("Your login session is invalid. Please sign in again.");
      setLoading(false);
      return;
    }

    const token =
      localStorage.getItem("authToken") ||
      localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const config = {
        headers: {
          Authorization: `Bearer ${token}`
        }
      };

      const [
        productsResponse,
        salesResponse,
        shopkeepersResponse
      ] = await Promise.all([
        // Get all products belonging to this owner.
        axios.get(`${API_BASE_URL}/products`, config),

        // Get sales belonging to this owner.
        axios.get(
          `${API_BASE_URL}/sales/owner/${userData.id}`,
          config
        ),

        // Get this owner's shopkeepers.
        axios.get(
          `${API_BASE_URL}/users/shopkeepers/${userData.id}`,
          config
        )
      ]);

      setProducts(getArray(productsResponse));
      setSales(getArray(salesResponse));
      setShopkeepers(getArray(shopkeepersResponse));
    } catch (err) {
      console.error("Sales report fetching error:", err);

      setError(getErrorMessage(err));

      if (err.response?.config?.url) {
        console.error(
          "Failed endpoint:",
          err.response.config.url
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");

    if (!storedUser) {
      navigate("/login");
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      const role = String(parsedUser.role || "").toLowerCase();

      if (role && role !== "owner") {
        navigate("/login");
        return;
      }

      setUser(parsedUser);
      fetchAllData(parsedUser);
    } catch (err) {
      console.error("Invalid stored user:", err);

      localStorage.removeItem("user");
      navigate("/login");
    }
  }, [navigate, fetchAllData]);

  // ==================================================
  // REPORT
  // ==================================================

  const report = useMemo(() => {
    return buildReport(
      sales,
      products,
      shopkeepers,
      dateRange
    );
  }, [sales, products, shopkeepers, dateRange]);

  // ==================================================
  // PDF DOWNLOAD ACTIONS
  // ==================================================

  const downloadPDF = useCallback((
    range,
    title,
    loadingKey
  ) => {
    if (downloading) return;

    setDownloading(loadingKey);

    try {
      const selectedReport = buildReport(
        sales,
        products,
        shopkeepers,
        range
      );

      generateSalesPDF(
        selectedReport,
        range,
        title
      );
    } catch (err) {
      console.error("PDF generation error:", err);
      alert("Unable to generate PDF. Please try again.");
    } finally {
      setDownloading("");
    }
  }, [
    downloading,
    sales,
    products,
    shopkeepers
  ]);

  const downloadWeeklyPDF = () => {
    const range = getWeekRange();

    setDateRange(range);

    downloadPDF(
      range,
      "Weekly Sales Report",
      "weekly"
    );
  };

  const downloadMonthlyPDF = () => {
    const range = getMonthRange();

    setDateRange(range);

    downloadPDF(
      range,
      "Monthly Sales Report",
      "monthly"
    );
  };

  const downloadCustomPDF = () => {
    if (
      !dateRange.startDate ||
      !dateRange.endDate ||
      dateRange.startDate > dateRange.endDate
    ) {
      alert("Please select a valid report period.");
      return;
    }

    downloadPDF(
      dateRange,
      "Custom Sales Report",
      "custom"
    );
  };

  // ==================================================
  // CHART DATA
  // ==================================================

  const productChartData = useMemo(() => {
    const topProducts = report.productSales.slice(0, 8);

    return {
      labels: topProducts.map((product) =>
        product.name.length > 18
          ? `${product.name.substring(0, 18)}...`
          : product.name
      ),
      datasets: [
        {
          label: chartView === "revenue"
            ? "Revenue (TZS)"
            : "Profit (TZS)",
          data: topProducts.map((product) =>
            chartView === "revenue"
              ? product.revenue
              : product.profit
          ),
          backgroundColor: chartView === "revenue"
            ? "rgba(59, 130, 246, 0.75)"
            : "rgba(16, 185, 129, 0.75)",
          borderRadius: 8
        }
      ]
    };
  }, [report.productSales, chartView]);

  const trendChartData = useMemo(() => {
    const data = timeRange === "daily"
      ? report.dailySales
      : report.monthlyTrend;

    return {
      labels: data.map((item) => {
        if (timeRange === "daily") {
          const [, month, day] = item.date.split("-");
          return `${day}/${month}`;
        }

        return item.month;
      }),
      datasets: [
        {
          label: "Revenue",
          data: data.map((item) => item.revenue),
          borderColor: "rgb(59, 130, 246)",
          backgroundColor: "rgba(59, 130, 246, 0.12)",
          fill: true,
          tension: 0.35
        },
        {
          label: "Profit",
          data: data.map((item) => item.profit),
          borderColor: "rgb(16, 185, 129)",
          backgroundColor: "rgba(16, 185, 129, 0.10)",
          fill: true,
          tension: 0.35
        }
      ]
    };
  }, [
    report.dailySales,
    report.monthlyTrend,
    timeRange
  ]);

  const shopkeeperChartData = useMemo(() => ({
    labels: report.shopkeeperSales
      .slice(0, 6)
      .map((shopkeeper) => shopkeeper.name),

    datasets: [
      {
        data: report.shopkeeperSales
          .slice(0, 6)
          .map((shopkeeper) => shopkeeper.revenue),

        backgroundColor: [
          "#6366f1",
          "#0ea5e9",
          "#10b981",
          "#f59e0b",
          "#ec4899",
          "#8b5cf6"
        ],

        borderWidth: 2,
        borderColor: "#ffffff"
      }
    ]
  }), [report.shopkeeperSales]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,

    plugins: {
      legend: {
        position: "top"
      },

      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.dataset.label || "Value"}: ${money(context.raw)}`
        }
      }
    },

    scales: {
      y: {
        beginAtZero: true,

        ticks: {
          callback: (value) => {
            if (value >= 1000000) {
              return `${(value / 1000000).toFixed(1)}M`;
            }

            if (value >= 1000) {
              return `${(value / 1000).toFixed(0)}K`;
            }

            return value;
          }
        }
      }
    }
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,

    plugins: {
      legend: {
        position: "bottom"
      },

      tooltip: {
        callbacks: {
          label: (context) => {
            const total = context.dataset.data.reduce(
              (sum, value) => sum + value,
              0
            );

            const percentage = total
              ? ((context.raw / total) * 100).toFixed(1)
              : 0;

            return `${context.label}: ${money(context.raw)} (${percentage}%)`;
          }
        }
      }
    }
  };

  // ==================================================
  // REFRESH
  // ==================================================

  const refreshReport = () => {
    if (user) {
      fetchAllData(user, true);
    }
  };

  // ==================================================
  // LOADING SCREEN
  // ==================================================

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-14 h-14 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mx-auto" />

          <p className="mt-4 text-slate-600 font-medium">
            Preparing your sales report...
          </p>
        </div>
      </div>
    );
  }

  // ==================================================
  // ERROR SCREEN
  // ==================================================

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full text-center">
          <FiAlertCircle className="text-red-500 text-5xl mx-auto mb-4" />

          <h2 className="text-2xl font-bold text-slate-800">
            Unable to load sales report
          </h2>

          <p className="text-slate-600 mt-3 break-words">
            {error}
          </p>

          <div className="flex flex-wrap justify-center gap-3 mt-7">
            <button
              onClick={() => navigate(-1)}
              className="px-5 py-3 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
            >
              Go Back
            </button>

            <button
              onClick={() => user && fetchAllData(user)}
              className="px-5 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================================================
  // DASHBOARD
  // ==================================================

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">

      {/* HEADER */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="p-2.5 rounded-xl hover:bg-slate-100 transition"
                title="Go back"
              >
                <FiArrowLeft size={21} />
              </button>

              <div>
                <h1 className="text-xl sm:text-2xl font-bold">
                  Sales Analytics
                </h1>

                <p className="text-sm text-slate-500">
                  BIE STORE business performance
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={refreshReport}
                disabled={refreshing}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
              >
                <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>

              <button
                onClick={downloadWeeklyPDF}
                disabled={Boolean(downloading)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-50"
              >
                <FiFileText />
                {downloading === "weekly" ? "Preparing..." : "Weekly PDF"}
              </button>

              <button
                onClick={downloadMonthlyPDF}
                disabled={Boolean(downloading)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
              >
                <FiDownload />
                {downloading === "monthly" ? "Preparing..." : "Monthly PDF"}
              </button>
            </div>

          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* PDF DOWNLOAD SECTION */}
        <section className="bg-gradient-to-r from-slate-900 to-blue-900 rounded-2xl p-6 sm:p-7 text-white mb-7 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">

            <div>
              <div className="flex items-center gap-2 text-blue-200 mb-2">
                <FiFileText size={20} />
                <span className="text-sm font-semibold tracking-wide">
                  BUSINESS REPORT CENTER
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold">
                Download your sales reports
              </h2>

              <p className="text-blue-100 text-sm mt-2 max-w-xl">
                Generate professional BIE STORE PDF reports with
                revenue, profit, product performance and shopkeeper
                performance.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={downloadWeeklyPDF}
                disabled={Boolean(downloading)}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 hover:bg-blue-50 font-bold disabled:opacity-50"
              >
                <FiCalendar />
                Weekly report
              </button>

              <button
                onClick={downloadMonthlyPDF}
                disabled={Boolean(downloading)}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold disabled:opacity-50"
              >
                <FiDownload />
                Monthly report
              </button>
            </div>

          </div>

          {downloading && (
            <p className="text-xs text-blue-100 mt-4">
              Preparing your PDF report...
            </p>
          )}
        </section>

        {/* DATE FILTER */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm mb-7">
          <div className="flex items-center gap-2 mb-5">
            <FiCalendar className="text-blue-600" />
            <h2 className="font-bold text-lg">
              Custom report period
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-sm font-semibold mb-2">
                Start date
              </label>

              <input
                type="date"
                value={dateRange.startDate}
                max={dateRange.endDate}
                onChange={(event) =>
                  setDateRange((previous) => ({
                    ...previous,
                    startDate: event.target.value
                  }))
                }
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex-1">
              <label className="block text-sm font-semibold mb-2">
                End date
              </label>

              <input
                type="date"
                value={dateRange.endDate}
                min={dateRange.startDate}
                onChange={(event) =>
                  setDateRange((previous) => ({
                    ...previous,
                    endDate: event.target.value
                  }))
                }
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={() => setDateRange(getLast30DaysRange())}
              className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold"
            >
              Last 30 days
            </button>

            <button
              onClick={downloadCustomPDF}
              disabled={Boolean(downloading)}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              <FiDownload />
              Download PDF
            </button>
          </div>

          <p className="text-xs text-slate-500 mt-3">
            Current dashboard period: {formatDate(dateRange.startDate)}
            {" "}to{" "}
            {formatDate(dateRange.endDate)}
          </p>
        </section>

        {/* KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-7">

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 font-medium">
                Total revenue
              </span>

              <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                <FiDollarSign size={22} />
              </div>
            </div>

            <h3 className="text-2xl font-extrabold mt-4">
              {money(report.summary.totalRevenue)}
            </h3>

            <p className="text-xs text-slate-500 mt-2">
              Revenue from recorded sales
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 font-medium">
                Total profit
              </span>

              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                <FiTrendingUp size={22} />
              </div>
            </div>

            <h3 className="text-2xl font-extrabold mt-4 text-emerald-600">
              {money(report.summary.totalProfit)}
            </h3>

            <p className="text-xs text-slate-500 mt-2">
              Margin: {report.summary.profitMargin.toFixed(1)}%
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 font-medium">
                Transactions
              </span>

              <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
                <FiShoppingCart size={22} />
              </div>
            </div>

            <h3 className="text-2xl font-extrabold mt-4">
              {report.summary.totalSales}
            </h3>

            <p className="text-xs text-slate-500 mt-2">
              {report.summary.totalQuantity} units sold
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 font-medium">
                Average sale
              </span>

              <div className="p-3 rounded-xl bg-orange-50 text-orange-600">
                <FiBarChart2 size={22} />
              </div>
            </div>

            <h3 className="text-2xl font-extrabold mt-4">
              {money(report.summary.averageOrderValue)}
            </h3>

            <p className="text-xs text-slate-500 mt-2">
              Average revenue per transaction
            </p>
          </div>

        </section>

        {/* TOP PERFORMERS */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-7">

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                <FiAward size={22} />
              </div>

              <div>
                <h3 className="font-bold">
                  Top selling product
                </h3>

                <p className="text-sm text-slate-500">
                  Highest revenue in this period
                </p>
              </div>
            </div>

            {report.summary.topProduct ? (
              <>
                <h2 className="text-xl font-extrabold">
                  {report.summary.topProduct.name}
                </h2>

                <div className="flex flex-wrap gap-5 mt-3 text-sm">
                  <span className="text-emerald-600 font-semibold">
                    {money(report.summary.topProduct.revenue)}
                  </span>

                  <span className="text-slate-500">
                    {report.summary.topProduct.quantity} units sold
                  </span>
                </div>
              </>
            ) : (
              <p className="text-slate-400 py-3">
                No product sales in this period.
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                <FiUsers size={22} />
              </div>

              <div>
                <h3 className="font-bold">
                  Top shopkeeper
                </h3>

                <p className="text-sm text-slate-500">
                  Highest sales revenue
                </p>
              </div>
            </div>

            {report.summary.topShopkeeper ? (
              <>
                <h2 className="text-xl font-extrabold">
                  {report.summary.topShopkeeper.name}
                </h2>

                <div className="flex flex-wrap gap-5 mt-3 text-sm">
                  <span className="text-emerald-600 font-semibold">
                    {money(report.summary.topShopkeeper.revenue)}
                  </span>

                  <span className="text-slate-500">
                    {report.summary.topShopkeeper.sales} transactions
                  </span>
                </div>
              </>
            ) : (
              <p className="text-slate-400 py-3">
                No shopkeeper sales in this period.
              </p>
            )}
          </div>

        </section>

        {/* CHARTS */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-7">

          {/* PRODUCT CHART */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="font-bold text-lg">
                  Product performance
                </h2>

                <p className="text-sm text-slate-500">
                  Best performing products
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setChartView("revenue")}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold ${
                    chartView === "revenue"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Revenue
                </button>

                <button
                  onClick={() => setChartView("profit")}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold ${
                    chartView === "profit"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Profit
                </button>
              </div>
            </div>

            <div className="h-80">
              {report.productSales.length > 0 ? (
                <Bar
                  data={productChartData}
                  options={chartOptions}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400">
                  No product sales to display.
                </div>
              )}
            </div>
          </div>

          {/* SALES TREND */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="font-bold text-lg">
                  Sales trend
                </h2>

                <p className="text-sm text-slate-500">
                  Revenue and profit over time
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setTimeRange("daily")}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold ${
                    timeRange === "daily"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Daily
                </button>

                <button
                  onClick={() => setTimeRange("monthly")}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold ${
                    timeRange === "monthly"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Monthly
                </button>
              </div>
            </div>

            <div className="h-80">
              {(timeRange === "daily"
                ? report.dailySales.length
                : report.monthlyTrend.length) > 0 ? (
                <Line
                  data={trendChartData}
                  options={chartOptions}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400">
                  No sales trend data available.
                </div>
              )}
            </div>
          </div>

        </section>

        {/* SHOPKEEPER PIE CHART */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm mb-7">
          <h2 className="font-bold text-lg">
            Revenue by shopkeeper
          </h2>

          <p className="text-sm text-slate-500 mb-5">
            Revenue contribution from your shopkeepers
          </p>

          <div className="h-80 max-w-2xl mx-auto">
            {report.shopkeeperSales.length > 0 ? (
              <Pie
                data={shopkeeperChartData}
                options={pieOptions}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400">
                No shopkeeper sales available.
              </div>
            )}
          </div>
        </section>

        {/* PRODUCT TABLE */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm mb-7">
          <div className="p-5 sm:p-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <FiBox className="text-blue-600" size={21} />

              <div>
                <h2 className="font-bold text-lg">
                  Product performance details
                </h2>

                <p className="text-sm text-slate-500">
                  Revenue, profit and units sold
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-4 text-left">Product</th>
                  <th className="px-5 py-4 text-left">Units sold</th>
                  <th className="px-5 py-4 text-left">Revenue</th>
                  <th className="px-5 py-4 text-left">Profit</th>
                  <th className="px-5 py-4 text-left">Margin</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {report.productSales.map((product) => {
                  const margin = product.revenue > 0
                    ? (product.profit / product.revenue) * 100
                    : 0;

                  return (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold">
                        {product.name}
                      </td>

                      <td className="px-5 py-4">
                        {product.quantity}
                      </td>

                      <td className="px-5 py-4 text-emerald-600 font-semibold">
                        {money(product.revenue)}
                      </td>

                      <td className="px-5 py-4 text-blue-600 font-semibold">
                        {money(product.profit)}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          margin >= 30
                            ? "bg-emerald-100 text-emerald-700"
                            : margin >= 15
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                        }`}>
                          {margin.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}

                {report.productSales.length === 0 && (
                  <tr>
                    <td
                      colSpan="5"
                      className="text-center py-10 text-slate-400"
                    >
                      No product sales found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SHOPKEEPER TABLE */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="p-5 sm:p-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <FiUsers className="text-purple-600" size={21} />

              <div>
                <h2 className="font-bold text-lg">
                  Shopkeeper performance
                </h2>

                <p className="text-sm text-slate-500">
                  Compare sales across your shopkeepers
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-4 text-left">Shopkeeper</th>
                  <th className="px-5 py-4 text-left">Transactions</th>
                  <th className="px-5 py-4 text-left">Units sold</th>
                  <th className="px-5 py-4 text-left">Revenue</th>
                  <th className="px-5 py-4 text-left">Profit</th>
                  <th className="px-5 py-4 text-left">Contribution</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {report.shopkeeperSales.map((shopkeeper) => {
                  const contribution = report.summary.totalRevenue > 0
                    ? (
                        shopkeeper.revenue /
                        report.summary.totalRevenue
                      ) * 100
                    : 0;

                  return (
                    <tr key={shopkeeper.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold">
                        {shopkeeper.name}
                      </td>

                      <td className="px-5 py-4">
                        {shopkeeper.sales}
                      </td>

                      <td className="px-5 py-4">
                        {shopkeeper.quantity}
                      </td>

                      <td className="px-5 py-4 text-emerald-600 font-semibold">
                        {money(shopkeeper.revenue)}
                      </td>

                      <td className="px-5 py-4 text-blue-600 font-semibold">
                        {money(shopkeeper.profit)}
                      </td>

                      <td className="px-5 py-4 min-w-40">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-purple-500 rounded-full"
                              style={{
                                width: `${Math.min(contribution, 100)}%`
                              }}
                            />
                          </div>

                          <span className="text-xs text-slate-500">
                            {contribution.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {report.shopkeeperSales.length === 0 && (
                  <tr>
                    <td
                      colSpan="6"
                      className="text-center py-10 text-slate-400"
                    >
                      No shopkeeper sales found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="text-center text-xs text-slate-400 py-8">
          BIE STORE Sales Analytics · All amounts displayed in Tanzanian Shillings (TZS)
        </footer>

      </main>
    </div>
  );
};

export default SalesReport;
