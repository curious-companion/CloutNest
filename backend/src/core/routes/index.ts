import { Express } from "express";
import userRoutes from "./auth.routes";
import dashboardRoutes from "./dashboard.routes";

export const registerCoreRoutes = (app: Express) => {
  app.use("/api/users", userRoutes);
  app.use("/api/dashboard", dashboardRoutes);
};
