import { Router, Request, Response } from "express";
import { requireBackendAuth, AuthedRequest } from "../../core/middlewares/auth.middleware";
import { 
  buildInstagramOAuthUrl, 
  handleInstagramCallback, 
  getUserInstagramAccounts 
} from "../services/instagramAuth.service";
import { prisma } from "../../lib/prisma";
import { fetchInstagramMedia } from "../services/instagram.service";

const router = Router();

router.post(
  "/oauth/start",
  requireBackendAuth,
  (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const url = buildInstagramOAuthUrl(userId);
    return res.json({ url });
  }
);

router.get(
  "/oauth/callback",
  async (req: Request, res: Response) => {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).send("Missing code or state");
    }

    try {
      const result = await handleInstagramCallback(
        String(code),
        String(state)
      );
      
      return res.redirect(result.redirectUrl);
    } catch (err) {
      console.error("Unexpected Instagram OAuth Callback error:", err);
      return res.status(500).send("Internal error handling Instagram OAuth");
    }
  }
);

router.get(
  "/accounts",
  requireBackendAuth,
  async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;

    try {
      const accounts = await getUserInstagramAccounts(userId);
      return res.json({ accounts });
    } catch (err) {
      console.error("Error fetching Instagram accounts:", err);
      return res.status(500).json({ error: "failed_to_load_accounts"});
    }
  }
);


router.post('/connection', requireBackendAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId!;
    const accounts = await prisma.instagramAccount.findMany({
      where: { userId },
      select: {
        id: true,
        igUserId: true,
        igUsername: true,
        accessToken: true,
        updatedAt: true,
      },
    });

    if (!accounts || accounts.length === 0) {
      return res.json({ connected: false });
    }

    const defaultAccount = accounts[0];

    return res.json({
      connected: true,
      accounts,
      selectedAccount: defaultAccount,
      id: defaultAccount.id,
      instagram_userId: defaultAccount.igUserId,
      handle: defaultAccount.igUsername,
      connectedAt: defaultAccount.updatedAt,
    });
  } catch (err) {
    console.error('Instagram connected at:', err);
    return res.status(500).json({ error: 'Failed to check instagram connection' });
  }
});


router.post('/media', requireBackendAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId!;
    const igUserQuery = req.query.igUserId as string | undefined;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 25;

    const accounts = await prisma.instagramAccount.findMany({
      where: { userId },
      select: { igUserId: true, accessToken: true },
    });

    if (accounts.length === 0) {
      return res.status(400).json({ error: "No Instagram account connected"});
    }

    const selectedAccount = igUserQuery
      ? accounts.find(a => a.igUserId === igUserQuery)
      : accounts[0];

    if (!selectedAccount) {
      return res.status(400).json({ error: "Invalid igUserId"});
    }

    const { igUserId, accessToken } = selectedAccount;

    if (!igUserId || !accessToken) {
      return res.status(400).json({ error: 'No Instagram connection for this user' });
    }

    const result = await fetchInstagramMedia(igUserId, accessToken, limit);

    return res.json({ data: result.data, paging: result.paging ?? null });
  } catch (err) {
    console.error('instagram/media error', err);
    return res.status(400).json({ error: 'Failed to fetch instagram media', details: String(err) });
  }
});


router.post('/disconnect', requireBackendAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId!;

    await prisma.instagramAccount.deleteMany({
      where: { userId }
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error('instagram disconnect error', err);
    return res.status(500).json({ error: 'Failed to disconnect instagram' });
  }
});

router.delete("/accounts/:igUserId", requireBackendAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const igUserId = req.params.igUserId;

    if (!igUserId) {
      return res.status(400).json({ error: "Missing igUserId parameter" });
    }

    // Check if account exists and belongs to user
    const account = await prisma.instagramAccount.findFirst({
      where: {
        userId,
        igUserId,
      },
    });

    if (!account) {
      return res.status(404).json({ error: "Instagram account not found for this user" });
    }

    // Delete only this account
    await prisma.instagramAccount.delete({
      where: { id: account.id },
    });

    return res.json({
      success: true,
      message: "Instagram account disconnected successfully",
      removedAccount: igUserId,
    });
  } catch (err) {
    console.error("Error deleting Instagram connection", err);
    return res.status(500).json({ error: "Failed to delete Instagram account" });
  }
});

export default router;