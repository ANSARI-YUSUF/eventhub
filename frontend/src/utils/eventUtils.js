export const isEventStarted = (event) => {
  const dateVal = event?.dateTime;
  if (!dateVal) return false;
  return new Date(dateVal).getTime() <= Date.now();
};

export const isEventSoldOut = (event) => {
  if (!event) return true;
  return Number(event.seatsAvailable) <= 0;
};

export const canBookEvent = (event) =>
  Boolean(event) && !isEventStarted(event) && !isEventSoldOut(event);

export const canCancelBooking = (booking, event) =>
  booking?.status === "confirmed" && Boolean(event) && !isEventStarted(event);

export const getEventStatus = (event) => {
  if (isEventStarted(event)) {
    return { label: "Started", tone: "slate" };
  }
  if (isEventSoldOut(event)) {
    return { label: "Sold Out", tone: "rose" };
  }
  const total = event.totalSeats || event.seatsAvailable || 1;
  if (event.seatsAvailable <= Math.max(5, Math.floor(total * 0.15))) {
    return { label: "Selling Fast", tone: "amber" };
  }
  return { label: "Available", tone: "emerald" };
};

export const getCategoryHeaderClass = (category) => {
  const key = String(category || "").toLowerCase();
  if (key === "concert") return "card-header-concert";
  if (key === "sports") return "card-header-sports";
  if (key === "theatre") return "card-header-theatre";
  return "card-header-conference";
};

export const formatEventDate = (isoString) => {
  if (!isoString) return "TBA";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "TBA";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

export const toDateTimeLocalValue = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  if (num === 0) return "Free";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(num);
};
