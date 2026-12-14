import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Lock,
  MapPin,
  Music,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { EVENT_CATEGORIES } from "../data/seedEvents";
import { canBookEvent, isEventSoldOut, isEventStarted } from "../utils/eventUtils";
import { EventCard } from "./EventCard";

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: "Instant Seat Reservation",
    description:
      "Pick your quantity and lock in tickets immediately with accurate live seat counts.",
  },
  {
    icon: ShieldCheck,
    title: "Built for Organizers Too",
    description:
      "Publish events, adjust ticket capacity anytime, and inspect your attendee roster.",
  },
  {
    icon: CheckCircle2,
    title: "Hassle-Free Cancellations",
    description:
      "Plans changed? Cancel eligible bookings before the event starts and seats return automatically.",
  },
];

const CATEGORY_PREVIEW = [
  { name: "Conferences", icon: Users, subtitle: "Tech summits & workshops" },
  { name: "Concerts", icon: Music, subtitle: "Live music & festivals" },
  { name: "Sports", icon: Trophy, subtitle: "Matches & night runs" },
  { name: "Theatre", icon: CalendarCheck, subtitle: "Stage plays & premieres" },
];

export const EventsDashboard = ({
  events,
  user,
  activeBookingCount,
  onBookClick,
  onOpenAuth,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("soonest");

  const stats = useMemo(() => {
    const upcomingOpen = events.filter((e) => !isEventStarted(e));
    const totalAvailableSeats = upcomingOpen.reduce(
      (sum, e) => sum + Math.max(0, e.seatsAvailable),
      0
    );
    return {
      upcomingCount: upcomingOpen.length,
      availableSeats: totalAvailableSeats,
      myBookings: activeBookingCount,
    };
  }, [events, activeBookingCount]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxPriceNum =
      maxPrice !== "" && !Number.isNaN(Number(maxPrice))
        ? Number(maxPrice)
        : null;

    const filtered = events.filter((evt) => {
      if (
        selectedCategory !== "All" &&
        String(evt.category || "").toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }

      if (availabilityFilter === "open" && !canBookEvent(evt)) return false;
      if (availabilityFilter === "sold_out" && !isEventSoldOut(evt)) return false;
      if (availabilityFilter === "started" && !isEventStarted(evt)) return false;
      if (maxPriceNum !== null && evt.ticketPrice > maxPriceNum) return false;

      if (!q) return true;
      return (
        evt.name.toLowerCase().includes(q) ||
        (evt.description || "").toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        evt.eventCode.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "price_asc") return a.ticketPrice - b.ticketPrice;
      if (sortBy === "seats_desc") return b.seatsAvailable - a.seatsAvailable;
      return new Date(a.dateTime) - new Date(b.dateTime);
    });
  }, [events, searchQuery, selectedCategory, availabilityFilter, maxPrice, sortBy]);

  const categories = ["All", ...EVENT_CATEGORIES];

  return (
    <div className="space-y-12 pb-16">
      <section className="hero-surface border-b border-zinc-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold tracking-wide text-zinc-200">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Live Box Office &amp; Event Passes
              </div>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl sm:leading-[1.08]">
                Book tickets for the events worth showing up for.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
                Browse conferences, concerts, sports fixtures, and theatre
                nights—all in one place with straightforward pricing and instant
                seat confirmation.
              </p>

              {!user && (
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register")}
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="rounded-xl border border-zinc-700 bg-zinc-900/80 px-6 py-3 text-sm font-bold text-white transition hover:border-zinc-500 hover:bg-zinc-800"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              {user ? (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:grid-cols-1">
                  <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Upcoming Events
                      </p>
                      <p className="mt-1 text-3xl font-extrabold text-white">
                        {stats.upcomingCount}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                      <Calendar className="h-6 w-6" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Seats Available
                      </p>
                      <p className="mt-1 text-3xl font-extrabold text-white">
                        {stats.availableSeats}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                      <Users className="h-6 w-6" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Your Active Bookings
                      </p>
                      <p className="mt-1 text-3xl font-extrabold text-white">
                        {stats.myBookings}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                      <Ticket className="h-6 w-6" />
                    </span>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-2xl">
                  <div className="border-b border-dashed border-zinc-700 px-6 py-5">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
                      <span className="uppercase tracking-wider text-rose-400">
                        Featured Pass
                      </span>
                      <span className="font-mono text-zinc-300">CONF-2026-01</span>
                    </div>
                    <h2 className="mt-2 text-xl font-bold text-white">
                      West Coast Cloud &amp; Systems Summit
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-300">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-rose-400" />
                        Moscone West, San Francisco
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Ticket className="h-3.5 w-3.5 text-amber-400" />
                        From $79
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between bg-zinc-950/60 px-6 py-4 text-xs text-zinc-400">
                    <span>Sign in to view all live events &amp; seat availability</span>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="font-bold text-rose-400 hover:text-rose-300"
                    >
                      Open Box Office →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {!user ? (
          <div className="space-y-10">
            <div className="grid gap-5 sm:grid-cols-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-400"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-rose-500">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-zinc-900">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm sm:p-10">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700">
                    <Lock className="h-3.5 w-3.5" />
                    Member Access
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold text-zinc-900 sm:text-3xl">
                    Sign in to browse &amp; book live events
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    Create a Customer account to reserve tickets in seconds, or
                    register as an Event Organizer to publish events and track
                    attendees.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="rounded-xl bg-zinc-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-zinc-800"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register")}
                    className="rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
                  >
                    Register
                  </button>
                </div>
              </div>

              <div className="mt-8 grid gap-4 border-t border-zinc-100 pt-8 sm:grid-cols-2 lg:grid-cols-4">
                {CATEGORY_PREVIEW.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <div
                      key={cat.name}
                      className="flex items-center gap-3.5 rounded-xl border border-zinc-200 bg-[#f8f7f4] p-4"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-rose-400">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-zinc-900">
                          {cat.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {cat.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, venue, code, or keyword..."
                    aria-label="Search events"
                    className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-4 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white focus:ring-4 focus:ring-zinc-900/10"
                  />
                </div>

                <div className="md:col-span-3">
                  <div className="relative">
                    <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <select
                      value={availabilityFilter}
                      onChange={(e) => setAvailabilityFilter(e.target.value)}
                      aria-label="Filter by availability"
                      className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-3 text-sm font-medium text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white focus:ring-4 focus:ring-zinc-900/10"
                    >
                      <option value="all">All Statuses</option>
                      <option value="open">Open for Booking</option>
                      <option value="sold_out">Sold Out</option>
                      <option value="started">Already Started</option>
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <input
                    type="number"
                    min={0}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max price $"
                    aria-label="Maximum ticket price"
                    className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white focus:ring-4 focus:ring-zinc-900/10"
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort events"
                    className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white focus:ring-4 focus:ring-zinc-900/10"
                  >
                    <option value="soonest">Soonest First</option>
                    <option value="price_asc">Price: Low-High</option>
                    <option value="seats_desc">Most Seats</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                        active
                          ? "bg-zinc-900 text-white shadow-sm"
                          : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">
                Upcoming &amp; Featured Events
              </h2>
              <span className="text-sm font-medium text-zinc-500">
                Showing {filteredEvents.length} of {events.length}
              </span>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
                <p className="text-base font-semibold text-zinc-900">
                  No events match your current search or filters.
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  Try clearing your search query or selecting &ldquo;All&rdquo;
                  categories.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                    setAvailabilityFilter("all");
                    setMaxPrice("");
                  }}
                  className="mt-4 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onBookClick={onBookClick}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
