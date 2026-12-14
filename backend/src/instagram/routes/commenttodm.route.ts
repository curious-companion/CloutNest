import { Router, Response } from "express";
import { requireBackendAuth, AuthedRequest } from "../../core/middlewares/auth.middleware";
import { prisma } from "../../lib/prisma";

const router = Router();

router.post('/create', requireBackendAuth, async (req: AuthedRequest, res: Response ) => {
    try {
        const userId = req.userId!;
        const {
            instagramAccountId,
            targetPostId,
            triggerType,
            triggerKeywords,
            dmTemplate
        } = req.body;

        if (!instagramAccountId || !triggerType || !dmTemplate) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        if (triggerType === "KEYWORD" && (!triggerKeywords || triggerKeywords.length === 0)) {
            return res.status(400).json({ error: "Keywords require for Keyword trigger" });
        }

        const instagramAccount = await prisma.instagramAccount.findFirst({
            where: {
                igUserId: instagramAccountId,
                userId,
            },
        });

        if (!instagramAccount) {
            return res.status(400).json({
                error: "Invalid Instagram Account"
            });
        }

        const automation = await prisma.automation.create({
            data: {
                user: {
                    connect: { id: userId }
                },
                targetPostId: targetPostId ?? null,
                triggerType,
                triggerKeywords: triggerKeywords ?? [],
                dmTemplate,
                instagramAccount: {
                    connect: { id: instagramAccount.id}
                }
            },
        });

        return res.json({ ok: true, automation });
    } catch(error) {
        console.error("Create automation error:", error);
        res.status(500).json({ error: "Failed to create automation "});
    }
});


router.get("/", requireBackendAuth, async (req: AuthedRequest, res: Response) => {
    try {
        const automation = await prisma.automation.findMany({
            where: { userId: req.userId! },
            include: {
                instagramAccount: true,
            },
            orderBy: { createdAt: "desc" },
        });

        return res.json({ automation });
    } catch (err) {
        console.error("List automation error", err);
        res.status(500).json({error: "Failed to load automations" });
    }
});


router.get("/:id", requireBackendAuth, async (req: AuthedRequest, res: Response) => {
    try {
        const automation = await prisma.automation.findUnique({
            where: { id: req.params.id },
            include: {
                instagramAccount: true,
                logs: true,
            },
        });


        if (!automation) {
            return res.status(404).json({ error: "Automation not found "});
        }

        return res.json({ automation });
    } catch (error) {
        console.error("GET Automation Error:", error);
        res.status(500).json({ error: "Failed to fetch automation" });
    }
});

router.delete("/:id", requireBackendAuth, async (req: AuthedRequest, res: Response) => {
  try {
    await prisma.automation.delete({
      where: { id: req.params.id },
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error("DELETE AUTOMATION ERROR:", error);
    res.status(500).json({ error: "Failed to delete automation" });
  }
});


router.patch("/toggle/:id", requireBackendAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const automation = await prisma.automation.update({
      where: { id: req.params.id },
      data: { isActive: req.body.isActive },
    });

    return res.json({ ok: true, automation });
  } catch (error) {
    console.error("TOGGLE AUTOMATION ERROR:", error);
    res.status(500).json({ error: "Failed to update automation" });
  }
});

export default router;