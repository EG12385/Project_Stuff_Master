import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";

const ADMIN_EMAILS = ["ictglobeprojects@gmail.com", "estelleg123@gmail.com"];

const promoteAdmins = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Mongo DB Connected Successfully");

    for (const email of ADMIN_EMAILS) {
      const user = await User.findOneAndUpdate(
        { email },
        { role: "admin" },
        { new: true }
      );

      if (user) {
        console.log(`Updated ${user.email} -> role: ${user.role}`);
      } else {
        console.log(`User not found: ${email}`);
      }
    }
  } catch (error) {
    console.log(error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  }
};

promoteAdmins();
