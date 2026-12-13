import React from "react";
import { CalendarClock, MapPin, Tag, Ticket, Users } from "lucide-react";
import {
  canBookEvent,
  formatCurrency,
  formatEventDate,
  getCategoryHeaderClass,
  getEventStatus,
  isEventSoldOut,
  isEventStarted,
} from "../utils/eventUtils";

const STATUS_BADGE_STYLES = {
  emerald: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20",
  rose: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
  slate: "bg-zinc-100 text-zinc-600 ring-1 ring-zinc-300",
};

export const EventCard = ({ event, onBookClick }) => {
  const status = getEventStatus(event);
  const bookable = canBookEvent(event);
  const started = isEventStarted(event);
  const soldOut = isEventSoldOut(event);
  const totalSeats = event.totalSeats || event.seatsAvailable || 0;
  const occupancyPct =
    totalSeats > 0
      ? Math.round(((totalSeats - event.seatsAvailable) / totalSeats) * 100)
      : 100;

  let buttonLabel = "Book Tickets";
  if (started) buttonLabel = "Event Started";
  else if (soldOut) buttonLabel = "Sold Out";

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg hover:shadow-zinc-200/70">
      <div
        className={`relative ${getCategoryHeaderClass(
          event.category
        )} px-5 pb-5 pt-6 text-white`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold capitalize text-zinc-100">
            {event.category}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-zinc-900 shadow-sm">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>
        <h3 className="line-clamp-2 text-xl font-bold leading-snug text-white">
          {event.name}
        </h3>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                STATUS_BADGE_STYLES[status.tone]
              }`}
            >
              {status.label}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600">
              <Users className="h-3.5 w-3.5 text-zinc-400" />
              {event.seatsAvailable} seats left
            </span>
          </div>

          {event.description && (
            <p className="mb-4 line-clamp-3 text-sm leading-relaxed text-zinc-600">
              {event.description}
            </p>
          )}

          <div className="space-y-2 text-xs text-zinc-700">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 shrink-0 text-rose-600" />
              <span className="font-mono font-semibold text-zinc-900">
                {event.eventCode}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 shrink-0 text-zinc-500" />
              <span className="font-medium">{formatEventDate(event.dateTime)}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-zinc-500" />
              <span className="truncate font-medium">{event.venue}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-dashed border-zinc-200 pt-4">
          <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className={`h-full rounded-full transition-all ${
                soldOut || started
                  ? "bg-zinc-300"
                  : occupancyPct >= 80
                  ? "bg-amber-500"
                  : "bg-rose-600"
              }`}
              style={{ width: `${Math.min(100, Math.max(4, occupancyPct))}%` }}
            />
          </div>

          <button
            type="button"
            disabled={!bookable}
            onClick={() => onBookClick(event)}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              bookable
                ? "bg-zinc-900 text-white shadow-sm hover:bg-rose-600 active:scale-[0.99]"
                : "cursor-not-allowed bg-zinc-100 text-zinc-400"
            }`}
          >
            <Ticket className="h-4 w-4" />
            {buttonLabel}
          </button>
        </div>
      </div>
    </article>
  );
};
