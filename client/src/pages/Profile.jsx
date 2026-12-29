
import React, {
  useCallback,
  useEffect,
  useState
} from "react";

import axios from "axios";
import {
  Link,
  useNavigate
} from "react-router-dom";

import { API_BASE_URL } from "../config";

import {
  FiUser,
  FiMail,
  FiPhone,
  FiShield,
  FiCalendar,
  FiRefreshCw,
  FiLogOut,
  FiMenu,
  FiX,
  FiHome,
  FiShoppingBag,
  FiSettings,
  FiLock,
  FiCheckCircle,
  FiAlertCircle,
  FiCamera,
  FiChevronRight
} from "react-icons/fi";

// =====================================================
// CONFIGURATION
// =====================================================

const API_URL = String(API_BASE_URL || "").replace(/\/+$/, "");

const COLORS = {
  dark: "#151515",
  orange: "#F97316",
  background: "#F7F7F7"
};

// =====================================================
// HELPERS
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

const getInitials = (firstName, lastName) =>
  `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "BI";

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Not available";
  }

  return parsed.toLocaleDateString("en-TZ", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.response?.data?.error ||
  error.message ||
  "Something went wrong.";

// Only keep the logged-in user's own profile fields.
// Do not keep nested owner information returned by the API.
const normalizeProfile = (data, fallback = {}) => {
  const profile =
    data?.user ||
    data?.profile ||
    data?.data ||
    data;

  return {
    id: profile?.id ?? fallback?.id ?? null,
    firstName: profile?.firstName ?? fallback?.firstName ?? "",
    lastName: profile?.lastName ?? fallback?.lastName ?? "",
    email: profile?.email ?? fallback?.email ?? "",
    phoneNumber: profile?.phoneNumber ?? fallback?.phoneNumber ?? "",
    role: profile?.role ?? fallback?.role ?? "user",
    status: profile?.status ?? fallback?.status ?? "active",
    createdAt: profile?.createdAt ?? fallback?.createdAt ?? null
  };
};

// =====================================================
// SMALL COMPONENTS
// =====================================================

const DetailItem = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-4 border-b border-stone-100 py-5 last:border-0">
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
      <Icon size={19} />
    </div>

    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-bold text-[#151515] sm:text-base">
        {value || "Not available"}
      </p>
    </div>
  </div>
);

// =====================================================
// PROFILE COMPONENT
// =====================================================

const Profile = () => {
  const navigate = useNavigate();

  // ===================================================
  // AUTHENTICATION
  // ===================================================

  const [token] = useState(getToken);

  const [user, setUser] = useState(() => {
    const storedUser = getStoredUser();

    return storedUser
      ? normalizeProfile(storedUser)
      : null;
  });

  // ===================================================
  // STATES
  // ===================================================

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notification, setNotification] = useState(null);

  // ===================================================
  // NOTIFICATION
  // ===================================================

  const showNotification = useCallback((message, type = "success") => {
    setNotification({ message, type });
  }, []);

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
  // FETCH LOGGED-IN USER PROFILE
  // GET /users/:id
  // ===================================================

  const fetchProfile = useCallback(async (showLoader = true) => {
    const storedUser = getStoredUser();

    if (!token || !storedUser?.id) {
      navigate("/login", { replace: true });
      return;
    }

    if (showLoader) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const response = await axios.get(
        `${API_URL}/users/${storedUser.id}`,
        {
          headers: getHeaders()
        }
      );

      // Extract only the logged-in user's own details.
      const profile = normalizeProfile(response.data, storedUser);

      if (!profile.id) {
        throw new Error("Invalid profile response from server.");
      }

      setUser(profile);

      // Save only safe profile fields.
      // Nested owner details are not stored.
      localStorage.setItem("user", JSON.stringify(profile));

    } catch (error) {
      console.error("Fetch profile error:", error);

      if (storedUser) {
        const savedProfile = normalizeProfile(storedUser);

        setUser(savedProfile);

        showNotification(
          "Showing saved profile information. Could not refresh from server.",
          "error"
        );
      } else {
        showNotification(getErrorMessage(error), "error");
      }

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [
    token,
    getHeaders,
    navigate,
    showNotification
  ]);

  // ===================================================
  // AUTH CHECK
  // ===================================================

  useEffect(() => {
    if (!token || !user?.id) {
      navigate("/login", { replace: true });
      return;
    }

    fetchProfile(true);
  }, [token, user?.id, navigate, fetchProfile]);

  // ===================================================
  // USER ROLE
  // ===================================================

  const userRole = String(user?.role || "user").toLowerCase();

  const isOwner = userRole === "owner";
  const isShopkeeper = userRole === "shopkeeper";

  const role = userRole
    ? userRole.charAt(0).toUpperCase() + userRole.slice(1)
    : "User";

  // ===================================================
  // ROLE-BASED NAVIGATION
  // ===================================================

  const dashboardPath = isShopkeeper
    ? "/shopkeeper-dashboard"
    : "/owner-dashboard";

  const productsPath = isShopkeeper
    ? "/shopkeeper/products"
    : "/owner/products";

  const settingsPath = isShopkeeper
    ? "/shopkeeper/settings"
    : "/owner/settings";

  // ===================================================
  // USER INFORMATION
  // ===================================================

  const fullName = [
    user?.firstName,
    user?.lastName
  ].filter(Boolean).join(" ") || "BIE BRAND USER";

  const initials = getInitials(
    user?.firstName,
    user?.lastName
  );

  const status = String(user?.status || "active").toLowerCase();

  // ===================================================
  // LOADING
  // ===================================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7]">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-stone-200 border-t-orange-500" />

          <p className="mt-4 text-sm font-bold text-stone-600">
            Loading your profile...
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="min-h-screen bg-[#F7F7F7] text-[#151515]">

      {/* MOBILE OVERLAY */}

      {mobileMenu && (
        <div
          onClick={() => setMobileMenu(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#111111] text-white transition-transform duration-300 ${
          mobileMenu
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >

        {/* BRAND LOGO */}

        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div>
            <h1 className="text-2xl font-black tracking-[3px]">
              BIE<span className="text-orange-500">.</span>BRAND
            </h1>

            <p className="mt-1 text-[9px] font-semibold tracking-[3px] text-stone-500">
              WEAR YOUR IDENTITY
            </p>
          </div>

          <button
            onClick={() => setMobileMenu(false)}
            className="rounded-lg p-2 text-stone-300 hover:bg-white/10 lg:hidden"
          >
            <FiX size={22} />
          </button>
        </div>

        {/* LOGGED-IN USER SUMMARY */}

        <div className="border-b border-white/10 px-6 py-6">
          <div className="flex items-center gap-3">

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500 text-lg font-black text-white">
              {initials}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {fullName}
              </p>

              <p className="mt-1 text-xs capitalize text-stone-400">
                {role} Account
              </p>
            </div>

          </div>
        </div>

        {/* NAVIGATION */}

        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Main Menu
          </p>

          <Link
            to={dashboardPath}
            onClick={() => setMobileMenu(false)}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiHome size={19} />
            Dashboard
          </Link>

          <Link
            to={productsPath}
            onClick={() => setMobileMenu(false)}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiShoppingBag size={19} />
            Products
          </Link>

          <div className="my-6 border-t border-white/10" />

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-stone-500">
            Account
          </p>

          <div className="flex items-center gap-3 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/10">
            <FiUser size={19} />
            My Profile
          </div>

          <Link
            to={settingsPath}
            onClick={() => setMobileMenu(false)}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-white/10 hover:text-white"
          >
            <FiSettings size={19} />
            Settings
          </Link>

        </nav>

        {/* LOGOUT */}

        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-red-400 transition hover:bg-red-500/10"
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
              onClick={() => setMobileMenu(true)}
              className="rounded-lg p-2 hover:bg-stone-100 lg:hidden"
            >
              <FiMenu size={23} />
            </button>

            <div>
              <h2 className="text-lg font-black md:text-xl">
                My Profile
              </h2>

              <p className="hidden text-xs text-stone-500 sm:block">
                View and manage your personal information.
              </p>
            </div>

          </div>

          <div className="flex items-center gap-3">

            <button
              onClick={() => fetchProfile(false)}
              disabled={refreshing}
              title="Refresh profile"
              className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-bold text-stone-600 transition hover:bg-stone-100 disabled:opacity-50"
            >
              <FiRefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />

              <span className="hidden sm:inline">
                Refresh
              </span>
            </button>

            <div className="hidden items-center gap-3 border-l border-stone-200 pl-4 sm:flex">

              <div className="text-right">
                <p className="text-sm font-bold">
                  {user?.firstName || "User"}
                </p>

                <p className="text-xs text-stone-400">
                  {role} Account
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#151515] text-sm font-black text-orange-500">
                {initials}
              </div>

            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="space-y-7 p-4 md:p-8">

          {/* BREADCRUMB */}

          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
              <span>Dashboard</span>
              <FiChevronRight size={13} />
              <span className="text-orange-500">
                My Profile
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-black tracking-tight md:text-3xl">
              Account Profile
            </h1>

            <p className="mt-2 text-sm text-stone-500">
              Your personal details and account information.
            </p>
          </div>

          {/* PROFILE HERO */}

          <section className="relative overflow-hidden rounded-2xl bg-[#151515] text-white shadow-xl">

            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border-[35px] border-orange-500/10" />

            <div className="absolute -bottom-28 right-32 h-64 w-64 rounded-full bg-orange-500/10 blur-3xl" />

            <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-9">

              {/* AVATAR */}

              <div className="relative mx-auto sm:mx-0">
                <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-4 border-orange-500 bg-[#252525] text-3xl font-black text-orange-500 shadow-2xl sm:h-32 sm:w-32">
                  {initials}
                </div>

                <div className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-xl border-4 border-[#151515] bg-orange-500 text-white">
                  <FiCamera size={16} />
                </div>
              </div>

              {/* USER NAME */}

              <div className="flex-1 text-center sm:text-left">

                <p className="text-xs font-bold uppercase tracking-[3px] text-orange-500">
                  BIE.BRAND MEMBER
                </p>

                <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                  {fullName}
                </h2>

                <p className="mt-2 text-sm text-stone-400">
                  {user?.email || "No email address"}
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">

                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold">
                    <FiShield className="text-orange-500" />
                    {role}
                  </span>

                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold ${
                      status === "active"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        status === "active"
                          ? "bg-emerald-400"
                          : "bg-red-400"
                      }`}
                    />

                    {status === "active"
                      ? "Active Account"
                      : "Inactive Account"}
                  </span>

                </div>

              </div>

              {/* ACCOUNT ID */}

              <div className="hidden rounded-xl border border-white/10 bg-white/5 p-5 text-center sm:block">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
                  Account ID
                </p>

                <p className="mt-2 text-2xl font-black text-orange-500">
                  #{user?.id || "N/A"}
                </p>
              </div>

            </div>

            <div className="relative border-t border-white/10 px-6 py-4 sm:px-9">
              <p className="text-xs font-medium tracking-wide text-stone-400">
                WEAR YOUR IDENTITY. OWN YOUR STYLE.
              </p>
            </div>

          </section>

          {/* PROFILE INFORMATION */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

            {/* PERSONAL DETAILS */}

            <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm xl:col-span-2">

              <div className="flex items-center justify-between border-b border-stone-100 p-5 sm:p-6">

                <div>
                  <h3 className="text-lg font-black">
                    Personal Information
                  </h3>

                  <p className="mt-1 text-xs text-stone-400">
                    Your registered personal details.
                  </p>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <FiUser size={20} />
                </div>

              </div>

              <div className="px-5 sm:px-6">

                <DetailItem
                  icon={FiUser}
                  label="First Name"
                  value={user?.firstName}
                />

                <DetailItem
                  icon={FiUser}
                  label="Last Name"
                  value={user?.lastName}
                />

                <DetailItem
                  icon={FiMail}
                  label="Email Address"
                  value={user?.email}
                />

                <DetailItem
                  icon={FiPhone}
                  label="Phone Number"
                  value={user?.phoneNumber}
                />

              </div>

            </section>

            {/* ACCOUNT INFORMATION */}

            <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">

              <div className="border-b border-stone-100 p-5">
                <h3 className="text-lg font-black">
                  Account Information
                </h3>

                <p className="mt-1 text-xs text-stone-400">
                  Your account registration details.
                </p>
              </div>

              <div className="space-y-5 p-5">

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    User ID
                  </p>

                  <p className="mt-2 text-lg font-black">
                    #{user?.id || "N/A"}
                  </p>
                </div>

                <div className="border-t border-stone-100 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    Account Role
                  </p>

                  <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-orange-50 px-3 py-2 text-sm font-bold text-orange-700">
                    <FiShield />
                    {role}
                  </div>
                </div>

                <div className="border-t border-stone-100 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    Registration Date
                  </p>

                  <p className="mt-2 flex items-center gap-2 text-sm font-bold">
                    <FiCalendar className="text-orange-500" />
                    {formatDate(user?.createdAt)}
                  </p>
                </div>

                <div className="border-t border-stone-100 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    Account Status
                  </p>

                  <p
                    className={`mt-2 flex items-center gap-2 text-sm font-bold ${
                      status === "active"
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    <FiCheckCircle />
                    {status === "active" ? "Active" : "Inactive"}
                  </p>
                </div>

              </div>

            </section>

          </div>

          {/* SECURITY INFORMATION */}

          <section className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5 sm:p-6">

            <div className="flex items-start gap-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
                <FiLock size={21} />
              </div>

              <div className="flex-1">

                <h3 className="font-black text-[#151515]">
                  Keep Your Account Secure
                </h3>

                <p className="mt-2 text-sm leading-6 text-stone-600">
                  Protect your BIE.BRAND account by keeping your
                  password private. Never share your login
                  credentials with another person.
                </p>

                <Link
                  to={settingsPath}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-black text-orange-600 transition hover:text-orange-800"
                >
                  Account Settings
                  <FiChevronRight />
                </Link>

              </div>

            </div>

          </section>

          {/* FOOTER */}

          <footer className="border-t border-stone-200 py-5 text-center">
            <p className="text-xs font-semibold tracking-wide text-stone-400">
              © {new Date().getFullYear()} BIE.BRAND.
              WEAR YOUR IDENTITY.
            </p>
          </footer>

        </div>

      </main>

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

            {notification.type === "success"
              ? <FiCheckCircle size={21} />
              : <FiAlertCircle size={21} />
            }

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

export default Profile;
