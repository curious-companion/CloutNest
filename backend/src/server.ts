import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { registerRoutes } from "./routes";
import { apiLimiter } from "./core/middlewares/rateLimiter";

const app = express();
const PORT = process.env.PORT ?? 4000;



// SNS sends Content-Type: text/plain — parse raw text before JSON middleware
app.use("/api/email/sns", express.text({ type: "*/*" }));

app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
    credentials: true,
  })
);

// Global rate limiter (all /api/* routes)
app.use("/api", apiLimiter);

// Register all feature routes
registerRoutes(app);

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
});
