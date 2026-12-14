import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  DollarSign,
  Mail,
  MapPin,
  Ticket,
  User,
  Users,
  XCircle,
} from "lucide-react";
import { fetchEventBookings, fetchEvents } from "../services/api";
import {
  canCancelBooking,
  formatCurrency,
  formatEventDate,
  isEventStarted,
} from "../utils/eventUtils";

const OrganizerBookingsView = ({ user, onGoToMyEvents }) => {
  const isAdmin = user?.role === "admin";
  const [myEvents, setMyEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [eventBookings, setEventBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadMyEvents = async () => {
      setLoadingEvents(true);
      setError("");
      try {
        const fetched = await fetchEvents({
          includePast: true,
          mine: !isAdmin,
          organizerName: isAdmin ? "" : user.name,
        });
        if (!active) return;
        setMyEvents(fetched);
        if (fetched.length > 0) {
          setSelectedEventId((prev) =>
            prev && fetched.some((e) => e.id === prev) ? prev : fetched[0].id
          );
        } else {
          setSelectedEventId("");
          setEventBookings([]);
        }
      } catch (err) {
        if (active) setError(err.message || "Failed to load your events.");
      } finally {
        if (active) setLoadingEvents(false);
      }
    };
    loadMyEvents();
    return () => {
      active = false;
    };
  }, [user.id, user.name, isAdmin]);

  useEffect(() => {
    if (!selectedEventId) return undefined;
    let active = true;
    const loadEventCustomers = async () => {
      setLoadingBookings(true);
      setError("");
      try {
        const data = await fetchEventBookings(selectedEventId);
        if (active) {
          setEventBookings(data.bookings || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to fetch bookings for this event.");
          setEventBookings([]);
        }
      } finally {
        if (active) setLoadingBookings(false);
      }
    };
    loadEventCustomers();
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  const selectedEvent = useMemo(
    () => myEvents.find((e) => e.id === selectedEventId) || null,
    [myEvents, selectedEventId]
  );

  const visibleEventBookings = useMemo(
    () => (selectedEventId ? eventBookings : []),
    [selectedEventId, eventBookings]
  );

  const summary = useMemo(() => {
    const confirmed = visibleEventBookings.filter((b) => b.status === "confirmed");
    return {
      confirmedCount: confirmed.length,
      ticketsSold: confirmed.reduce((sum, b) => sum + Number(b.tickets || 0), 0),
      revenue: confirmed.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0),
    };
  }, [visibleEventBookings]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">
            Event Bookings &amp; Attendees
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            {isAdmin
              ? "Select any event to inspect all customers who booked it."
              : "Select one of your created events to see the customers who booked it."}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToMyEvents}
          className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          {isAdmin ? "Manage All Events" : "Manage My Events"}
        </button>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {loadingEvents ? (
        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm font-semibold text-zinc-500">
          Loading your events...
        </div>
      ) : myEvents.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-zinc-400" />
          <p className="mt-3 text-base font-semibold text-zinc-900">
            You haven&apos;t created any events yet.
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Create an event in &ldquo;My Events&rdquo; to start receiving
            customer bookings.
          </p>
          <button
            type="button"
            onClick={onGoToMyEvents}
            className="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            Go to My Events
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500">
              {isAdmin ? "All Events" : "Your Created Events"} ({myEvents.length})
            </p>
            <div className="flex flex-wrap gap-2.5">
              {myEvents.map((evt) => {
                const active = evt.id === selectedEventId;
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setSelectedEventId(evt.id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white shadow-sm"
                        : "border-zinc-200 bg-[#f8f7f4] text-zinc-900 hover:border-zinc-400"
                    }`}
                  >
                    <span
                      className={`font-mono text-xs ${
                        active ? "text-rose-400" : "text-rose-600"
                      }`}
                    >
                      {evt.eventCode}
                    </span>
                    <span>{evt.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedEvent && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Confirmed Bookings
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-zinc-900">
                      {summary.confirmedCount}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-rose-400">
                    <Users className="h-5 w-5" />
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Tickets Sold / Left
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-zinc-900">
                      {summary.ticketsSold}{" "}
                      <span className="text-sm font-medium text-zinc-500">
                        / {selectedEvent.seatsAvailable} left
                      </span>
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Ticket className="h-5 w-5" />
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Confirmed Revenue
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-zinc-900">
                      {formatCurrency(summary.revenue)}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <DollarSign className="h-5 w-5" />
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                <div className="border-b border-zinc-100 px-5 py-4">
                  <h2 className="text-lg font-bold text-zinc-900">
                    Customers Who Booked: {selectedEvent.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {formatEventDate(selectedEvent.dateTime)} •{" "}
                    {selectedEvent.venue}
                  </p>
                </div>

                {loadingBookings ? (
                  <div className="p-10 text-center text-sm font-semibold text-zinc-500">
                    Loading customer bookings...
                  </div>
                ) : visibleEventBookings.length === 0 ? (
                  <div className="p-10 text-center">
                    <Users className="mx-auto h-8 w-8 text-zinc-400" />
                    <p className="mt-2 text-sm font-semibold text-zinc-700">
                      No customers have booked this event yet.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
                      <thead className="bg-zinc-50 text-xs font-bold uppercase tracking-wider text-zinc-500">
                        <tr>
                          <th className="px-5 py-3.5">Customer</th>
                          <th className="px-5 py-3.5">Tickets</th>
                          <th className="px-5 py-3.5">Total Price</th>
                          <th className="px-5 py-3.5">Booked At</th>
                          <th className="px-5 py-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {visibleEventBookings.map((b) => (
                          <tr key={b.id} className="hover:bg-zinc-50">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2 font-bold text-zinc-900">
                                <User className="h-4 w-4 text-rose-600" />
                                {b.user?.name || "Customer"}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                                <Mail className="h-3.5 w-3.5" />
                                {b.user?.email || "—"}
                              </div>
                            </td>
                            <td className="px-5 py-4 font-semibold text-zinc-800">
                              {b.tickets}
                            </td>
                            <td className="px-5 py-4 font-semibold text-zinc-800">
                              {formatCurrency(b.totalPrice)}
                            </td>
                            <td className="px-5 py-4 text-xs text-zinc-600">
                              {formatEventDate(b.bookedAt)}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                                  b.status === "cancelled"
                                    ? "bg-zinc-100 text-zinc-600"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {b.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const MyBookingsPage = ({
  user,
  bookings,
  events,
  onCancelBooking,
  onExploreEvents,
  onGoToMyEvents,
  onOpenLogin,
}) => {
  const [filter, setFilter] = useState("all");
  const [cancellingId, setCancellingId] = useState("");
  const [organizerTab, setOrganizerTab] = useState("event_bookings");

  const eventMap = useMemo(() => {
    const map = new Map();
    events.forEach((evt) => map.set(evt.id, evt));
    return map;
  }, [events]);

  const filteredBookings = useMemo(() => {
    if (filter === "confirmed") {
      return bookings.filter((b) => b.status === "confirmed");
    }
    if (filter === "cancelled") {
      return bookings.filter((b) => b.status === "cancelled");
    }
    return bookings;
  }, [bookings, filter]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <Ticket className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-4 text-2xl font-bold text-zinc-900">
            Sign in to view your bookings
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Track upcoming event tickets and cancel eligible reservations anytime.
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            className="mt-6 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  if (user.role === "organizer" || user.role === "admin") {
    return (
      <div>
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setOrganizerTab("event_bookings")}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                organizerTab === "event_bookings"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {user.role === "admin"
                ? "All Event Bookings"
                : "Bookings for My Events"}
            </button>
            <button
              type="button"
              onClick={() => setOrganizerTab("personal")}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                organizerTab === "personal"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              My Personal Tickets ({bookings.length})
            </button>
          </div>
        </div>

        {organizerTab === "event_bookings" ? (
          <OrganizerBookingsView user={user} onGoToMyEvents={onGoToMyEvents} />
        ) : (
          <PersonalBookingsList
            user={user}
            bookings={bookings}
            filteredBookings={filteredBookings}
            filter={filter}
            setFilter={setFilter}
            eventMap={eventMap}
            cancellingId={cancellingId}
            setCancellingId={setCancellingId}
            onCancelBooking={onCancelBooking}
            onExploreEvents={onExploreEvents}
          />
        )}
      </div>
    );
  }

  return (
    <PersonalBookingsList
      user={user}
      bookings={bookings}
      filteredBookings={filteredBookings}
      filter={filter}
      setFilter={setFilter}
      eventMap={eventMap}
      cancellingId={cancellingId}
      setCancellingId={setCancellingId}
      onCancelBooking={onCancelBooking}
      onExploreEvents={onExploreEvents}
    />
  );
};

const PersonalBookingsList = ({
  user,
  bookings,
  filteredBookings,
  filter,
  setFilter,
  eventMap,
  cancellingId,
  setCancellingId,
  onCancelBooking,
  onExploreEvents,
}) => {
  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      await onCancelBooking(bookingId);
    } finally {
      setCancellingId("");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Manage reservations for{" "}
            <span className="font-semibold text-zinc-900">{user.email}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1">
          {[
            { id: "all", label: `All (${bookings.length})` },
            {
              id: "confirmed",
              label: `Confirmed (${
                bookings.filter((b) => b.status === "confirmed").length
              })`,
            },
            {
              id: "cancelled",
              label: `Cancelled (${
                bookings.filter((b) => b.status === "cancelled").length
              })`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.id
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-zinc-400" />
          <p className="mt-3 text-base font-semibold text-zinc-900">
            No bookings found here yet.
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Browse upcoming events and reserve your tickets.
          </p>
          <button
            type="button"
            onClick={onExploreEvents}
            className="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            Browse Events
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filteredBookings.map((booking) => {
            const event = booking.event || eventMap.get(booking.eventId);
            const cancellable = canCancelBooking(booking, event);
            const started = event ? isEventStarted(event) : true;
            const isCancelled = booking.status === "cancelled";

            return (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                        isCancelled
                          ? "bg-zinc-100 text-zinc-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {booking.status}
                    </span>
                    {event?.eventCode && (
                      <span className="font-mono text-xs font-semibold text-rose-600">
                        {event.eventCode}
                      </span>
                    )}
                    <span className="text-xs font-medium text-zinc-400">
                      Ref: {booking.id}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-zinc-900">
                    {event ? event.name : "Event Removed"}
                  </h2>

                  {event && (
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5 text-rose-600" />
                        {formatEventDate(event.dateTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                        {event.venue}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-zinc-500">
                    Booked {booking.tickets}{" "}
                    {booking.tickets === 1 ? "ticket" : "tickets"} • Total{" "}
                    <span className="font-semibold text-zinc-900">
                      {formatCurrency(booking.totalPrice)}
                    </span>{" "}
                    • {formatEventDate(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  {cancellable ? (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                    </button>
                  ) : (
                    <span className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-500">
                      {isCancelled
                        ? "Cancelled"
                        : started
                        ? "Event Started — Locked"
                        : "Unavailable"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
