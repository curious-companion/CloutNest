# AWS SES Setup Guide

This guide will help you set up AWS SES for sending emails from custom domains with high volume capacity.

## Why AWS SES?

✅ **High Volume**: Send millions of emails
✅ **Custom Domains**: Use `support@yourdomain.com`
✅ **Low Cost**: $0.10 per 1,000 emails
✅ **Better Deliverability**: Dedicated IPs available
✅ **No Daily Limits**: Unlike Gmail's 500/day limit

## Prerequisites

- AWS Account
- Domain name (e.g., `yourdomain.com`)
- Access to domain DNS settings

## Step 1: Create AWS Account

1. Go to [AWS Console](https://console.aws.amazon.com/)
2. Create account or sign in
3. Navigate to **SES** (Simple Email Service)
4. Choose region: **us-east-1** (N. Virginia) recommended

## Step 2: Move Out of Sandbox Mode

**By default, AWS SES is in "Sandbox Mode":**
- ❌ Can only send to verified emails
- ❌ Max 200 emails/day
- ❌ Max 1 email/second

**Request Production Access:**

1. In SES console, click **Account dashboard**
2. Click **Request production access**
3. Fill in the form:
   - **Mail Type**: Transactional
   - **Website URL**: Your website
   - **Use case description**:
     ```
     We are building an email marketing platform (CloutNest Agency) 
     that allows users to send:
     - Marketing campaigns
     - Email broadcasts
     - Drip sequences
     
     We implement:
     - Double opt-in for contacts
     - One-click unsubscribe (List-Unsubscribe header)
     - Bounce/complaint handling via SNS
     - Suppression list management
     
     We will not send spam. All emails are permission-based.
     ```
   - **How you handle bounces/complaints**: "SNS notifications to webhook"
   - **Expected daily volume**: Start with 10,000, increase later

4. Submit request
5. **Approval time**: 24-48 hours typically

## Step 3: Create IAM User for Programmatic Access

1. Go to **IAM** console
2. Click **Users** → **Add users**
3. Username: `ses-sender`
4. Access type: **Programmatic access** (not Console access)
5. Click **Next: Permissions**

**Attach Policy:**
6. Click **Attach existing policies directly**
7. Search for `AmazonSESFullAccess`
8. Check the box, click **Next**
9. Click **Create user**

**Save Credentials:**
10. **Copy the Access Key ID and Secret Access Key**
11. You'll add these to `.env`

## Step 4: Update Environment Variables

Add to your `backend/.env`:

```env
# AWS SES Configuration
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
```

## Step 5: Verify Your Domain in CloutNest

1. Navigate to: `http://localhost:3000/dashboard/settings/email/domain`
2. Click **+ Add SES Domain**
3. Enter your domain: `yourdomain.com`
4. Click **Verify Domain**

You'll receive **DNS records** to add:

### DNS Records to Add

**1. Domain Verification (TXT)**
```
Type: TXT
Name: _amazonses.yourdomain.com
Value: [long verification token]
```

**2. DKIM Records (3x CNAME)**
```
Type: CNAME
Name: abc123._domainkey.yourdomain.com
Value: abc123.dkim.amazonses.com

Type: CNAME
Name: def456._domainkey.yourdomain.com
Value: def456.dkim.amazonses.com

Type: CNAME
Name: ghi789._domainkey.yourdomain.com
Value: ghi789.dkim.amazonses.com
```

**3. Custom MAIL FROM (Optional, Recommended)**
```
Type: MX
Name: bounce.yourdomain.com
Value: 10 feedback-smtp.us-east-1.amazonses.com

Type: TXT
Name: bounce.yourdomain.com
Value: v=spf1 include:amazonses.com ~all
```

## Step 6: Add DNS Records

Go to your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.):

1. Navigate to DNS settings
2. Add **all** records above
3. **Wait 10-30 minutes** for propagation

## Step 7: Check Verification Status

1. In CloutNest dashboard, click **Check Status**
2. Or in AWS SES console → **Identities** → Check domain status

**Status Indicators:**
- ⏳ **Pending**: DNS not propagated yet
- ✅ **Success**: Domain verified, DKIM enabled
- ❌ **Failed**: DNS records incorrect

## Step 8: Configure SNS for Bounce/Complaint Handling

**Why?** To automatically handle bounces and complaints.

1. Go to **SNS** console
2. Create 2 topics:
   - `ses-bounces`
   - `ses-complaints`

3. For each topic:
   - Click **Create subscription**
   - Protocol: **HTTPS**
   - Endpoint: `https://yourdomain.com/api/email/sns`
   - Click **Create subscription**

4. Go back to **SES** → **Identities** → Your domain
5. **Notifications** tab
6. Click **Edit**
7. Set:
   - Bounces → `ses-bounces`
   - Complaints → `ses-complaints`
8. Save

## Email Warmup Schedule (Automatic)

New SES domains are automatically warmed up:

| Days Active | Daily Limit |
|-------------|-------------|
| 1-3         | 50/day      |
| 4-7         | 100/day     |
| 8-14        | 250/day     |
| 15-30       | 500/day     |
| 31-45       | 1,000/day   |
| 46+         | 2,000/day   |

> **Production**: After 46 days, you can request higher limits from AWS (up to millions/day)

## Email Addresses

Once your domain is verified, you can send from:

- `noreply@yourdomain.com` (default)
- `support@yourdomain.com`
- `hello@yourdomain.com`
- Any address `@yourdomain.com`

**To add addresses:**
1. Dashboard → Settings → Email Accounts
2. Your domain will show as verified
3. Click **Add Email Address**
4. Enter: `support@yourdomain.com`
5. Click **Save**

## Cost Breakdown

| Volume | Cost |
|--------|------|
| First 1,000 emails | FREE (12 months new AWS accounts) |
| 1,000 emails | $0.10 |
| 10,000 emails | $1.00 |
| 100,000 emails | $10.00 |
| 1,000,000 emails | $100.00 |

**Data transfer:** $0.12/GB outbound (negligible for emails)

## Rate Limits

**Sandbox Mode:**
- 200 emails/day
- 1 email/second

**Production Mode:**
- Initial: 50,000 emails/day
- Max send rate: 14 emails/second
- **Can request increase** to millions/day

## Troubleshooting

### Domain Verification Pending

**Cause:** DNS records not added or not propagated

**Fix:**
1. Verify DNS records are added correctly (check for typos)
2. Use [DNS Checker](https://dnschecker.org/) to verify propagation
3. Wait 30 minutes and try again

### Error: "Email address is not verified"

**Cause:** Still in Sandbox mode

**Fix:**
1. Request production access (Step 2)
2. Or verify recipient email addresses individually

### Bounces/Hard Bounces

**Cause:** Invalid email addresses

**Fix:**
- Our system automatically adds bounced emails to suppression list
- They won't be contacted again

### Complaints (Spam Reports)

**Cause:** Recipients marked email as spam

**Fix:**
- Suppression list automatically updated
- Review email content
- Ensure proper opt-in process

### Daily Limit Reached

**Cause:** Exceeded warmup daily limit

**Fix:**
- Wait until tomorrow (midnight UTC)
- Or request limit increase from AWS
- Or add more SES domains

## Best Practices

### 1. Warm Up Slowly
✅ Our system does this automatically
✅ Don't request high limits immediately
✅ Let warmup complete (46 days for 2000/day)

### 2. Keep Bounce Rate < 5%
- Clean your contact lists
- Remove invalid emails
- Use double opt-in

### 3. Keep Complaint Rate < 0.1%
- Send only to engaged subscribers
- Clear unsubscribe link
- Don't buy email lists

### 4. Monitor Reputation
- Check AWS SES → **Reputation dashboard**
- Watch bounce/complaint rates
- Act quickly if rates spike

### 5. Use DKIM & SPF
✅ Already configured via DNS records
✅ Improves deliverability
✅ Prevents spoofing

## Scaling to High Volume

### Current Setup: 2,000 emails/day
After warmup completes (46 days)

### Scale to 50,000/day
1. Request limit increase in AWS SES console
2. Provide justification (historical metrics)
3. Approval: 24-48 hours

### Scale to 1,000,000+/day
1. Request dedicated IP address
2. Warm up the IP (4-6 weeks)
3. Use IP pools for different email types
4. Cost: $24.95/month per dedicated IP

## Monitoring

**AWS SES Dashboard Shows:**
- Emails sent (daily)
- Bounce rate
- Complaint rate
- Reputation score

**CloutNest Dashboard Shows:**
- Per-account usage
- Daily limits
- Warmup progress
- Send history

## Next Steps

After setup:
1. ✅ Domain verified
2. ✅ DNS configured
3. ✅ Production access granted
4. 📧 Start sending emails
5. 🔥 Warmup happening automatically
6. 📊 Monitor reputation in AWS console

**Ready to send bulk emails from your custom domain!**

## Support

- **AWS SES Issues**: [AWS Support](https://console.aws.amazon.com/support)
- **DNS Issues**: Contact your domain registrar
- **CloutNest Issues**: Check application logs
