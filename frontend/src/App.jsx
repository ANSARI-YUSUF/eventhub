import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Code2, ExternalLink, Ticket, X } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { AuthView } from "./components/AuthViews";
import { EventsDashboard } from "./components/EventsDashboard";
import { BookingModal } from "./components/BookingModal";
import { MyBookingsPage } from "./components/MyBookingsPage";
import { AdminDashboard } from "./components/AdminDashboard";
import {
  addEventSeatsAdmin,
  bookEventTickets,
  cancelUserBooking,
  createEventAdmin,
  deleteEventAdmin,
  fetchCurrentUser,
  fetchEvents,
  fetchUserBookings,
  getStoredSession,
  loginUser,
  logoutUser,
  registerUser,
  updateEventAdmin,
} from "./services/api";

const PAGE_PATHS = {
  events: "/",
  bookings: "/bookings",
  organizer: "/organizer",
  admin: "/admin",
  login: "/login",
  register: "/register",
};

const getPageFromLocation = () => {
  const { pathname } = window.location;
  if (pathname === PAGE_PATHS.bookings) return "bookings";
  if (pathname === PAGE_PATHS.organizer) return "organizer";
  if (pathname === PAGE_PATHS.admin) return "admin";
  if (pathname === PAGE_PATHS.register) return "register";
  if (pathname === PAGE_PATHS.login || pathname === "/signin") return "login";
  return "events";
};

const App = () => {
  const [currentPage, setCurrentPage] = useState(getPageFromLocation);
  const [user, setUser] = useState(getStoredSession);
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bookingEvent, setBookingEvent] = useState(null);
  const [pendingBookingEvent, setPendingBookingEvent] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  const navigateTo = (page) => {
    const targetPath = PAGE_PATHS[page] || PAGE_PATHS.events;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handlePopState = () => setCurrentPage(getPageFromLocation());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const resetSession = (nextPage = "login") => {
    setUser(null);
    setEvents([]);
    setBookings([]);
    setBookingEvent(null);
    setPendingBookingEvent(null);
    navigateTo(nextPage);
  };

  useEffect(() => {
    if (!getStoredSession()) return undefined;
    let active = true;
    fetchCurrentUser()
      .then((freshUser) => {
        if (!active || !freshUser) return;
        setUser((prev) =>
          prev &&
          prev.id === freshUser.id &&
          prev.role === freshUser.role &&
          prev.name === freshUser.name &&
          prev.email === freshUser.email
            ? prev
            : freshUser
        );
      })
      .catch((err) => {
        if (active && err?.status === 401) {
          resetSession("login");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const loadProtectedData = async () => {
      setLoading(true);
      try {
        const [fetchedEvents, fetchedBookings] = await Promise.all([
          fetchEvents({ includePast: true }),
          fetchUserBookings(),
        ]);
        if (active) {
          setEvents(fetchedEvents);
          setBookings(fetchedBookings);
        }
      } catch (err) {
        if (active) {
          if (err?.status === 401) {
            resetSession("login");
          } else {
            showToast(err.message || "Could not load events.", "error");
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProtectedData();
    return () => {
      active = false;
    };
  }, [user]);

  const visibleEvents = useMemo(() => (user ? events : []), [user, events]);
  const visibleBookings = useMemo(() => (user ? bookings : []), [user, bookings]);

  const activeBookingCount = useMemo(
    () => visibleBookings.filter((b) => b.status === "confirmed").length,
    [visibleBookings]
  );

  const handleAuthSuccess = (authenticatedUser, welcomeMessage) => {
    setUser(authenticatedUser);
    showToast(welcomeMessage);
    if (pendingBookingEvent) {
      setBookingEvent(pendingBookingEvent);
      setPendingBookingEvent(null);
      navigateTo("events");
      return;
    }
    if (authenticatedUser.role === "organizer") {
      navigateTo("organizer");
      return;
    }
    if (authenticatedUser.role === "admin") {
      navigateTo("admin");
      return;
    }
    navigateTo("events");
  };

  const handleLogin = async (credentials) => {
    const loggedIn = await loginUser(credentials);
    handleAuthSuccess(loggedIn, `Welcome back, ${loggedIn.name}!`);
  };

  const handleRegister = async (registration) => {
    const registered = await registerUser(registration);
    handleAuthSuccess(registered, `Account created for ${registered.name}!`);
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setEvents([]);
    setBookings([]);
    setBookingEvent(null);
    setPendingBookingEvent(null);
    showToast("You have been logged out.");
    if (currentPage === "bookings" || currentPage === "admin" || currentPage === "organizer") {
      navigateTo("events");
    }
  };

  const handleBookClick = (event) => {
    if (!user) {
      setPendingBookingEvent(event);
      showToast("Please sign in to book tickets.", "info");
      navigateTo("login");
      return;
    }
    setBookingEvent(event);
  };

  const handleConfirmBooking = async (eventId, tickets) => {
    const result = await bookEventTickets({ eventId, tickets });
    setEvents((prev) =>
      prev.map((evt) => (evt.id === result.event.id ? result.event : evt))
    );
    setBookings((prev) => [result.booking, ...prev]);
    setBookingEvent(null);
    showToast(`Booked ${tickets} ${tickets === 1 ? "ticket" : "tickets"}!`);
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      const result = await cancelUserBooking({ bookingId });
      setBookings((prev) =>
        prev.map((b) => (b.id === result.booking.id ? result.booking : b))
      );
      if (result.event) {
        setEvents((prev) =>
          prev.map((evt) => (evt.id === result.event.id ? result.event : evt))
        );
      }
      showToast("Booking cancelled and seats restored.");
    } catch (err) {
      showToast(err.message || "Could not cancel booking.", "error");
    }
  };

  const handleCreateEvent = async (eventInput) => {
    const created = await createEventAdmin(eventInput);
    setEvents((prev) => [created, ...prev]);
    showToast("Event created successfully.");
  };

  const handleUpdateEvent = async (eventId, updates) => {
    const updated = await updateEventAdmin(eventId, updates);
    setEvents((prev) =>
      prev.map((evt) => (evt.id === updated.id ? updated : evt))
    );
    showToast("Event updated successfully.");
  };

  const handleDeleteEvent = async (eventId) => {
    try {
      await deleteEventAdmin(eventId);
      setEvents((prev) => prev.filter((evt) => evt.id !== eventId));
      const refreshedBookings = await fetchUserBookings();
      setBookings(refreshedBookings);
      showToast("Event deleted.");
    } catch (err) {
      showToast(err.message || "Could not delete event.", "error");
    }
  };

  const handleAddSeats = async (eventId, seatsToAdd) => {
    try {
      const updated = await addEventSeatsAdmin(eventId, seatsToAdd);
      setEvents((prev) =>
        prev.map((evt) => (evt.id === updated.id ? updated : evt))
      );
      showToast(`Added ${seatsToAdd} seats.`);
    } catch (err) {
      showToast(err.message || "Could not add seats.", "error");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f7f4] text-zinc-900">
      <Navbar
        currentPage={currentPage}
        onNavigate={navigateTo}
        user={user}
        activeBookingCount={activeBookingCount}
        onLogout={handleLogout}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
              toast.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-zinc-200 bg-zinc-900 text-white"
            }`}
            role="status"
          >
            {toast.type === "error" ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className={`ml-auto ${
                toast.type === "error"
                  ? "text-rose-400 hover:text-rose-700"
                  : "text-zinc-400 hover:text-white"
              }`}
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-7xl px-4 py-20 text-center text-sm font-semibold text-neutral-500">
            Loading events...
          </div>
        ) : currentPage === "login" || currentPage === "register" ? (
          <AuthView
            key={currentPage}
            mode={currentPage}
            onSwitchMode={(nextMode) => navigateTo(nextMode)}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onBackHome={() => navigateTo("events")}
          />
        ) : currentPage === "bookings" ? (
          <MyBookingsPage
            user={user}
            bookings={visibleBookings}
            events={visibleEvents}
            onCancelBooking={handleCancelBooking}
            onExploreEvents={() => navigateTo("events")}
            onGoToMyEvents={() =>
              navigateTo(user?.role === "admin" ? "admin" : "organizer")
            }
            onOpenLogin={() => navigateTo("login")}
          />
        ) : currentPage === "admin" || currentPage === "organizer" ? (
          <AdminDashboard
            user={user}
            events={visibleEvents}
            onCreateEvent={handleCreateEvent}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onAddSeats={handleAddSeats}
            onOpenLogin={() => navigateTo("login")}
            onBackHome={() => navigateTo("events")}
          />
        ) : (
          <EventsDashboard
            events={visibleEvents}
            user={user}
            activeBookingCount={activeBookingCount}
            onBookClick={handleBookClick}
            onOpenAuth={(mode) => navigateTo(mode)}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-zinc-600 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-rose-500">
              <Ticket className="h-4 w-4" />
            </span>
            <span className="font-bold text-zinc-900">EventHub</span>
            <span className="text-zinc-400">•</span>
            <span>Event Ticket Booking System</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-zinc-700">
              <Code2 className="h-4 w-4 text-rose-600" />
              Developed by{" "}
              <strong className="font-bold text-zinc-900">Yusuf Ansari</strong>
            </span>
            <a
              href="https://github.com/ANSARI-YUSUF"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-600"
            >
              GitHub
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </footer>

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
};

export default App;
