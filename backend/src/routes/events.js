const { Event } = require("../models/Event");
const { Booking } = require("../models/Booking");
const {
  sendJson,
  readJsonBody,
  validateObjectId,
  escapeRegex,
} = require("../utils/http");

const ALLOWED_CATEGORIES = ["conference", "concert", "sports", "theatre"];
const SAFE_ACCENT_PATTERN = /^[a-z0-9\s-]{1,64}$/i;
const MAX_SEATS_LIMIT = 1_000_000;

function normalizeCode(code) {
  return typeof code === "string" ? code.trim().toUpperCase() : "";
}

function canManageEvent(user, event) {
  if (user.role === "admin") return true;
  if (user.role !== "organizer") return false;

  const orgId = event.organizerId?._id
    ? event.organizerId._id.toString()
    : event.organizerId?.toString();
  if (orgId) {
    return orgId === user._id.toString();
  }

  const orgName = String(
    event.organizerName || event.organizer?.name || ""
  ).trim();
  return Boolean(
    orgName && user.name && orgName.toLowerCase() === user.name.trim().toLowerCase()
  );
}

function buildOrganizerFilter(user, organizerNameParam = "", { mineOnly = false } = {}) {
  const targetName = String(organizerNameParam || user?.name || "").trim();
  if (!mineOnly && organizerNameParam) {
    return { organizerName: new RegExp(`^${escapeRegex(organizerNameParam.trim())}$`, "i") };
  }
  const conditions = [];
  if (user?._id) {
    conditions.push({ organizerId: user._id });
  }
  if (targetName) {
    conditions.push({
      organizerId: null,
      organizerName: new RegExp(`^${escapeRegex(targetName)}$`, "i"),
    });
  }
  if (conditions.length === 0) return {};
  return conditions.length === 1 ? conditions[0] : { $or: conditions };
}

function validateEventPayload(body, { isUpdate = false, existingEvent = null } = {}) {
  const eventCode = normalizeCode(body.eventCode);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const venue = typeof body.venue === "string" ? body.venue.trim() : "";
  const category =
    typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
  const ticketPrice = Number(body.ticketPrice);
  const seatsAvailable = Number(body.seatsAvailable);

  if (!eventCode || eventCode.length > 32) {
    return { error: "eventCode is required (max 32 characters)." };
  }
  if (!name || name.length > 160) {
    return { error: "name is required (max 160 characters)." };
  }
  if (!venue || venue.length > 200) {
    return { error: "venue is required (max 200 characters)." };
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return {
      error: `category must be one of: ${ALLOWED_CATEGORIES.join(", ")}.`,
    };
  }

  const parsedDate = new Date(body.dateTime);
  if (!body.dateTime || Number.isNaN(parsedDate.getTime())) {
    return { error: "A valid ISO dateTime is required." };
  }
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0 || ticketPrice > 1_000_000) {
    return { error: "ticketPrice must be a valid non-negative number." };
  }
  if (
    !Number.isInteger(seatsAvailable) ||
    seatsAvailable < 0 ||
    seatsAvailable > MAX_SEATS_LIMIT
  ) {
    return { error: "seatsAvailable must be a whole number of 0 or greater." };
  }

  const totalSeatsInput =
    body.totalSeats !== undefined ? Number(body.totalSeats) : undefined;
  let totalSeats = seatsAvailable;
  if (totalSeatsInput !== undefined) {
    if (
      !Number.isInteger(totalSeatsInput) ||
      totalSeatsInput < seatsAvailable ||
      totalSeatsInput > MAX_SEATS_LIMIT
    ) {
      return { error: "totalSeats must be a whole number >= seatsAvailable." };
    }
    totalSeats = totalSeatsInput;
  } else if (isUpdate && existingEvent) {
    totalSeats = Math.max(existingEvent.totalSeats || 0, seatsAvailable);
  }

  const rawDescription = body.description ?? existingEvent?.description ?? "";
  const description =
    typeof rawDescription === "string" ? rawDescription.trim().slice(0, 2000) : "";

  const rawAccent = body.accent || existingEvent?.accent || "bg-black";
  const accent =
    typeof rawAccent === "string" && SAFE_ACCENT_PATTERN.test(rawAccent.trim())
      ? rawAccent.trim()
      : "bg-black";

  return {
    value: {
      eventCode,
      name,
      venue,
      category,
      dateTime: parsedDate,
      ticketPrice,
      seatsAvailable,
      totalSeats,
      description,
      accent,
    },
  };
}

async function handleEventRoute(
  req,
  res,
  url,
  pathname,
  currentUser,
  requireRole
) {
  if (req.method === "GET" && pathname === "/api/events/search") {
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const name = (url.searchParams.get("name") || "").trim().slice(0, 100);
    const venue = (url.searchParams.get("venue") || "").trim().slice(0, 100);
    const category = (url.searchParams.get("category") || "").trim().toLowerCase();
    const startDateParam =
      url.searchParams.get("startDate") || url.searchParams.get("from");
    const endDateParam =
      url.searchParams.get("endDate") || url.searchParams.get("to");
    const minPriceParam = url.searchParams.get("minPrice");
    const maxPriceParam = url.searchParams.get("maxPrice");
    const includePast = url.searchParams.get("includePast") === "true";
    const mineOnly = url.searchParams.get("mine") === "true";
    const organizerNameParam = (
      url.searchParams.get("organizerName") || ""
    )
      .trim()
      .slice(0, 100);

    const startDate = startDateParam ? new Date(startDateParam) : null;
    const endDate = endDateParam ? new Date(endDateParam) : null;
    const minPrice =
      minPriceParam !== null && minPriceParam !== "" ? Number(minPriceParam) : null;
    const maxPrice =
      maxPriceParam !== null && maxPriceParam !== "" ? Number(maxPriceParam) : null;

    if (startDate && Number.isNaN(startDate.getTime())) {
      sendJson(res, 400, { message: "Invalid startDate query parameter." });
      return true;
    }
    if (endDate && Number.isNaN(endDate.getTime())) {
      sendJson(res, 400, { message: "Invalid endDate query parameter." });
      return true;
    }
    if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) {
      sendJson(res, 400, { message: "Invalid minPrice query parameter." });
      return true;
    }
    if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
      sendJson(res, 400, { message: "Invalid maxPrice query parameter." });
      return true;
    }

    const queryFilter = {};
    const dateQuery = {};
    if (!includePast) dateQuery.$gt = new Date();
    if (startDate && (!dateQuery.$gt || startDate > dateQuery.$gt)) {
      dateQuery.$gte = startDate;
      delete dateQuery.$gt;
    }
    if (endDate) dateQuery.$lte = endDate;
    if (Object.keys(dateQuery).length > 0) {
      queryFilter.dateTime = dateQuery;
    }

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      queryFilter.$or = [
        { name: regex },
        { venue: regex },
        { category: regex },
        { eventCode: regex },
        { description: regex },
      ];
    }
    if (name) queryFilter.name = new RegExp(escapeRegex(name), "i");
    if (venue) queryFilter.venue = new RegExp(escapeRegex(venue), "i");
    if (category && category !== "all") queryFilter.category = category;

    if (minPrice !== null || maxPrice !== null) {
      queryFilter.ticketPrice = {};
      if (minPrice !== null) queryFilter.ticketPrice.$gte = minPrice;
      if (maxPrice !== null) queryFilter.ticketPrice.$lte = maxPrice;
    }

    if (mineOnly || organizerNameParam) {
      const orgFilter = buildOrganizerFilter(currentUser, organizerNameParam, {
        mineOnly,
      });
      if (orgFilter.$or && queryFilter.$or) {
        queryFilter.$and = [{ $or: queryFilter.$or }, orgFilter];
        delete queryFilter.$or;
      } else {
        Object.assign(queryFilter, orgFilter);
      }
    }

    const events = await Event.find(queryFilter)
      .populate("organizerId", "name role")
      .sort({ dateTime: 1 });
    sendJson(res, 200, { events: events.map((e) => e.toJSON()) });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/events") {
    const includePast = url.searchParams.get("includePast") === "true";
    const mineOnly = url.searchParams.get("mine") === "true";
    const organizerNameParam = (
      url.searchParams.get("organizerName") || ""
    ).trim();

    const filter = {
      ...(includePast ? {} : { dateTime: { $gt: new Date() } }),
      ...(mineOnly || organizerNameParam
        ? buildOrganizerFilter(currentUser, organizerNameParam, { mineOnly })
        : {}),
    };
    const events = await Event.find(filter)
      .populate("organizerId", "name role")
      .sort({ dateTime: 1 });
    sendJson(res, 200, { events: events.map((e) => e.toJSON()) });
    return true;
  }

  if (req.method === "POST" && pathname === "/api/events") {
    if (!requireRole(currentUser, res, ["organizer", "admin"])) return true;
    const body = await readJsonBody(req);
    const validated = validateEventPayload(body);
    if (validated.error) {
      sendJson(res, 400, { message: validated.error });
      return true;
    }

    const duplicate = await Event.findOne({ eventCode: validated.value.eventCode });
    if (duplicate) {
      sendJson(res, 409, {
        message: `Event code '${validated.value.eventCode}' already exists.`,
      });
      return true;
    }

    const created = await Event.create({
      ...validated.value,
      organizerId: currentUser._id,
      organizerName: currentUser.name,
    });
    await created.populate("organizerId", "name role");
    sendJson(res, 201, { event: created.toJSON() });
    return true;
  }

  const eventIdMatch = pathname.match(/^\/api\/events\/([^/]+)$/);
  if (eventIdMatch && req.method === "PUT") {
    if (!requireRole(currentUser, res, ["organizer", "admin"])) return true;
    const eventId = decodeURIComponent(eventIdMatch[1]);
    if (!validateObjectId(eventId, "Event", res)) return true;

    const existing = await Event.findById(eventId);
    if (!existing) {
      sendJson(res, 404, { message: "Event not found." });
      return true;
    }
    if (!canManageEvent(currentUser, existing)) {
      sendJson(res, 403, {
        message: "You do not have permission to update this event.",
      });
      return true;
    }

    const body = await readJsonBody(req);
    const existingJson = existing.toJSON();
    const mergedPayload = { ...existingJson, ...body };
    if (body.totalSeats === undefined) {
      delete mergedPayload.totalSeats;
    }
    const validated = validateEventPayload(mergedPayload, {
      isUpdate: true,
      existingEvent: existingJson,
    });
    if (validated.error) {
      sendJson(res, 400, { message: validated.error });
      return true;
    }

    const duplicate = await Event.findOne({
      _id: { $ne: eventId },
      eventCode: validated.value.eventCode,
    });
    if (duplicate) {
      sendJson(res, 409, {
        message: `Event code '${validated.value.eventCode}' already exists.`,
      });
      return true;
    }

    const updated = await Event.findByIdAndUpdate(
      eventId,
      { $set: validated.value },
      { returnDocument: "after", runValidators: true }
    ).populate("organizerId", "name role");

    sendJson(res, 200, { event: updated.toJSON() });
    return true;
  }

  if (eventIdMatch && req.method === "DELETE") {
    if (!requireRole(currentUser, res, ["organizer", "admin"])) return true;
    const eventId = decodeURIComponent(eventIdMatch[1]);
    if (!validateObjectId(eventId, "Event", res)) return true;

    const existing = await Event.findById(eventId);
    if (!existing) {
      sendJson(res, 404, { message: "Event not found." });
      return true;
    }
    if (!canManageEvent(currentUser, existing)) {
      sendJson(res, 403, {
        message: "You do not have permission to delete this event.",
      });
      return true;
    }

    await Event.findByIdAndDelete(eventId);
    await Booking.updateMany(
      { eventId, status: "confirmed" },
      { $set: { status: "cancelled", cancelledAt: new Date() } }
    );
    sendJson(res, 200, { message: "Event deleted.", id: eventId });
    return true;
  }

  const addSeatsMatch = pathname.match(/^\/api\/events\/([^/]+)\/add-seats$/);
  if (addSeatsMatch && req.method === "POST") {
    if (!requireRole(currentUser, res, ["organizer", "admin"])) return true;
    const eventId = decodeURIComponent(addSeatsMatch[1]);
    if (!validateObjectId(eventId, "Event", res)) return true;

    const existing = await Event.findById(eventId);
    if (!existing) {
      sendJson(res, 404, { message: "Event not found." });
      return true;
    }
    if (!canManageEvent(currentUser, existing)) {
      sendJson(res, 403, {
        message: "You do not have permission to add seats to this event.",
      });
      return true;
    }

    const { seats } = await readJsonBody(req);
    if (
      typeof seats !== "number" ||
      !Number.isInteger(seats) ||
      seats < 1 ||
      seats > 100_000
    ) {
      sendJson(res, 400, {
        message: "seats must be a whole number between 1 and 100000.",
      });
      return true;
    }

    const updated = await Event.findByIdAndUpdate(
      eventId,
      { $inc: { seatsAvailable: seats, totalSeats: seats } },
      { returnDocument: "after" }
    ).populate("organizerId", "name role");

    sendJson(res, 200, { event: updated.toJSON() });
    return true;
  }

  const eventBookingsMatch = pathname.match(/^\/api\/events\/([^/]+)\/bookings$/);
  if (eventBookingsMatch && req.method === "GET") {
    if (!requireRole(currentUser, res, ["organizer", "admin"])) return true;
    const eventId = decodeURIComponent(eventBookingsMatch[1]);
    if (!validateObjectId(eventId, "Event", res)) return true;

    const existing = await Event.findById(eventId).populate(
      "organizerId",
      "name role"
    );
    if (!existing) {
      sendJson(res, 404, { message: "Event not found." });
      return true;
    }
    if (!canManageEvent(currentUser, existing)) {
      sendJson(res, 403, {
        message: "You do not have permission to view bookings for this event.",
      });
      return true;
    }

    const bookings = await Booking.find({ eventId })
      .populate("userId", "name email role")
      .populate("eventId")
      .sort({ bookedAt: -1 });

    sendJson(res, 200, {
      event: existing.toJSON(),
      bookings: bookings.map((b) => b.toJSON()),
    });
    return true;
  }

  return false;
}

module.exports = { handleEventRoute };
