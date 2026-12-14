# Gmail OAuth Setup Guide

This guide will help you set up Gmail OAuth for CloutNest Agency's email sending functionality.

## Prerequisites

- Google Cloud Console account
- Gmail account (free or Google Workspace)

## Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click **Create Project** or select existing project
3. Name your project (e.g., "CloutNest Email")
4. Click **Create**

## Step 2: Enable Gmail API

1. In your project, go to **APIs & Services** → **Library**
2. Search for "Gmail API"
3. Click on **Gmail API**
4. Click **Enable**

## Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. Choose **External** (for testing) or **Internal** (for Google Workspace)
3. Click **Create**

**Fill in the form:**
- **App name**: CloutNest Agency
- **User support email**: Your email
- **Developer contact email**: Your email
- **Authorized domains**: Your production domain (e.g., `cloutnest.com`)

4. Click **Save and Continue**

**Scopes:**
5. Click **Add or Remove Scopes**
6. Add these scopes:
   - `https://www.googleapis.com/auth/gmail.send` - Send emails
   - `https://www.googleapis.com/auth/gmail.readonly` - Read profile info
7. Click **Update** → **Save and Continue**

**Test users (for External apps in testing):**
8. Add your test Gmail accounts
9. Click **Save and Continue**

## Step 4: Create OAuth 2.0 Credentials

1. Go to **APIs & Services** → **Credentials**
2. Click **+ Create Credentials** → **OAuth client ID**
3. Choose **Web application**

**Configure:**
- **Name**: CloutNest Backend
- **Authorized redirect URIs**: Add these:
  ```
  http://localhost:4000/api/email/accounts/gmail/callback
  https://yourdomain.com/api/email/accounts/gmail/callback
  ```

4. Click **Create**
5. **Copy the Client ID and Client Secret** — you'll need these!

## Step 5: Update Environment Variables

Add to your `backend/.env`:

```env
# Gmail OAuth Credentials
GMAIL_CLIENT_ID=your_client_id_here.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your_client_secret_here
GMAIL_REDIRECT_URI=http://localhost:4000/api/email/accounts/gmail/callback
```

**For production:**
```env
GMAIL_REDIRECT_URI=https://yourdomain.com/api/email/accounts/gmail/callback
```

## Step 6: Test the Integration

1. Start your backend server:
   ```bash
   npm run dev
   ```

2. Start the workers (important!):
   ```bash
   npm run workers
   ```

3. Navigate to: `http://localhost:3000/dashboard/settings/email/accounts`

4. Click **Connect Gmail**

5. You'll be redirected to Google's OAuth consent screen

6. Grant permissions

7. You'll be redirected back with `?gmail=connected`

## Gmail Sending Limits

### Free Gmail Account
- **500 emails/day** (across all Gmail interfaces)
- Resets at midnight Pacific Time (Google's timezone)

### Google Workspace
- **2,000 emails/day**
- Per user, not per domain

## Warmup Schedule (Automatic)

Your Gmail account will be automatically warmed up:

| Days Connected | Daily Limit |
|---------------|-------------|
| 1-7           | 50/day      |
| 8-14          | 100/day     |
| 15-30         | 200/day     |
| 31+           | 500/day     |

> **Note:** Warmup limits are automatically increased by the warmup worker that runs daily at midnight UTC.

## Token Refresh

Gmail access tokens expire after **1 hour**. Our system automatically:
1. Checks token expiry before each send
2. Refreshes token if expired (using refresh token)
3. Updates database with new access token

No manual intervention needed!

## Troubleshooting

### Error: "invalid_grant"
**Cause:** User revoked access or refresh token expired

**Fix:**
1. Go to Dashboard → Settings → Email Accounts
2. Remove the broken Gmail account
3. Reconnect it via "Connect Gmail"

### Error: "Daily sending quota exceeded"
**Cause:** Hit Gmail's 500/day limit

**Fix:**
- Wait until midnight Pacific Time for reset
- Or upgrade to Google Workspace (2000/day)
- Or add more Gmail accounts

### Error: "Redirect URI mismatch"
**Cause:** The redirect URI in your `.env` doesn't match Google Cloud Console

**Fix:**
1. Check `GMAIL_REDIRECT_URI` in `.env`
2. Verify it's added to **Authorized redirect URIs** in Google Cloud Console
3. Must be **exact match** (including protocol: http vs https)

### OAuth Consent Screen Shows "Unverified App" Warning

This is normal for apps in testing mode. Options:

**For Testing:**
- Click "Advanced" → "Go to CloutNest Agency (unsafe)"
- Only you and test users can see this

**For Production:**
- Complete Google's verification process (can take weeks)
- Required if you have 100+ users

## Rate Limiting

Our system implements **automatic rate limiting**:

✅ Tracks daily usage per account
✅ Blocks sends when limit reached
✅ Clear error messages to users
✅ Auto-resets at midnight UTC

Users will see:
```
Daily sending limit reached (500/500). Limit resets at midnight UTC.
```

## Security Best Practices

1. **Never commit credentials**
   - Keep `.env` in `.gitignore`
   - Use environment variables in production

2. **Use HTTPS in production**
   - Gmail OAuth requires HTTPS for production redirect URIs

3. **Rotate secrets**
   - If Client Secret is compromised, regenerate in Google Cloud Console

4. **Monitor quota**
   - Check Google Cloud Console → Quotas for API usage

## Next Steps

- ✅ Gmail setup complete
- 📧 Ready to send emails
- 🔥 Warmup happening automatically
- 📊 Check [Dashboard → Settings → Email Accounts] for status

Need AWS SES for custom domains? See [SES_SETUP.md](./SES_SETUP.md)
