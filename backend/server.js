import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import hpp from "hpp";
import { xss } from "express-xss-sanitizer";
import dotenv from "dotenv";
import User from "./routes/user.js";
import Doctor from "./routes/doctor.js";
import appointment from "./routes/appointment.js";
import Specialty from "./routes/specialty.js";
import Insurance from "./routes/insurance.js";
import mongoose from "mongoose";
import { apiLimiter } from "./middleware/rateLimit.js";
import { cacheMiddleware } from "./middleware/cache.js";

const port = process.env.PORT || 5000;
const app = express();
dotenv.config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};
const frontendUrl = process.env.CLIENT_URL;

// Security headers
app.use(helmet());
app.use(apiLimiter);
app.use(
  cors({
    origin: [frontendUrl],
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

// Prevent HTTP parameter pollution and sanitize user input against XSS
app.use(hpp());
app.use(xss({ maxDepth: 20 }));

app.use("/user", User);
app.use("/doctor", cacheMiddleware("doctors:"), Doctor);
app.use("/appointment", appointment);
app.use("/specialty", cacheMiddleware("specialties:"), Specialty);
app.use("/insurance", cacheMiddleware("insurance:"), Insurance);

connectDB().then(() => {
  app.listen(port, () => {
    console.log(`http://localhost:${port}`);
  });
});
