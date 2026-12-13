const mongoose = require("mongoose");

const serializeBooking = (doc, ret) => {
  ret.id = ret._id.toString();
  const userObjId = ret.userId?._id || ret.userId?.id;
  if (ret.userId && typeof ret.userId === "object" && userObjId) {
    ret.user = {
      id: userObjId.toString(),
      name: ret.userId.name,
      email: ret.userId.email,
      role: ret.userId.role,
    };
    ret.userId = userObjId.toString();
  } else if (ret.userId) {
    ret.userId = ret.userId.toString();
  }

  const eventObjId = ret.eventId?._id || ret.eventId?.id;
  if (ret.eventId && typeof ret.eventId === "object" && eventObjId) {
    ret.event = {
      id: eventObjId.toString(),
      eventCode: ret.eventId.eventCode,
      name: ret.eventId.name,
      venue: ret.eventId.venue,
      category: ret.eventId.category,
      dateTime:
        ret.eventId.dateTime instanceof Date
          ? ret.eventId.dateTime.toISOString()
          : ret.eventId.dateTime,
      ticketPrice: ret.eventId.ticketPrice,
      seatsAvailable: ret.eventId.seatsAvailable,
      totalSeats: ret.eventId.totalSeats,
    };
    ret.eventId = eventObjId.toString();
  } else if (ret.eventId) {
    ret.eventId = ret.eventId.toString();
  }

  if (ret.bookedAt instanceof Date) {
    ret.bookedAt = ret.bookedAt.toISOString();
  }
  if (ret.cancelledAt instanceof Date) {
    ret.cancelledAt = ret.cancelledAt.toISOString();
  }

  delete ret._id;
  delete ret.__v;
  return ret;
};

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "tickets must be a whole number.",
      },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: serializeBooking },
    toObject: { transform: serializeBooking },
  }
);

const Booking =
  mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

module.exports = { Booking };
