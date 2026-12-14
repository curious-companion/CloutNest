import { Express } from "express";
import contactsRouter from "./contact.routes";
import accountRoutes from "../account/account.route";
import campaignRoutes from "./campaign.route";
import broadcastRoutes from "./broadcast.route";
import emailDomainsRoutes from "./emailDomains";
import aiRoutes from "./ai.route";
import trackingRoutes from "./tracking.route";
import unsubscribeRoutes from "./unsubscribe.route";
import snsRoutes from "./sns.route";
import seedEmailRoutes from "./seedEmail.route";
import groupsRoutes from "./groups.route";

export const registerEmailRoutes = (app: Express) => {
  app.use("/api/email/contacts", contactsRouter);
  app.use("/api/email/accounts", accountRoutes);
  app.use("/api/email/domains", emailDomainsRoutes);
  app.use("/api/email/campaigns", campaignRoutes);
  app.use("/api/email/broadcasts", broadcastRoutes);
  app.use("/api/email/groups", groupsRoutes);
  app.use("/api/email/ai", aiRoutes);
  app.use("/api/email/tracking", trackingRoutes);
  app.use("/api/email/unsubscribe", unsubscribeRoutes);
  app.use("/api/email/sns", snsRoutes);
  app.use("/api/email/seeds", seedEmailRoutes);
};
