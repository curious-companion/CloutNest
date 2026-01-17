import { Request, Response } from "express";
import { prisma } from "../../core/lib/prisma";
import { instagramDmQueue } from "../queue/instagramDmQueue";

const VERIFY_TOKEN = process.env.INSTAGRAM_VERIFY_TOKEN!

export function verifyInstagramWebhook(req: Request, res: Response) {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === VERIFY_TOKEN){
        console.log("[IG][VERIFY] Webhook verified");
        return res.status(200).send(challenge);
    }

    console.warn("[IG][VERIFY] Verification failed");
    return res.sendStatus(403);
}

export async function instagramWebhook(req: Request, res: Response) {
    try {
        console.log("[IG] Webhook received");

        const entry = req.body.entry?.[0];
        const change = entry?.changes?.[0];
        const value = change?.value;

        console.log("[IG] webhook received");


        if (!value || !value.text || !value.media_id || !value.from?.id) {
            return res.sendStatus(200);
        }

        const instagramIgId = entry.id;
        const postId = value.media_id;
        const commentText = value.text;
        const commenterId = value.from.id;

        console.log("[IG] Comment event", {
            instagramIgId,
            postId,
            commenterId,
            commentText,
        });

        const igAccount = await prisma.instagramAccount.findFirst({
            where: {
                igUserId: instagramIgId
            }
        });

        if (!igAccount) {
            console.log("[IG] No matching Instagram account found");
            return res.sendStatus(200);
        }

        // Step 2: Fetch Matching Automation
        const automations = await prisma.automation.findMany({
            where: {
                instagramAccountId: igAccount.id,
                isActive: true,
                targetPostId: postId,
            },
        });


        if (automations.length === 0) {
            console.log("[IG] No active automations found");
            return res.sendStatus(200);
        }

        // Step 3: Match Triggers
        const comment = commentText.toLowerCase();

        for (const automation of automations) {
            if (automation.triggerType === "KEYWORD") {
                const matched = automation.triggerKeywords.some(keyword => 
                    comment.includes(keyword)
                );

                if (!matched) {
                    console.log("[IG] Keyword not matched", {
                        automationId: automation.id,
                    });
                    continue;
                }
            }

            console.log("[IG] Automation matched", {
                automationId: automation.id,
            });

            //Step 4: Idempotency check
            const alreadyTriggered = await prisma.automationLog.findFirst({
                where: {
                    automationId: automation.id,
                    externalUserId: commenterId,
                    postId,
                }
            });

            if (alreadyTriggered) {
                console.log("[IG] Duplicate trigger skipped", {
                    automationId: automation.id,
                    commenterId,
                    postId,
                });
                continue;
            }

            /*
             STEP 5 Create Automation Log
             */

            await prisma.automationLog.create({
                data: {
                    automationId: automation.id,
                    externalUserId: commenterId,
                    postId
                }
            });

            console.log("[IG] Automation log created", {
                automationId: automation.id,
                commenterId,
            });

            // Step 6 Enqueue DM
            await instagramDmQueue.add(
                "send",
                {
                    automationId: automation.id,
                    instagramAccountId: igAccount.id,
                    postId,
                    commenterIgId: commenterId,
                    message: automation.dmTemplate,
                }
            );

            console.log("[IG] DM queued payload", {
                automationId: automation.id,
                instagramAccountId: igAccount.id,
                postId,
                commenterIgId: commenterId,
            });
        }

        return res.sendStatus(200);
    } catch (error) {
        console.error("instagram webhook error", error);
        return res.sendStatus(200);
    }
}