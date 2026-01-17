import { Request, Response } from "express";
import { accountService, addSesCustomDomain } from "./account.service";

export const  connectGmailController = async (
    req: Request,
    res: Response
) => {
    const userId = req.userId;
    const url = accountService.startGmailConnect(userId);
    res.redirect(url);
}

export const gmailCallbackController = async (
    req: Request,
    res: Response
 ) => {
    try {
        const { code, state } = req.query;

        await accountService.finishGmailConnect(
            code as string,
            state as string
        )

        res.redirect("/dashboard?gmail=connected")
    } catch (err) {
        console.error(err);
        res.redirect("/dashboard?gmail=error")
    }
}

export const addSesDomainController = async (req, res) => {
    const { domain } = req.body;
    const userId = req.userId;

    const dnsRecords = await addSesCustomDomain(
        userId,
        domain
    )

    res.json({ dnsRecords });
}

export const getSenderAvailabilityController = async (
    req: Request,
    res: Response
) => {
    try {
        const userId = req.userId;

        const result = await accountService.getSenderAvailability(userId);

        res.json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to check Sender availability" });
    }
}