import express from "express";
import { CreateEmailIdentityCommand, GetEmailIdentityCommand } from "@aws-sdk/client-sesv2";
import { ses } from "../../lib/ses";
import { prisma } from "../../lib/prisma";
import { requireBackendAuth, AuthedRequest } from "../../core/middlewares/auth.middleware";

const router = express.Router();

/** POST /api/email/domains — start domain verification */
router.post("/", requireBackendAuth, async (req: AuthedRequest, res) => {
  const { domain } = req.body;
  const userId = req.userId!;

  if (!domain) return res.status(400).json({ error: "Domain is required" });

  try {
    await ses.send(
      new CreateEmailIdentityCommand({
        EmailIdentity: domain,
      })
    );

    const identity = await ses.send(
      new GetEmailIdentityCommand({ EmailIdentity: domain })
    );

    const dnsRecords: { type: string; name: string; value: string }[] = [];

    const verificationToken = (identity as any).VerificationInfo?.VerificationToken;
    if (verificationToken) {
      dnsRecords.push({
        type: "TXT",
        name: `_amazonses.${domain}`,
        value: verificationToken,
      });
    }

    for (const token of identity.DkimAttributes?.Tokens ?? []) {
      dnsRecords.push({
        type: "CNAME",
        name: `${token}._domainkey.${domain}`,
        value: `${token}.dkim.amazonses.com`,
      });
    }

    await prisma.emailDomain.upsert({
      where: { domain },
      update: { verified: false },
      create: { userId, domain, provider: "SES", verified: false },
    });

    return res.json({ dnsRecords });
  } catch (err: any) {
    console.error("[EmailDomains] create error:", err);
    return res.status(500).json({ error: "Failed to start domain verification" });
  }
});

/** GET /api/email/domains/:domain/status — poll verification */
router.get("/:domain/status", requireBackendAuth, async (req: AuthedRequest, res) => {
  const { domain } = req.params;
  const userId = req.userId!;

  try {
    const record = await prisma.emailDomain.findFirst({
      where: { domain, userId },
    });

    if (!record) return res.status(404).json({ error: "Domain not found" });

    const identity = await ses.send(
      new GetEmailIdentityCommand({ EmailIdentity: domain })
    );

    const domainVerified = identity.VerifiedForSendingStatus === true;
    const dkimVerified = identity.DkimAttributes?.Status === "SUCCESS";

    if (domainVerified && dkimVerified) {
      await prisma.emailDomain.update({
        where: { id: record.id },
        data: { verified: true, dkimEnabled: true },
      });

      // Activate associated email accounts
      await prisma.emailAccount.updateMany({
        where: { emailDomainId: record.id },
        data: { isVerified: true, isActive: true },
      });

      return res.json({ verified: true });
    }

    return res.json({ verified: false });
  } catch (err: any) {
    console.error("[EmailDomains] status check error:", err);
    return res.status(500).json({ error: "Unable to check verification status" });
  }
});

/** GET /api/email/domains — list user's domains */
router.get("/", requireBackendAuth, async (req: AuthedRequest, res) => {
  const domains = await prisma.emailDomain.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ domains });
});

export default router;
