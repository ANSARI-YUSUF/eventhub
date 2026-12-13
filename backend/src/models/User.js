const mongoose = require("mongoose");

const USER_ROLES = ["customer", "organizer", "admin"];
const REGISTERABLE_ROLES = ["customer", "organizer"];

const serializeDoc = (doc, ret) => {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
    },
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "customer",
    },
  },
  {
    timestamps: true,
    toJSON: { transform: serializeDoc },
    toObject: { transform: serializeDoc },
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

module.exports = { User, USER_ROLES, REGISTERABLE_ROLES };
