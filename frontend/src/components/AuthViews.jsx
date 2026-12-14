import React, { useState } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  User,
  UserPlus,
} from "lucide-react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthView = ({
  mode = "login",
  onSwitchMode,
  onLogin,
  onRegister,
  onBackHome,
}) => {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState(() => {
    const param = new URLSearchParams(window.location.search).get("role");
    return param === "organizer" ? "organizer" : "customer";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedId = identifier.trim();

    if (isRegister) {
      if (name.trim().length < 2) {
        setError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (!trimmedId || !EMAIL_PATTERN.test(trimmedId)) {
        setError("Please enter a valid email address.");
        return;
      }
      if (password.length < 8 || password.length > 128) {
        setError("Password must be between 8 and 128 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    } else {
      if (!trimmedId) {
        setError("Please enter your email or username.");
        return;
      }
      if (!password) {
        setError("Please enter your password.");
        return;
      }
    }

    setError("");
    setSubmitting(true);
    try {
      if (isRegister) {
        await onRegister({ name, email: trimmedId, password, role });
      } else {
        await onLogin({ identifier: trimmedId, password });
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <button
        type="button"
        onClick={onBackHome}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-700 transition hover:text-rose-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </button>

      <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-xl shadow-zinc-200/60 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900 text-rose-500 shadow-md ring-1 ring-zinc-800">
            {isRegister ? (
              <UserPlus className="h-6 w-6" />
            ) : (
              <Lock className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            {isRegister ? "Create Your Account" : "Welcome Back"}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            {isRegister
              ? "Register as a Customer or Event Organizer to get started."
              : "Sign in with your account credentials to continue."}
          </p>
        </div>

        {error && (
          <div
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isRegister && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-sm font-semibold text-zinc-800"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-identifier"
              className="mb-1.5 block text-sm font-semibold text-zinc-800"
            >
              {isRegister ? "Email Address" : "Email or Username"}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="auth-identifier"
                type={isRegister ? "email" : "text"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={isRegister ? "you@example.com" : "you@example.com or username"}
                autoComplete={isRegister ? "email" : "username"}
                className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-sm font-semibold text-zinc-800"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-10 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {isRegister && (
            <>
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-sm font-semibold text-zinc-800"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-role"
                  className="mb-1.5 block text-sm font-semibold text-zinc-800"
                >
                  Account Type
                </label>
                <div className="relative">
                  <Shield className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setRole(nextRole);
                      const url = new URL(window.location.href);
                      url.searchParams.set("role", nextRole);
                      window.history.replaceState({}, "", url.pathname + url.search);
                    }}
                    className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
                  >
                    <option value="customer">Customer (Browse &amp; Book Tickets)</option>
                    <option value="organizer">Event Organizer (Host &amp; Manage Events)</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? "Please wait..."
              : isRegister
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600">
          {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setError("");
              onSwitchMode(isRegister ? "login" : "register");
            }}
            className="font-semibold text-rose-600 hover:text-rose-700 hover:underline"
          >
            {isRegister ? "Login here" : "Register now"}
          </button>
        </p>
      </div>
    </div>
  );
};
