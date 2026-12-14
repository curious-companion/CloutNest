import { Request, Response } from "express";
import { accountService, addSesCustomDomain } from "./account.service";

export const connectGmailController = async (
    req: Request,
    res: Response
) => {
    const userId = req.userId;
    const redirectTo = req.query.redirectTo as string | undefined;
    const url = accountService.startGmailConnect(userId, redirectTo);

    res.redirect(url);
}

function decodeOAuthState(state: string): { userId: string; redirectTo?: string } {
    try {
        const parsed = JSON.parse(Buffer.from(state, "base64").toString("utf-8"));
        if (parsed.userId) return parsed;
    } catch {
        // plain userId (legacy)
    }
    return { userId: state };
}

export const gmailCallbackController = async (
    req: Request,
    res: Response
 ) => {
    const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000";
    const defaultRedirect = `${frontendUrl}/dashboard/settings/email/accounts`;

    try {
        const { code, state } = req.query;
        const { userId, redirectTo } = decodeOAuthState(state as string);

        await accountService.finishGmailConnect(code as string, userId);

        const destination = redirectTo || defaultRedirect;
        res.redirect(`${destination}?gmail=connected`)
    } catch (err) {
        res.redirect(`${defaultRedirect}?gmail=error`)
    }
}

export const addSesDomainController = async (req: Request, res: Response) => {
    const { domain } = req.body;
    const userId = req.userId;

    const dnsRecords = await addSesCustomDomain(
        userId,
        domain
    )

    res.json({ dnsRecords });
}

export const listAccountsController = async (
    req: Request,
    res: Response
) => {
    try {
        const accounts = await accountService.getAllAccounts(req.userId!);
        res.json({ accounts });
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch accounts" });
    }
}

export const deleteAccountController = async (
    req: Request,
    res: Response
) => {
    try {
        const { id } = req.params;
        await accountService.deleteAccount(id, req.userId!);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Failed to remove account" });
    }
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
        res.status(500).json({ error: "Failed to check Sender availability" });
    }
}

export const validateAccountController = async (
    req: Request,
    res: Response
) => {
    try {
        const { accountId } = req.params;
        const userId = req.userId;

        const result = await accountService.validateAccount(accountId, userId);

        res.json(result);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to validate account" });
    }
}