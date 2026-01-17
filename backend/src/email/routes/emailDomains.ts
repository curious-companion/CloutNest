// routes/emailDomains.ts
import express from "express";
import {
  CreateEmailIdentityCommand,
  GetEmailIdentityCommand,
} from "@aws-sdk/client-sesv2";
import { ses } from "../../lib/ses";

const router = express.Router();

/**
 * POST /email/domains
 * body: { domain: string }
 */
router.post("/email/domains", async (req, res) => {
  const { domain } = req.body;
  const userId = req.user.id;

  if (!domain) {
    return res.status(400).json({ error: "Domain is required" });
  }

  try {
    // 1️⃣ Create SES domain identity
    await ses.send(
      new CreateEmailIdentityCommand({
        EmailIdentity: domain,
        DkimSigningAttributes: {
          SigningEnabled: true,
        },
      })
    );

    // 2️⃣ Fetch identity details
    const identity = await ses.send(
      new GetEmailIdentityCommand({
        EmailIdentity: domain,
      })
    );

    // 3️⃣ Build DNS records
    const dnsRecords = [];

    // Domain verification TXT
    if (identity.VerificationInfo?.VerificationToken) {
      dnsRecords.push({
        type: "TXT",
        name: `_amazonses.${domain}`,
        value: identity.VerificationInfo.VerificationToken,
      });
    }

    // DKIM CNAME records
    const dkimTokens = identity.DkimAttributes?.Tokens || [];

    for (const token of dkimTokens) {
      dnsRecords.push({
        type: "CNAME",
        name: `${token}._domainkey.${domain}`,
        value: `${token}.dkim.amazonses.com`,
      });
    }

    // 4️⃣ Save domain in DB (pseudo)
    await db.emailDomains.upsert({
      where: { userId_domain: { userId, domain } },
      update: { status: "pending" },
      create: {
        userId,
        domain,
        status: "pending",
      },
    });

    return res.json({ dnsRecords });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({
      error: "Failed to start domain verification",
    });
  }
});

export default router;
