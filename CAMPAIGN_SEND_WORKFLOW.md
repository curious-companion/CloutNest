# Campaign Send Workflow - Complete Implementation

## Overview
The campaign system uses a **3-step workflow**: Save → Activate → Worker Processes

---

## Step 1: Save Campaign

**Location**: `CampaignCreationInterface` → `email/page.tsx` → `handleSendCampaign()`

**What happens:**
- User fills in campaign details (name, subject, body, recipients)
- Frontend calls `api.campaigns.create()` with:
  - `emailAccountId`: Sender account (SES/Gmail)
  - `name`: Campaign name
  - `steps`: Array of email steps (initially 1 step)
  - `contactIds`: Array of contact IDs
  - `scheduledAt`: Optional schedule time

**Backend** (`campaign.service.ts`):
- Validates email account is active/verified
- Creates campaign record in DB with status = `DRAFT`
- Creates campaign steps (subject, body, delay)
- Adds recipients as `CampaignRecipient` records with:
  - `state: "PENDING"`
  - `nextEligibleAt: now` (immediate)
- Creates initial campaign stats

**Response**: Returns campaign object with ID

---

## Step 2: Activate Campaign

**Location**: Frontend calls `api.campaigns.activate(campaignId)`

**What happens:**
- Frontend sends POST to `/api/email/campaigns/{id}/activate`
- Backend (`campaign.controller.ts`):
  - Changes campaign status from `DRAFT` → `ACTIVE`
  - **Queues immediate job** to `campaignQueue` with priority 10

**Queue Job Details**:
```typescript
await campaignQueue.add(
  "process-campaigns",
  { campaignId },
  { priority: 10, delay: 0 }  // Immediate + high priority
);
```

This ensures emails start sending right away, not waiting for the hourly schedule.

---

## Step 3: Worker Processes Campaign

**Location**: `src/email/queue/workers/campaign.worker.ts`

**How it works**:

1. **Runs on schedule** (every hour via cron: `0 * * * *`)
2. **Also runs** when activated (immediate queue job)

**Processing Steps**:

### 3a. Find Due Recipients
```sql
WHERE state = "PENDING"
  AND nextEligibleAt <= NOW
  AND campaign.status = "ACTIVE"
LIMIT 100
```

### 3b. For Each Recipient:
1. Check if all steps already sent
   - If yes → mark as `SENT`
   - If no → find next step to send

2. Check suppression list
   - If suppressed → mark as `STOPPED`

3. Prepare email with tracking
   - Injects tracking pixel (open tracking)
   - Injects unsubscribe link
   - Uses correct email provider (Gmail/SES)

4. Send email
   - Calls `sendEmail()` service
   - Handles both Gmail and SES providers

5. Log the step
   - Creates `CampaignStepLog` record

6. Schedule next step (if exists)
   - Calculates `nextEligibleAt = now + delayHours`
   - Updates recipient state back to `PENDING`

7. Update campaign stats
   - Increments `sentCount`

---

## Data Flow Example

### Campaign with 2 Steps (72-hour delay between)

**Step 1**: Subject: "Hello", Body: "Welcome", Delay: 0 hours
**Step 2**: Subject: "Follow up", Body: "Check this out", Delay: 72 hours

### Timeline:

```
Day 1, 10:00 AM
├─ Campaign created (DRAFT)
├─ Recipients added (state: PENDING, nextEligibleAt: 10:00 AM)
└─ Campaign activated (status: ACTIVE) → Immediate queue job

Day 1, 10:05 AM
├─ Worker runs
├─ Sends Step 1 to all recipients
├─ Creates CampaignStepLog (stepOrder: 1)
├─ Updates nextEligibleAt = Day 4, 10:05 AM (now + 72h)
└─ Recipient state remains PENDING

Day 4, 10:05 AM
├─ Worker runs (hourly schedule)
├─ Finds recipients due (nextEligibleAt <= now)
├─ Sends Step 2 to all recipients
├─ Creates CampaignStepLog (stepOrder: 2)
├─ No next step exists → nextEligibleAt = null
└─ Updates recipient state = SENT (all steps done)
```

---

## API Endpoints

### 1. Create Campaign
```
POST /api/email/campaigns
Content-Type: application/json

{
  "emailAccountId": "acc_123",
  "name": "Welcome Series",
  "steps": [
    { "subject": "Welcome", "body": "<html>...", "delayHours": 0 },
    { "subject": "Follow Up", "body": "<html>...", "delayHours": 72 }
  ],
  "contactIds": ["contact_1", "contact_2"],
  "scheduledAt": null
}

Response:
{
  "campaign": {
    "id": "camp_123",
    "status": "DRAFT",
    "steps": [...],
    "stats": { "sentCount": 0 }
  }
}
```

### 2. Activate Campaign
```
POST /api/email/campaigns/{campaignId}/activate

Response:
{ "success": true }
```

### 3. Pause Campaign
```
POST /api/email/campaigns/{campaignId}/pause

Response:
{ "success": true }
```

---

## Frontend Integration

### CampaignActions Component
- Shows validation checklist (name, subject, body, recipients, sender)
- Three send modes:
  - **Send Now** → Activates immediately
  - **Schedule** → Sets `scheduledAt` timestamp
  - **Save Draft** → Saves without activating

### Flow in page.tsx
```typescript
const handleSendCampaign = async (campaignData) => {
  // 1. Create campaign
  const response = await api.campaigns.create({...});
  const campaignId = response.campaign.id;

  // 2. Activate campaign (triggers worker)
  await api.campaigns.activate(campaignId);

  // 3. Show success
  alert("Campaign sent successfully!");
};
```

---

## Worker Architecture

### Bull MQ Setup
- **Queue**: `campaignQueue`
- **Redis**: Persistent job storage
- **Connection**: `redis` client from `src/lib/redis`

### Job Configuration
```typescript
defaultJobOptions: {
  attempts: 3,
  backoff: { type: "exponential", delay: 5000 },
  removeOnComplete: 100,
  removeOnFail: 200,
}
```

### Recurring Job
```typescript
export async function scheduleCampaignJob() {
  await campaignQueue.add(
    "process-campaigns",
    {},
    { repeat: { pattern: "0 * * * *" } }  // Every hour
  );
}
```

---

## Key Features

✅ **Multi-step campaigns** - Support for sequences with delays
✅ **Immediate execution** - High-priority queue job when activated
✅ **Hourly backup** - Cron job ensures no campaigns slip through
✅ **Tracking injection** - Automatic open/click tracking
✅ **Suppression list** - Respects bounces and unsubscribes
✅ **Rate limiting** - 72ms delay between sends (SES courtesy)
✅ **Provider support** - Gmail and SES both supported
✅ **Per-recipient tracking** - Each recipient gets own tracking token
✅ **Campaign stats** - Real-time sent count updates

---

## Error Handling

### Campaign Creation Errors
- Invalid email account → HTTP 400
- Missing required fields → HTTP 400
- Insufficient contact data → HTTP 400

### Activation Errors
- Campaign not found → HTTP 404
- Campaign already completed → HTTP 400

### Worker Processing
- Email send failure → Logs error, continues with next recipient
- Database errors → Caught and logged
- Retry logic → Built into Bull MQ (3 attempts)

---

## Status Transitions

```
DRAFT → (activate) → ACTIVE
        ↓                ↓
    (all sent)     (pause)
        ↓                ↓
    COMPLETED ← PAUSED ← (activate)
```

---

## Database Schema

### Campaign
- `id`: Primary key
- `userId`: Owner
- `emailAccountId`: Sender account
- `name`: Campaign name
- `status`: DRAFT | ACTIVE | PAUSED | COMPLETED
- `scheduledAt`: Optional schedule time
- `createdAt`, `updatedAt`

### CampaignRecipient
- `id`: Primary key
- `campaignId`: FK to Campaign
- `contactId`: FK to Contact
- `state`: PENDING | SENT | STOPPED
- `nextEligibleAt`: When next step is due
- `lastSentAt`: Last email send time
- `stoppedAt`: When marked as stopped

### CampaignStep
- `id`: Primary key
- `campaignId`: FK to Campaign
- `stepOrder`: 1, 2, 3...
- `subject`: Email subject
- `body`: Email HTML body
- `delayHours`: Hours to wait before sending

### CampaignStepLog
- `id`: Primary key
- `campaignId`: FK to Campaign
- `contactId`: FK to Contact
- `stepOrder`: Which step was sent
- `createdAt`: When sent

### CampaignStats
- `campaignId`: FK to Campaign
- `sentCount`: Total emails sent
- `openCount`: Total opens
- `clickCount`: Total clicks

---

## Testing the Flow

1. **Create Campaign**:
   ```bash
   curl -X POST http://localhost:4000/api/email/campaigns \
     -H "Content-Type: application/json" \
     -d '{...campaign data...}'
   ```

2. **Verify Status is DRAFT**:
   ```bash
   curl http://localhost:4000/api/email/campaigns/{id}
   ```

3. **Activate Campaign**:
   ```bash
   curl -X POST http://localhost:4000/api/email/campaigns/{id}/activate
   ```

4. **Check Job in Redis**:
   ```bash
   redis-cli
   > KEYS campaignQueue:*
   > HGETALL campaignQueue:{jobId}
   ```

5. **Monitor Worker Logs**:
   ```
   [Campaign] Hourly campaign drip job scheduled
   [Campaign] Drip tick completed
   ```

---

## Requirements to Run

- ✅ Redis instance (for Bull MQ)
- ✅ Workers process running (`npm run workers`)
- ✅ Email sending service (`sendEmail()`)
- ✅ Email account verified and active
- ✅ Contacts with ACTIVE status
- ✅ Campaign recipients created before activation

---

## Summary

The campaign system is **fully operational** with:
1. Campaign creation and step management ✅
2. Recipient management with state tracking ✅
3. Worker queue with immediate and scheduled execution ✅
4. Email sending with provider support (Gmail/SES) ✅
5. Tracking injection and stats collection ✅
6. Error handling and retry logic ✅

**Next steps**: Test end-to-end with real email account and monitor worker logs.
