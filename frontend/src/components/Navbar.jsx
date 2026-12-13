import React, { useState } from "react";
import {
  Calendar,
  LogOut,
  Menu,
  ShieldCheck,
  Ticket,
  UserCheck,
  X,
} from "lucide-react";

export const Navbar = ({
  currentPage,
  onNavigate,
  user,
  activeBookingCount,
  onLogout,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  const navItems = [
    ...(user?.role === "organizer"
      ? [{ id: "organizer", label: "My Events", icon: ShieldCheck }]
      : []),
    {
      id: "events",
      label: user?.role === "organizer" ? "Browse Events" : "Events",
      icon: Calendar,
    },
    ...(user
      ? [
          {
            id: "bookings",
            label: "My Bookings",
            icon: Ticket,
            badge: activeBookingCount,
          },
        ]
      : []),
    ...(user?.role === "admin"
      ? [{ id: "admin", label: "Admin Panel", icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleNav("events")}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-rose-500 shadow-sm ring-1 ring-zinc-800">
            <Ticket className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-lg font-extrabold tracking-tight text-zinc-900">
              EventHub
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Box Office
            </span>
          </span>
        </button>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-rose-400" : ""}`} />
                {item.label}
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-rose-600 text-white"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                <UserCheck className="h-4 w-4 text-zinc-700" />
                <span className="text-sm font-semibold text-zinc-900">
                  {user.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                    user.role === "admin"
                      ? "bg-rose-600 text-white"
                      : user.role === "organizer"
                      ? "bg-zinc-900 text-amber-300"
                      : "bg-zinc-200 text-zinc-800"
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav("login")}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  currentPage === "login"
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleNav("register")}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                Register
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-zinc-700 hover:bg-zinc-100 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        active ? "bg-rose-600 text-white" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-2 border-t border-zinc-100 pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">
                      {user.name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {user.email} ({user.role})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onLogout();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-800"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleNav("login")}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-800"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav("register")}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
