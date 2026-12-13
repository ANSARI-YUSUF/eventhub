const mongoose = require("mongoose");

const serializeEvent = (doc, ret) => {
  ret.id = ret._id.toString();
  const orgObjId = ret.organizerId?._id || ret.organizerId?.id;
  if (ret.organizerId && typeof ret.organizerId === "object" && orgObjId) {
    ret.organizer = {
      id: orgObjId.toString(),
      name: ret.organizerId.name,
      email: ret.organizerId.email,
      role: ret.organizerId.role,
    };
    ret.organizerId = orgObjId.toString();
  } else if (ret.organizerId) {
    ret.organizerId = ret.organizerId.toString();
  }
  if (ret.dateTime instanceof Date) {
    ret.dateTime = ret.dateTime.toISOString();
  }
  if (!ret.organizerName && ret.organizer?.name) {
    ret.organizerName = ret.organizer.name;
  }
  delete ret._id;
  delete ret.__v;
  return ret;
};

const integerValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number.",
};

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    dateTime: {
      type: Date,
      required: true,
      index: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: integerValidator,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: integerValidator,
    },
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    organizerName: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    accent: {
      type: String,
      trim: true,
      default: "from-indigo-600 to-violet-600",
    },
  },
  {
    timestamps: true,
    toJSON: { transform: serializeEvent },
    toObject: { transform: serializeEvent },
  }
);

const Event = mongoose.models.Event || mongoose.model("Event", eventSchema);

module.exports = { Event };
