import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";

const email = (process.argv[2] || process.env.ADMIN_EMAIL || "")
  .trim()
  .toLowerCase();

if (!email) {
  console.error("Usage: npm run make:admin -- user@example.com");
  process.exit(1);
}

const run = async () => {
  try {
    await connectDB();
    const user = await User.findOneAndUpdate(
      { email },
      { $set: { role: "admin", isActive: true } },
      { returnDocument: "after" }
    );

    if (!user) {
      console.error(`No user found with email ${email}. Register the account first.`);
      process.exitCode = 1;
    } else {
      console.log(`${user.email} is now an admin.`);
    }
  } catch (error) {
    console.error(`Promote admin failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
