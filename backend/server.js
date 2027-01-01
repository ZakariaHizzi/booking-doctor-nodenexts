import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import hpp from "hpp";
import { xss } from "express-xss-sanitizer";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import User from "./routes/user.js";
import Doctor from "./routes/doctor.js";
import appointment from "./routes/appointment.js";
import Specialty from "./routes/specialty.js";
import Insurance from "./routes/insurance.js";
import mongoose from "mongoose";
import { apiLimiter } from "./middleware/rateLimit.js";

const port = process.env.PORT || 5000;
const app = express();

// Load backend/.env regardless of which folder the server is started from.
dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)) });

let connectionPromise = null;

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    connectionPromise = null;
    throw error;
  }
};

// Reuse one connection across requests (needed for Vercel serverless functions).
const ensureDB = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connectionPromise) connectionPromise = connectDB();
  return connectionPromise;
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

// Connect to MongoDB before handling API routes (works locally and on Vercel).
app.use(async (req, res, next) => {
  try {
    await ensureDB();
    next();
  } catch (error) {
    res.status(500).json({ message: "Database connection failed" });
  }
});

app.use("/user", User);
app.use("/doctor", Doctor);
app.use("/appointment", appointment);
app.use("/specialty", Specialty);
app.use("/insurance", Insurance);

// Export the Express app so Vercel runs it as a serverless function.
export default app;

// Start a normal HTTP server only when running locally.
if (process.env.VERCEL !== "1") {
  ensureDB()
    .catch(() => {})
    .finally(() => {
      app.listen(port, () => {
        console.log(`http://localhost:${port}`);
      });
    });
}
