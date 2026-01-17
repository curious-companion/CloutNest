import express from "express";
import cors from "cors";
import instagramAuthRouter from "./src/routes/instagram.route"
import userRoutes from "./src/routes/auth.routes";

const app = express();
const PORT = 4000;

app.use(express.json());

app.use(
  cors({
    origin: "http://localhost:3000", // your Next.js frontend
    credentials: true,              // true if you use cookies/auth headers
  })
);

/*app.use('/api/trends/google', googleTrendsRouter);
app.use('/api/trends/youtube', youtubeTrendsRouter);
app.use('/api/trends/reddit', redditTrendsRouter);*/

app.use('/api/instagram', instagramAuthRouter);
app.use('/api', userRoutes);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
})
