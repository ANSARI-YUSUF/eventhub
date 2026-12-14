import React, { useState } from "react";
import { CalendarClock, MapPin, Minus, Plus, Ticket, X } from "lucide-react";
import {
  formatCurrency,
  formatEventDate,
  getCategoryHeaderClass,
} from "../utils/eventUtils";

export const BookingModal = ({ event, onClose, onConfirm }) => {
  const [ticketInput, setTicketInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!event) return null;

  const maxSeats = Math.max(1, event.seatsAvailable);
  const parsedTickets = Number(ticketInput);
  const tickets =
    ticketInput !== "" && Number.isInteger(parsedTickets)
      ? Math.max(1, Math.min(maxSeats, parsedTickets))
      : 1;
  const totalCost = tickets * Number(event.ticketPrice || 0);

  const clampAndSet = (next) => {
    const whole = Math.floor(Number(next) || 1);
    const clamped = Math.max(1, Math.min(maxSeats, whole));
    setTicketInput(String(clamped));
  };

  const handleInputChange = (raw) => {
    setError("");
    if (raw === "") {
      setTicketInput("");
      return;
    }
    const digitsOnly = raw.replace(/[^\d]/g, "");
    setTicketInput(digitsOnly);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const count = Number(ticketInput);
    if (ticketInput === "" || !Number.isInteger(count) || count < 1) {
      setError("Please enter at least 1 ticket.");
      return;
    }
    if (count > maxSeats) {
      setError(`Only ${maxSeats} seat(s) available.`);
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      await onConfirm(event.id, count);
    } catch (err) {
      setError(err.message || "Could not complete booking.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        <div
          className={`flex items-start justify-between ${getCategoryHeaderClass(
            event.category
          )} px-6 py-5 text-white`}
        >
          <div>
            <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold capitalize text-zinc-100">
              {event.category} • {event.eventCode}
            </span>
            <h2 id="booking-modal-title" className="mt-2 text-xl font-bold">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label="Close booking dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="space-y-2 rounded-xl border border-zinc-200 bg-[#f8f7f4] p-3.5 text-xs text-zinc-700">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-rose-600" />
              <span className="font-medium">{formatEventDate(event.dateTime)}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-zinc-500" />
              <span className="font-medium">{event.venue}</span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="ticket-quantity"
                className="text-sm font-semibold text-zinc-800"
              >
                Number of Tickets
              </label>
              <span className="text-xs font-medium text-zinc-500">
                {event.seatsAvailable} available
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => clampAndSet(tickets - 1)}
                disabled={tickets <= 1}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-900 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease tickets"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="ticket-quantity"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                value={ticketInput}
                onChange={(e) => handleInputChange(e.target.value)}
                onBlur={() => clampAndSet(ticketInput === "" ? 1 : ticketInput)}
                className="h-11 flex-1 rounded-xl border border-zinc-300 text-center text-base font-bold text-zinc-900 outline-none focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/10"
              />
              <button
                type="button"
                onClick={() => clampAndSet(tickets + 1)}
                disabled={tickets >= maxSeats}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-900 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase tickets"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#f8f7f4] px-4 py-3">
            <span className="text-sm font-semibold text-zinc-800">
              Total ({tickets} {tickets === 1 ? "ticket" : "tickets"})
            </span>
            <span className="text-lg font-extrabold text-zinc-900">
              {formatCurrency(totalCost)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? "Booking..." : "Confirm Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
