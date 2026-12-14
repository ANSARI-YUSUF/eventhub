const { Event } = require("../models/Event");
const { Booking } = require("../models/Booking");
const { sendJson, readJsonBody, validateObjectId } = require("../utils/http");

async function handleBookingRoute(req, res, pathname, currentUser) {
  const bookMatch = pathname.match(/^\/api\/events\/([^/]+)\/book$/);
  if (bookMatch && req.method === "POST") {
    const eventId = decodeURIComponent(bookMatch[1]);
    if (!validateObjectId(eventId, "Event", res)) return true;

    const { tickets } = await readJsonBody(req);
    if (
      typeof tickets !== "number" ||
      !Number.isInteger(tickets) ||
      tickets < 1 ||
      tickets > 10_000
    ) {
      sendJson(res, 400, {
        message: "tickets must be a whole number of at least 1.",
      });
      return true;
    }

    const now = new Date();
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        dateTime: { $gt: now },
        seatsAvailable: { $gte: tickets },
      },
      { $inc: { seatsAvailable: -tickets } },
      { returnDocument: "after" }
    ).populate("organizerId", "name role");

    if (!updatedEvent) {
      const existing = await Event.findById(eventId);
      if (!existing) {
        sendJson(res, 404, { message: "Event not found." });
        return true;
      }
      if (existing.dateTime.getTime() <= now.getTime()) {
        sendJson(res, 400, {
          message:
            "Cannot book an event whose date and time have already passed.",
        });
        return true;
      }
      sendJson(res, 400, {
        message:
          existing.seatsAvailable === 0
            ? "This event is sold out."
            : `Only ${existing.seatsAvailable} seat(s) available.`,
      });
      return true;
    }

    let booking;
    try {
      booking = await Booking.create({
        userId: currentUser._id,
        eventId: updatedEvent._id,
        tickets,
        totalPrice: Number(updatedEvent.ticketPrice) * tickets,
        bookedAt: new Date(),
        status: "confirmed",
      });
    } catch (err) {
      // Restore deducted seats if saving the booking record fails
      await Event.findByIdAndUpdate(updatedEvent._id, {
        $inc: { seatsAvailable: tickets },
      });
      throw err;
    }

    sendJson(res, 201, {
      booking: {
        ...booking.toJSON(),
        user: currentUser.toJSON(),
        event: updatedEvent.toJSON(),
      },
      event: updatedEvent.toJSON(),
    });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/bookings/me") {
    const bookings = await Booking.find({ userId: currentUser._id })
      .populate("eventId")
      .populate("userId")
      .sort({ bookedAt: -1 });
    sendJson(res, 200, { bookings: bookings.map((b) => b.toJSON()) });
    return true;
  }

  const cancelMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
  if (cancelMatch && req.method === "POST") {
    const bookingId = decodeURIComponent(cancelMatch[1]);
    if (!validateObjectId(bookingId, "Booking", res)) return true;

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      sendJson(res, 404, { message: "Booking not found." });
      return true;
    }
    if (booking.userId.toString() !== currentUser._id.toString()) {
      sendJson(res, 403, { message: "You can only cancel your own bookings." });
      return true;
    }
    if (booking.status === "cancelled") {
      sendJson(res, 400, { message: "Booking is already cancelled." });
      return true;
    }

    const event = await Event.findById(booking.eventId);
    if (!event) {
      sendJson(res, 404, { message: "Associated event no longer exists." });
      return true;
    }
    if (event.dateTime.getTime() <= Date.now()) {
      sendJson(res, 400, {
        message: "Cannot cancel a booking after the event has started.",
      });
      return true;
    }

    const cancelledBooking = await Booking.findOneAndUpdate(
      { _id: bookingId, userId: currentUser._id, status: "confirmed" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!cancelledBooking) {
      sendJson(res, 400, { message: "Booking is already cancelled." });
      return true;
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      booking.eventId,
      { $inc: { seatsAvailable: booking.tickets } },
      { returnDocument: "after" }
    ).populate("organizerId", "name role");

    sendJson(res, 200, {
      booking: {
        ...cancelledBooking.toJSON(),
        user: currentUser.toJSON(),
        event: updatedEvent ? updatedEvent.toJSON() : null,
      },
      event: updatedEvent ? updatedEvent.toJSON() : null,
    });
    return true;
  }

  return false;
}

module.exports = { handleBookingRoute };
