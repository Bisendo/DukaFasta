
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../config";
import Navbar from "../Components/Navbar";
import fashionImage from "../assets/3.jpg";

import {
  FiMail,
  FiLock,
  FiEye,
  FiEyeOff,
  FiArrowRight,
  FiArrowLeft,
  FiCheckCircle,
  FiShield,
  FiLoader,
  FiX,
  FiRefreshCw,
  FiKey,
  FiZap,
} from "react-icons/fi";

const Login = () => {
  const navigate = useNavigate();

  // Login states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Password recovery states
  const [forgotPassword, setForgotPassword] = useState(false);
  const [otpStep, setOtpStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Loading and notifications
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({
    show: false,
    message: "",
    type: "success",
  });

  // OTP countdown
  const [countdown, setCountdown] = useState(0);

  // Notification helper
  const showNotification = (message, type = "success") => {
    setNotification({
      show: true,
      message,
      type,
    });
  };

  // Automatically hide notifications
  useEffect(() => {
    if (!notification.show) return;

    const timer = setTimeout(() => {
      setNotification((prev) => ({
        ...prev,
        show: false,
      }));
    }, 4000);

    return () => clearTimeout(timer);
  }, [notification]);

  // OTP countdown
  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // Reset password workflow
  const resetForgotPasswordForm = () => {
    setForgotPassword(false);
    setOtpStep(1);
    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmPassword("");
    setCountdown(0);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      showNotification("Please enter your email and password.", "error");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/users/login`,
        {
          email: cleanEmail,
          password,
        }
      );

      const { token, user } = response.data;

      if (!token || !user) {
        throw new Error("Invalid login response from server.");
      }

      localStorage.setItem("authToken", token);
      localStorage.setItem("user", JSON.stringify(user));

      axios.defaults.headers.common.Authorization = `Bearer ${token}`;

      showNotification("Login successful! Welcome to BIE BRAND.");

      const role = String(user.role || "").toLowerCase();

      setTimeout(() => {
        if (role === "owner") {
          navigate("/owner-dashboard", { replace: true });
        } else if (role === "shopkeeper") {
          navigate("/shopkeeper-dashboard", { replace: true });
        } else if (
          role === "admin" ||
          role === "administrator"
        ) {
          navigate("/admin-dashboard", { replace: true });
        } else {
          navigate("/", { replace: true });
        }
      }, 800);
    } catch (error) {
      console.error("Login error:", error);

      showNotification(
        error.response?.data?.message ||
        error.message ||
        "Login failed. Please check your credentials.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Send OTP
  const handleSendOTP = async (e) => {
    if (e) e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      showNotification("Please enter your email address.", "error");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/users/send-otp`,
        {
          email: cleanEmail,
        }
      );

      if (response.data.success === false) {
        throw new Error(
          response.data.message || "Unable to send OTP."
        );
      }

      setOtpStep(2);
      setOtp("");
      setCountdown(60);

      showNotification(
        response.data.message ||
        "Verification code sent to your email."
      );
    } catch (error) {
      console.error("Send OTP error:", error);

      showNotification(
        error.response?.data?.message ||
        error.message ||
        "Failed to send verification code.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();
    const cleanOTP = otp.trim();

    if (!cleanOTP) {
      showNotification("Please enter your verification code.", "error");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/users/verify-otp`,
        {
          email: cleanEmail,
          otp: cleanOTP,
        }
      );

      if (!response.data.success || !response.data.resetToken) {
        throw new Error(
          response.data.message ||
          "Invalid or expired verification code."
        );
      }

      setResetToken(response.data.resetToken);
      setOtpStep(3);

      showNotification("Email verified successfully.");
    } catch (error) {
      console.error("OTP verification error:", error);

      showNotification(
        error.response?.data?.message ||
        error.message ||
        "Invalid or expired verification code.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Reset password
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      showNotification(
        "Password must contain at least 8 characters.",
        "error"
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showNotification("Passwords do not match.", "error");
      return;
    }

    if (!resetToken) {
      showNotification(
        "Your password reset session has expired. Request a new OTP.",
        "error"
      );
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/users/reset-password`,
        {
          email: email.trim().toLowerCase(),
          resetToken,
          newPassword,
        }
      );

      if (response.data.success === false) {
        throw new Error(
          response.data.message || "Password reset failed."
        );
      }

      resetForgotPasswordForm();
      setPassword("");
      setShowPassword(false);

      showNotification(
        response.data.message ||
        "Password changed successfully. You can now log in."
      );
    } catch (error) {
      console.error("Password reset error:", error);

      showNotification(
        error.response?.data?.message ||
        error.message ||
        "Unable to reset password.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Open forgot password
  const handleForgotPassword = () => {
    setForgotPassword(true);
    setOtpStep(1);
    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmPassword("");
    setCountdown(0);
  };

  // Back to login
  const handleBackToLogin = () => {
    resetForgotPasswordForm();
  };

  // Registration
  const handleRegister = () => {
    navigate("/register");
  };

  // Reusable input styling
  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-blue-700 focus:bg-white focus:ring-4 focus:ring-orange-100";

  const buttonClass =
    "flex w-full items-center justify-center gap-2.5 rounded-xl bg-blue-700 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gradient-to-br from-gray-100 via-white to-orange-50">

      {/* NAVBAR */}
      <div className="shrink-0">
        <Navbar />
      </div>

      {/* NOTIFICATION */}
      {notification.show && (
        <div
          className={`fixed right-4 top-20 z-[100] flex max-w-sm items-center gap-3 rounded-xl px-4 py-3 shadow-2xl ${notification.type === "success"
              ? "bg-green-600 text-white"
              : "bg-red-600 text-white"
            }`}
        >
          {notification.type === "success" ? (
            <FiCheckCircle className="h-5 w-5 shrink-0" />
          ) : (
            <FiX className="h-5 w-5 shrink-0" />
          )}

          <p className="text-xs font-medium sm:text-sm">
            {notification.message}
          </p>

          <button
            type="button"
            onClick={() =>
              setNotification((prev) => ({
                ...prev,
                show: false,
              }))
            }
            className="ml-auto"
            aria-label="Close notification"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* MAIN PAGE */}
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-3 py-3 sm:px-5 md:overflow-hidden md:px-6">

        {/* MAIN CARD */}
        <div className="grid w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl md:h-full md:max-h-[780px] md:grid-cols-2 md:rounded-3xl">

          {/* LEFT BRAND SECTION */}
          <section className="relative hidden min-h-0 overflow-hidden bg-black md:block">

            {/* Background image */}
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url(${fashionImage})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
              }}
            />

            {/* Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-black/95 via-black/65 to-orange-950/80" />

            {/* Decoration */}
            <div className="absolute -left-24 top-12 h-64 w-64 rounded-full border-[30px] border-orange-500/20" />

            <div className="relative z-10 flex h-full flex-col justify-between p-8 text-white lg:p-11 xl:p-14">

              {/* Brand content */}
              <div>
                <div className="mb-8 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-2xl font-black">
                    B
                  </div>

                  <div>
                    <h1 className="text-xl font-black tracking-[0.2em]">
                      BIE BRAND
                    </h1>
                    <p className="text-[9px] tracking-[0.35em] text-orange-400">
                      STREETWEAR CULTURE
                    </p>
                  </div>
                </div>

                <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-400/40 bg-orange-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                  <FiZap />
                  Wear Your Identity
                </p>

                <h6 className="max-w-lg text-2xl font-black uppercase leading-[1.08] lg:text-2xl xl:text-2xl">
                  Style That
                  <span className="block text-orange-500">
                    Speaks.
                  </span>
                  Confidence That
                  <span className="block">Stays.</span>
                </h6>

                {/* <p className="mt-5 max-w-sm text-sm leading-6 text-gray-300 lg:text-base">
                  Welcome to BIE BRAND. Discover fashion that represents
                  your personality, your confidence and your lifestyle.
                </p> */}
              </div>

              {/* Bottom content */}
              <div>
                <div className="mb-5 flex items-center gap-3">
                  <div className="h-1 w-12 rounded-full bg-orange-500" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gray-300">
                    Built for your lifestyle
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-white/20 pt-5">
                  <div>
                    <p className="text-xl font-black text-orange-500">01</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-gray-300">
                      Original Style
                    </p>
                  </div>

                  <div>
                    <p className="text-xl font-black text-orange-500">02</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-gray-300">
                      Quality Fashion
                    </p>
                  </div>

                  <div>
                    <p className="text-xl font-black text-orange-500">03</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-gray-300">
                      Your Identity
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT AUTHENTICATION SECTION */}
          <section className="flex min-h-0 flex-col justify-center px-5 py-6 sm:px-10 md:px-8 md:py-5 lg:px-12 xl:px-16">

            {/* Mobile brand */}
            <div className="mb-5 flex items-center gap-3 md:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-xl font-black text-white">
                B
              </div>

              <div>
                <h1 className="text-lg font-black tracking-[0.18em] text-gray-950">
                  BIE BRAND
                </h1>
                <p className="text-[9px] font-bold tracking-[0.25em] text-orange-500">
                  STREETWEAR CULTURE
                </p>
              </div>
            </div>

            {/* LOGIN */}
            {!forgotPassword && (
              <div className="mx-auto w-full max-w-md">

                <div className="mb-6">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                    <FiLock className="h-5 w-5" />
                  </div>

                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.25em] text-orange-500">
                    Welcome Back
                  </p>

                  <h2 className="text-3xl font-black text-blue-7000 lg:text-4xl">
                    Sign In
                  </h2>

                  <p className="mt-2 text-xs leading-5 text-gray-500 sm:text-sm">
                    Access your BIE BRAND account and continue your experience.
                  </p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">

                  {/* Email */}
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-gray-700">
                      Email Address
                    </label>

                    <div className="relative">
                      <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        autoComplete="email"
                        required
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-bold text-gray-700">
                        Password
                      </label>

                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-[11px] font-bold text-blue-600 hover:text-blu-700"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <div className="relative">
                      <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                        className={`${inputClass} pr-12`}
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <FiEyeOff /> : <FiEye />}
                      </button>
                    </div>
                  </div>

                  {/* Login button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className={`${buttonClass} group bg-gradient-to-br from-blue-900 to-blue-700`}

                  >
                    {loading ? (
                      <>
                        <FiLoader className="animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign In
                        <FiArrowRight className="transition group-hover:translate-x-1 " />
                      </>
                    )}
                  </button>
                </form>

                {/* Register */}
                <div className="mt-6 border-t border-gray-100 pt-5 text-center">
                  <p className="text-xs text-gray-500 sm:text-sm">
                    Don't have an account?

                    <button
                      type="button"
                      onClick={handleRegister}
                      className="ml-2 font-bold text-blue-600 hover:text-blue-700"
                    >
                      Create Account
                    </button>
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-gray-400 sm:text-xs">
                  <FiShield className="text-orange-500" />
                  Secure authentication powered by BIE BRAND
                </div>
              </div>
            )}

            {/* FORGOT PASSWORD */}
            {forgotPassword && (
              <div className="mx-auto w-full max-w-md">

                {/* Back button */}
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="mb-5 flex items-center gap-2 text-xs font-bold text-blue-700 transition hover:text-blue-600"
                >
                  <FiArrowLeft />
                  Back to login
                </button>

                {/* Heading */}
                <div className="mb-5">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                    <FiKey className="h-5 w-5" />
                  </div>

                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.25em] text-blue-700">
                    Account Recovery
                  </p>

                  <h2 className="text-2xl font-black text-gray-950 sm:text-3xl">
                    Reset Password
                  </h2>

                  <p className="mt-2 text-xs leading-5 text-gray-500">
                    Follow the steps below to securely recover your account.
                  </p>
                </div>

                {/* Progress */}
                <div className="mb-6 flex items-center">
                  {[1, 2, 3].map((step, index) => (
                    <React.Fragment key={step}>
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${otpStep >= step
                            ? "bg-blue-700 text-white"
                            : "bg-gray-100 text-gray-400"
                          }`}
                      >
                        {otpStep > step ? <FiCheckCircle /> : step}
                      </div>

                      {index !== 2 && (
                        <div
                          className={`h-1 flex-1 rounded-full ${otpStep > step
                              ? "bg-blue-700"
                              : "bg-gray-100"
                            }`}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                {/* STEP 1: EMAIL */}
                {otpStep === 1 && (
                  <form onSubmit={handleSendOTP} className="space-y-4">
                    <div>
                      <h3 className="mb-1 text-base font-bold text-gray-900">
                        Verify your email
                      </h3>

                      <p className="mb-4 text-xs leading-5 text-gray-500">
                        Enter the email address associated with your account.
                        We will send you a verification code.
                      </p>

                      <label className="mb-1.5 block text-xs font-bold text-gray-700">
                        Email Address
                      </label>

                      <div className="relative">
                        <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          autoComplete="email"
                          required
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className={buttonClass}
                    >
                      {loading ? (
                        <>
                          <FiLoader className="animate-spin" />
                          Sending code...
                        </>
                      ) : (
                        <>
                          Send Verification Code
                          <FiArrowRight />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* STEP 2: OTP */}
                {otpStep === 2 && (
                  <form onSubmit={handleVerifyOTP} className="space-y-4">
                    <div>
                      <h3 className="mb-1 text-base font-bold text-gray-900">
                        Enter verification code
                      </h3>

                      <p className="mb-4 text-xs leading-5 text-gray-500">
                        We sent a verification code to{" "}
                        <span className="font-bold text-gray-800">
                          {email}
                        </span>.
                      </p>

                      <label className="mb-1.5 block text-xs font-bold text-gray-700">
                        Verification Code
                      </label>

                      <input
                        type="text"
                        value={otp}
                        onChange={(e) =>
                          setOtp(
                            e.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        placeholder="Enter OTP"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 text-center text-xl font-black tracking-[0.5em] outline-none transition focus:border-blue-700 focus:bg-white focus:ring-4 focus:ring-orange-100"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !otp.trim()}
                      className={buttonClass}
                    >
                      {loading ? (
                        <>
                          <FiLoader className="animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          Verify Code
                          <FiArrowRight />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">
                        Didn't receive the code?
                      </span>

                      <button
                        type="button"
                        onClick={() => handleSendOTP()}
                        disabled={loading || countdown > 0}
                        className="flex items-center gap-1.5 font-bold text-orange-600 disabled:cursor-not-allowed disabled:text-gray-400"
                      >
                        <FiRefreshCw />

                        {countdown > 0
                          ? `Resend in ${countdown}s`
                          : "Resend OTP"}
                      </button>
                    </div>
                  </form>
                )}

                {/* STEP 3: NEW PASSWORD */}
                {otpStep === 3 && (
                  <form
                    onSubmit={handleResetPassword}
                    className="space-y-4"
                  >
                    <div>
                      <h3 className="mb-1 text-base font-bold text-gray-900">
                        Create new password
                      </h3>

                      <p className="mb-4 text-xs text-gray-500">
                        Your email has been verified. Enter your new password.
                      </p>

                      {/* New password */}
                      <label className="mb-1.5 block text-xs font-bold text-gray-700">
                        New Password
                      </label>

                      <div className="relative mb-4">
                        <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                        <input
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 8 characters"
                          autoComplete="new-password"
                          minLength={8}
                          required
                          className={`${inputClass} pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-700"
                          aria-label="Toggle new password visibility"
                        >
                          {showNewPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                      </div>

                      {/* Confirm password */}
                      <label className="mb-1.5 block text-xs font-bold text-gray-700">
                        Confirm New Password
                      </label>

                      <div className="relative">
                        <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) =>
                            setConfirmPassword(e.target.value)
                          }
                          placeholder="Confirm your password"
                          autoComplete="new-password"
                          required
                          className={`${inputClass} pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-700"
                          aria-label="Toggle confirm password visibility"
                        >
                          {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                      </div>

                      <p className="mt-2 text-[10px] text-gray-400">
                        Use at least 8 characters for your password.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className={buttonClass}
                    >
                      {loading ? (
                        <>
                          <FiLoader className="animate-spin" />
                          Updating password...
                        </>
                      ) : (
                        <>
                          Reset Password
                          <FiCheckCircle />
                        </>
                      )}
                    </button>
                  </form>
                )}

                <div className="mt-5 flex items-center justify-center gap-2 border-t border-gray-100 pt-4 text-[10px] text-gray-400 sm:text-xs">
                  <FiShield className="text-blue-700" />
                  Your account security matters to us.
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default Login;
