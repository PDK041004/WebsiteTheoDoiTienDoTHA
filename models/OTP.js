const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Account = require("./Account.js");

const otpSchema = new Schema({
   account: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      require: true
   },
   otp: {
      type: String,
      require: true
   },
   expiryTime: {
      type: Date,
      require: true,
      default: new Date(Date.now() + 5 * 60 * 1000)
   }
}, { timestamps: true });

module.exports = mongoose.model("OTP", otpSchema);