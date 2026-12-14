import React, { useEffect, useState } from "react";
import {
  Edit3,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { EVENT_CATEGORIES } from "../data/seedEvents";
import { fetchEvents } from "../services/api";
import {
  formatCurrency,
  formatEventDate,
  getEventStatus,
  toDateTimeLocalValue,
} from "../utils/eventUtils";

const emptyForm = () => {
  const defaultDate = new Date(Date.now() + 48 * 60 * 60 * 1000);
  defaultDate.setMinutes(0, 0, 0);
  return {
    eventCode: "",
    name: "",
    category: EVENT_CATEGORIES[0],
    venue: "",
    dateTime: toDateTimeLocalValue(defaultDate.toISOString()),
    ticketPrice: 40,
    seatsAvailable: 100,
    description: "",
  };
};

export const AdminDashboard = ({
  user,
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats,
  onOpenLogin,
  onBackHome,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formState, setFormState] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [seatInputs, setSeatInputs] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [myEvents, setMyEvents] = useState(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const isAdmin = user?.role === "admin";
  const isOrganizer = user?.role === "organizer";

  const fieldCls =
    "w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10";

  const loadManagedEvents = async () => {
    setLoadingEvents(true);
    setFetchError("");
    try {
      const fetched = await fetchEvents({
        includePast: true,
        mine: isOrganizer,
        organizerName: isOrganizer ? user.name : "",
      });
      setMyEvents(fetched);
    } catch (err) {
      setFetchError(err.message || "Could not fetch hosted events.");
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (!isOrganizer && !isAdmin) return undefined;
    let active = true;
    const sync = async () => {
      setLoadingEvents(true);
      setFetchError("");
      try {
        const fetched = await fetchEvents({
          includePast: true,
          mine: isOrganizer,
          organizerName: isOrganizer ? user.name : "",
        });
        if (active) setMyEvents(fetched);
      } catch (err) {
        if (active) setFetchError(err.message || "Could not fetch hosted events.");
      } finally {
        if (active) setLoadingEvents(false);
      }
    };
    sync();
    return () => {
      active = false;
    };
  }, [isOrganizer, isAdmin, user?.id, user?.name]);

  if (!isAdmin && !isOrganizer) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-4 text-2xl font-bold text-zinc-900">
            Organizer or Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            {user
              ? "Your current account is a Customer account. Sign in as an Event Organizer or Admin to manage events and seats."
              : "Please sign in as an Event Organizer or Admin to create, update, or delete events and add seats."}
          </p>
          <button
            type="button"
            onClick={user ? onBackHome : onOpenLogin}
            className="mt-6 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            {user ? "Back to Events" : "Go to Login"}
          </button>
        </div>
      </div>
    );
  }

  const canManage = (event) => {
    if (isAdmin) return true;
    if (!isOrganizer) return false;
    const ownerId = event.organizerId || event.organizer?.id;
    if (ownerId) return ownerId === user.id;
    return Boolean(
      event.organizerName &&
        user.name &&
        event.organizerName.toLowerCase() === user.name.trim().toLowerCase()
    );
  };

  const sourceEvents = myEvents ?? events;
  const displayedEvents = isOrganizer
    ? sourceEvents.filter((event) => canManage(event))
    : sourceEvents;

  const openCreateForm = () => {
    setEditingId(null);
    setFormState(emptyForm());
    setFormError("");
    setFormOpen(true);
  };

  const openEditForm = (event) => {
    setEditingId(event.id);
    setFormState({
      eventCode: event.eventCode,
      name: event.name,
      category: event.category,
      venue: event.venue,
      dateTime: toDateTimeLocalValue(event.dateTime),
      ticketPrice: event.ticketPrice,
      seatsAvailable: event.seatsAvailable,
      description: event.description || "",
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formState.eventCode.trim() || !formState.name.trim() || !formState.venue.trim()) {
      setFormError("Event code, name, and venue are required.");
      return;
    }
    if (!formState.dateTime) {
      setFormError("Please select a valid date and time.");
      return;
    }
    const priceNum = Number(formState.ticketPrice);
    const seatsNum = Number(formState.seatsAvailable);
    if (formState.ticketPrice === "" || Number.isNaN(priceNum) || priceNum < 0) {
      setFormError("Ticket price must be 0 or greater.");
      return;
    }
    if (
      formState.seatsAvailable === "" ||
      !Number.isInteger(seatsNum) ||
      seatsNum < 0
    ) {
      setFormError("Seats available must be a whole number of 0 or greater.");
      return;
    }

    setFormError("");
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateEvent(editingId, formState);
      } else {
        await onCreateEvent(formState);
      }
      await loadManagedEvents();
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setFormError(err.message || "Failed to save event.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeatsSubmit = async (eventId) => {
    const raw = seatInputs[eventId];
    const amount = raw === undefined || String(raw).trim() === "" ? 10 : Number(raw);
    if (!Number.isInteger(amount) || amount < 1) {
      setFetchError("Enter a whole number of at least 1 seat to add.");
      return;
    }
    setFetchError("");
    await onAddSeats(eventId, amount);
    setSeatInputs((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
    await loadManagedEvents();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">
            {isAdmin ? "Admin Event Management" : "My Events"}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            {isAdmin
              ? "Full access: create, update, or delete any event and add seats."
              : `Hosted by ${user.name} (${displayedEvents.length} event${
                  displayedEvents.length === 1 ? "" : "s"
                }). Create, update, delete, or add seats anytime.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadManagedEvents}
            disabled={loadingEvents}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingEvents ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add New Event
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {fetchError}
        </div>
      )}

      {formOpen && (
        <div className="mt-6 rounded-2xl border border-zinc-300 bg-white p-6 shadow-md">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">
              {editingId ? "Update Event" : "Create New Event"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Close event form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">
              {formError}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Event Code (Unique)
              </label>
              <input
                type="text"
                value={formState.eventCode}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, eventCode: e.target.value }))
                }
                placeholder="CONF-2026-10"
                className={`${fieldCls} font-mono uppercase`}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Event Name
              </label>
              <input
                type="text"
                value={formState.name}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Tech Founders Meetup"
                className={fieldCls}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Category
              </label>
              <select
                value={formState.category}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, category: e.target.value }))
                }
                className={`${fieldCls} capitalize`}
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Venue
              </label>
              <input
                type="text"
                value={formState.venue}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, venue: e.target.value }))
                }
                placeholder="City Hall Auditorium"
                className={fieldCls}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={formState.dateTime}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, dateTime: e.target.value }))
                }
                className={fieldCls}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Ticket Price (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formState.ticketPrice}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      ticketPrice: e.target.value,
                    }))
                  }
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Seats Available
                </label>
                <input
                  type="number"
                  min={0}
                  value={formState.seatsAvailable}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      seatsAvailable: e.target.value,
                    }))
                  }
                  className={fieldCls}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Description
              </label>
              <textarea
                rows={3}
                value={formState.description}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Describe what attendees can expect..."
                className={fieldCls}
              />
            </div>

            <div className="flex justify-end gap-3 sm:col-span-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Save Changes"
                  : "Create Event"}
              </button>
            </div>
          </form>
        </div>
      )}

      {displayedEvents.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-zinc-900">
            {isOrganizer
              ? "You haven't created any events yet."
              : "No events found in the system."}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Click &ldquo;Add New Event&rdquo; to publish your first event and
            manage its seats.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add New Event
          </button>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Code &amp; Event</th>
                  <th className="px-5 py-3.5">Date &amp; Status</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Seats Available</th>
                  <th className="px-5 py-3.5">Add Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {displayedEvents.map((event) => {
                  const status = getEventStatus(event);
                  const manageable = canManage(event);
                  return (
                    <tr key={event.id} className="hover:bg-zinc-50">
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-bold text-rose-600">
                          {event.eventCode}
                        </p>
                        <p className="font-bold text-zinc-900">{event.name}</p>
                        <p className="text-xs capitalize text-zinc-500">
                          {event.category} • {event.venue}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs font-medium text-zinc-700">
                          {formatEventDate(event.dateTime)}
                        </p>
                        <span className="mt-1 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-semibold text-zinc-900">
                        {formatCurrency(event.ticketPrice)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-zinc-900">
                        {event.seatsAvailable}
                      </td>
                      <td className="px-5 py-4">
                        {manageable ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              placeholder="10"
                              value={seatInputs[event.id] ?? ""}
                              onChange={(e) =>
                                setSeatInputs((prev) => ({
                                  ...prev,
                                  [event.id]: e.target.value,
                                }))
                              }
                              aria-label={`Seats to add for ${event.name}`}
                              className="w-16 rounded-lg border border-zinc-300 px-2 py-1 text-xs font-semibold outline-none focus:border-zinc-900"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddSeatsSubmit(event.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-400">Owner only</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {manageable ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditForm(event)}
                              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            {confirmDeleteId === event.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteEvent(event.id);
                                  setConfirmDeleteId("");
                                  if (editingId === event.id) {
                                    setFormOpen(false);
                                    setEditingId(null);
                                  }
                                  setMyEvents((prev) =>
                                    prev ? prev.filter((e) => e.id !== event.id) : prev
                                  );
                                }}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(event.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-400">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
