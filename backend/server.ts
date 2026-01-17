import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import instagramAuthRoutes from "./src/instagram/routes/instagram.route";
import userRoutes from "./src/core/routes/auth.routes";
import commentToDMRoutes from "./src/instagram/routes/commenttodm.route"
import instagramWebhookRoutes from "./src/instagram/routes/instagram.webhook.route";
import contactsRouter from "./src/email/routes/contact.routes";
import accountsRouter from "./src/email/routes/account.route";

const app = express();
const PORT = 4000;

app.use(express.json());

app.use(
  cors({
    origin: "http://localhost:3000", // your Next.js frontend
    credentials: true,              // true if you use cookies/auth headers
  })
);

app.use(cookieParser());

/*app.use('/api/trends/google', googleTrendsRouter);
app.use('/api/trends/youtube', youtubeTrendsRouter);
app.use('/api/trends/reddit', redditTrendsRouter);*/

app.use('/instagram', instagramAuthRoutes);
app.use("/api/users", userRoutes);
app.use('/automation/commenttodm', commentToDMRoutes);
app.use("/instagram", instagramWebhookRoutes);
app.use("/contact", contactsRouter);
app.use("/email/accounts", accountsRouter);



app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
})
