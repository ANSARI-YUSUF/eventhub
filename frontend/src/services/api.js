const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const SESSION_KEY = "eventhub_session_v1";

const readSession = () => {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeSession = (session) => {
  if (!session) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

const requestJson = async (path, options = {}) => {
  const session = readSession();
  const headers = {
    "Content-Type": "application/json",
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Please check your connection and try again."
    );
  }

  const payload = await response.json().catch(() => ({}));
  if (response.status === 401 && !path.startsWith("/auth/")) {
    writeSession(null);
  }
  if (!response.ok) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return payload;
};

export const getStoredSession = () => readSession()?.user || null;

export const fetchCurrentUser = async () => {
  const session = readSession();
  if (!session?.token) return null;
  const data = await requestJson("/auth/me");
  writeSession({ user: data.user, token: session.token });
  return data.user;
};

export const logoutUser = async () => {
  writeSession(null);
};

export const loginUser = async ({ identifier, email, password }) => {
  const loginId = String(identifier || email || "").trim().toLowerCase();
  const data = await requestJson("/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: loginId, password }),
  });
  writeSession({ user: data.user, token: data.token });
  return data.user;
};

export const registerUser = async ({
  name,
  email,
  password,
  role = "customer",
}) => {
  const data = await requestJson("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
    }),
  });
  writeSession({ user: data.user, token: data.token });
  return data.user;
};

export const fetchEvents = async ({
  includePast = true,
  mine = false,
  organizerName = "",
} = {}) => {
  const params = new URLSearchParams();
  if (includePast) params.set("includePast", "true");
  if (mine) params.set("mine", "true");
  if (organizerName) params.set("organizerName", organizerName);
  const qs = params.toString();
  const data = await requestJson(`/events${qs ? `?${qs}` : ""}`);
  return data.events || [];
};

export const searchEvents = async (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  const data = await requestJson(`/events/search${qs ? `?${qs}` : ""}`);
  return data.events || [];
};

export const fetchUserBookings = async () => {
  const data = await requestJson("/bookings/me");
  return data.bookings || [];
};

export const fetchEventBookings = async (eventId) => {
  const data = await requestJson(
    `/events/${encodeURIComponent(eventId)}/bookings`
  );
  return data;
};

export const bookEventTickets = async ({ eventId, tickets }) => {
  const data = await requestJson(`/events/${encodeURIComponent(eventId)}/book`, {
    method: "POST",
    body: JSON.stringify({ tickets: Number(tickets) }),
  });
  return data;
};

export const cancelUserBooking = async ({ bookingId }) => {
  const data = await requestJson(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    { method: "POST" }
  );
  return data;
};

export const createEventAdmin = async (eventInput) => {
  const data = await requestJson("/events", {
    method: "POST",
    body: JSON.stringify({
      eventCode: eventInput.eventCode.trim().toUpperCase(),
      name: eventInput.name.trim(),
      venue: eventInput.venue.trim(),
      category: eventInput.category,
      dateTime: new Date(eventInput.dateTime).toISOString(),
      ticketPrice:
        eventInput.ticketPrice === "" ? 0 : Number(eventInput.ticketPrice),
      seatsAvailable: Number(eventInput.seatsAvailable),
      totalSeats: Number(eventInput.seatsAvailable),
      description: eventInput.description?.trim() || "",
      accent: eventInput.accent || "bg-black",
    }),
  });
  return data.event;
};

export const updateEventAdmin = async (eventId, updates) => {
  const data = await requestJson(`/events/${encodeURIComponent(eventId)}`, {
    method: "PUT",
    body: JSON.stringify({
      eventCode: updates.eventCode.trim().toUpperCase(),
      name: updates.name.trim(),
      venue: updates.venue.trim(),
      category: updates.category,
      dateTime: new Date(updates.dateTime).toISOString(),
      ticketPrice: updates.ticketPrice === "" ? 0 : Number(updates.ticketPrice),
      seatsAvailable: Number(updates.seatsAvailable),
      description: updates.description?.trim() || "",
      accent: updates.accent || "bg-black",
    }),
  });
  return data.event;
};

export const deleteEventAdmin = async (eventId) => {
  await requestJson(`/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
  });
};

export const addEventSeatsAdmin = async (eventId, seatsToAdd) => {
  const data = await requestJson(
    `/events/${encodeURIComponent(eventId)}/add-seats`,
    {
      method: "POST",
      body: JSON.stringify({ seats: Number(seatsToAdd) }),
    }
  );
  return data.event;
};
