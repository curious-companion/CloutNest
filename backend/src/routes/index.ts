import { Express } from "express";
import { registerCoreRoutes } from "../core/routes";
import { registerInstagramRoutes } from "../instagram/routes";
import { registerEmailRoutes } from "../email/routes";

export const registerRoutes = (app: Express) => {
  registerCoreRoutes(app);
  registerInstagramRoutes(app);
  registerEmailRoutes(app);
};
