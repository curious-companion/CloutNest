import { Express } from "express";
import instagramAuthRoutes from "./instagram.route";
import commentToDMRoutes from "./commenttodm.route";
import instagramWebhookRoutes from "./instagram.webhook.route";

export const registerInstagramRoutes = (app: Express) => {
  app.use("/api/instagram", instagramAuthRoutes);
  app.use("/automation/commenttodm", commentToDMRoutes);
  app.use("/instagram", instagramWebhookRoutes);
};
