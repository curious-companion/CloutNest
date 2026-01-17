import { Router, Request, Response } from "express";
import { analyzeYoutubeTrend } from "../utils/analyzer";
import { TrendItem } from "../types/Trend";

const router = Router();

router.post("/", (req: Request, res: Response) => {
    const item = req.body as TrendItem & { relevanceScore?: number };

    if (!item || !item.title) {
        return res.status(400).json({ message: "Trend item with title is required." });
    }

    const analysis = analyzeYoutubeTrend(item);
    res.json(analysis);
});

export default router;