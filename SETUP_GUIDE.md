# Complete Setup Guide - Google Sheets ERP Helpdesk

## Prerequisites

- Google Account
- Basic familiarity with Google Sheets and Google Forms
- Access to Google Drive

---

## Step 1: Access the Google Form

**Form Link:** https://forms.gle

This form is already set up with the correct fields:
- Timestamp (auto)
- Ticket ID (assigned by the script in the response sheet)
- Select Your Store
- Your Name
- Your Contact No.
- Category
- Issue Details
- Priority
- Store Remarks

**Submitters can fill out and submit the form directly using the above link.**

---

## Step 2: Set Up the Google Sheet

### 2.1 Create or Use Your Google Sheet

1. Go to [Google Drive](https://drive.google.com)
2. Create or open the spreadsheet used by the Apps Script project
3. **Copy the Spreadsheet ID** from URL:
   - URL: `https://docs.google.com/spreadsheets/d/{SPREADSHEET_ID}/edit`
   - Save this ID for step 3

### 2.2 Create "Support Helpdesk" Sheet

1. Name the linked response sheet **"Support Helpdesk"** (the exact name expected by `onFormSubmit`)
2. Add these headers in row 1:

| Col | Header |
|-----|--------|
| A | Timestamp |
| B | Ticket ID |
| C | Select Your Store |
| D | Your Name |
| E | Your Contact No. |
| F | Category |
| G | Issue Details |
| H | Priority |
| I | Store Remarks |

### 2.3 Link Form to Sheet

1. Open the Google Form: https://forms.gle
2. Click **"Responses"** tab (top right)
3. Click **"Link to spreadsheet"** icon (📊)
4. Select your **"ERP Helpdesk"** spreadsheet
5. Select (or create) **"Support Helpdesk"** sheet
6. Click **"Create"**

**Now form responses will auto-populate in the sheet!** The script's submission trigger must be a spreadsheet form-submit trigger.

### 2.4 Create "Data" Sheet

1. Add a new sheet and name it **"Data"**
2. Add these headers in row 1:

| Col | Header | Notes |
|-----|--------|-------|
| A | Ticket ID | Not populated by the current `syncToDataSheet` function |
| B | Store Name | From form |
| C | Submitted At | From form |
| D | Date | Formula based on Column C |
| E | Staff Name | From form |
| F | Category | From form |
| G | Issue Details | From form, including store and support remarks |
| H | Priority | From form |
| I | Assigned To | Manual |
| J | Status | Dropdown: Pending/In Progress/Solved/Escalated |
| K-L | Reserved/manual fields | Optional |
| M | Store details note | Contact/remarks note; not a mail timestamp |
| Y | Solved At | Static timestamp set by `onEdit` when status becomes Solved |
| Z | Notification Sent | `SENT` after the resolution email succeeds |

### 2.5 Date Formula (Column D)

`syncToDataSheet` inserts this formula for each new row in Column D:
   ```
   =IF(C2="","",INT(C2))
   ```

### 2.6 Email tracking columns (Y and Z)

Do not install a formula in Column M. `time.gs` writes the solved timestamp to Column Y, and `StatusMonitor.gs` writes `SENT` to Column Z only after the resolution email succeeds. See [MAIL_COLUMN_FORMULA.md](./MAIL_COLUMN_FORMULA.md) for details.

---

## Step 3: Set Up Google Apps Script

### 3.1 Open Apps Script Editor

1. In your Google Sheet, go to **"Tools"** → **"Apps Script"**
2. This opens the Apps Script editor

### 3.2 Create Script Files

Copy all `.gs` files and `sidebar.html` from this repository into the Apps Script project, preserving the file names. In particular, `config.gs`, `OnFormSubmit.gs`, `StatusMonitor.gs`, `sidebar_logic.gs`, `time.gs`, and `warnings.gs` are required for the documented flows.

Set the spreadsheet ID placeholder in `OnFormSubmit.gs` and `StatusMonitor.gs`:
   ```javascript
   const spreadsheetId = "YOUR_SPREADSHEET_ID";
   ```
Update `STORE_EMAIL_MAP` in `config.gs` with the actual store names and email addresses, and replace generic support contact placeholders if needed.

### 3.3 Save and Deploy

1. Click **"Save"** (Ctrl+S)
2. You'll be prompted to authorize - click **"Authorize access"**
3. Select your Google Account
4. Click **"Allow"** for permissions

---

## Step 4: Set Up Triggers

### 4.1 Install Form Submission Trigger

1. Go to **"Triggers"** (left sidebar, clock icon)
2. Click **"+ Create new trigger"** (bottom right)
3. Configure:
   - **Function to execute**: `onFormSubmit`
   - **Deployment**: Head deployment
   - **Event source**: From spreadsheet
   - **Event type**: On form submit
   - **Failure notification**: Email immediately
4. Click **"Save"**

Create this installable trigger once. The linked form writes responses to the spreadsheet; the handler reads the spreadsheet event's row.

### 4.2 Install StatusMonitor Trigger (Every 30 min)

If existing rows are already solved and should not receive notifications, run `markExistingAsSent()` once before creating this trigger. Leave this step out if those rows should be notified.

1. Click **"+ Create new trigger"**
2. Configure:
   - **Function to execute**: `checkStatusAndNotify`
   - **Deployment**: Head deployment
   - **Event source**: Time-driven
   - **Type of time interval**: Minutes timer
   - **Interval**: Every 30 minutes
   - **Failure notification**: Email immediately
3. Click **"Save"**

### 4.3 Install Unassigned-Ticket Alert Trigger (Every hour)

1. Click **"+ Create new trigger"**
2. Configure:
   - **Function to execute**: `checkUnassignedAndNotify`
   - **Deployment**: Head deployment
   - **Event source**: Time-driven
   - **Type of time interval**: Hours timer
   - **Interval**: Every hour
   - **Failure notification**: Email immediately
3. Click **"Save"**

### 4.4 Enable edit handlers

`time.gs` defines `onEdit(e)`, a simple spreadsheet trigger; it runs automatically and should not be installed a second time. It records Column B entry dates and the Column Y solved timestamp.

To install header protection, run `setupDataHeaderProtection()` once from the Apps Script editor and authorize it. This function creates the separate `warningOnEdit` installable trigger and removes an existing trigger for that handler before recreating it.

---

## Step 5: Configure Email Settings

### 5.1 Update Store Email Map

In `config.gs`:

1. Find `STORE_EMAIL_MAP`
2. Replace placeholder addresses with actual store email addresses
3. Ensure store names match your form dropdown options

Example:
```javascript
const STORE_EMAIL_MAP = {
  "Store 01 - North": "store01@example.com",
  "Store 02 - South": "store02@example.com",
  // ... more stores
};
```

### 5.2 Update Support Contact

Replace the generic support contact in the email templates if required:
```javascript
"+91-00000-00000"
```

---

## Step 6: Add Custom Menu (Optional)

The dashboard adds a custom menu to your sheet.

When you open the sheet, you'll see:
- **"🔴 ERP Tools (3)"** - 3 unassigned pending tickets
- Click **"Open ERP Assistant"** to see the dashboard

---

## Step 7: Test the System

### 7.1 Test Form Submission

1. Open form: https://forms.gle
2. Fill out and submit a test response
3. Wait ~5 seconds, then refresh your sheet
4. Verify:
   - Row appears in "Support Helpdesk" sheet
   - Data synced to "Data" sheet
   - Column J starts as `Pending`
   - Column D contains the date derived from Column C
   - Confirmation email received (check spam)

### 7.2 Test Status Notification

1. In "Data" sheet, find your test row
2. Change Column J (Status) to **"Solved"**
3. Observe Column Y: a static timestamp is set when status changes to `Solved`
4. Wait for the next status-monitor run (within 30 minutes during its 10:00-20:00 operating window)
5. After a successful resolution email, Column Z should contain `SENT`
6. Verify resolution email received

### 7.3 Test Dashboard

1. Open your Google Sheet
2. Click **"ERP Tools"** (or the pending-count menu label) → **"Open ERP Assistant"**
3. Sidebar opens showing pending tickets
4. Click on store to navigate to that row

---

## Troubleshooting

### Form not submitting to sheet?
- Check form is linked to "Support Helpdesk" sheet
- Verify link is correct in Step 2.3
- Try linking again

### "Spreadsheet ID not found"
- Update the `spreadsheetId` in your scripts
- Verify the ID matches your actual sheet

### "Sheet 'Support Helpdesk' not found"
- Ensure the form response sheet is named exactly **"Support Helpdesk"** (case-sensitive)
- Rename if necessary

### Emails not sending?
- Check the relevant function's operating hours (status notifications run 10:00-20:00; unassigned alerts run 10:00-19:00)
- Verify email addresses in configuration
- Check Apps Script execution logs
- For resolution messages, verify Column J is `Solved`, Column Z is blank, and the store has a valid address in `STORE_EMAIL_MAP`

### Resolution notification not sent?
- Check that Column J is `Solved` and Column Z is blank
- Check that the store has a valid address in `STORE_EMAIL_MAP`
- `checkStatusAndNotify` runs every 30 minutes and only sends from 10:00 through 19:59 in the project timezone
- Check Apps Script execution logs and the remaining daily email quota

### Triggers not firing?
- Verify triggers are created in Apps Script
- Check execution logs for errors
- Ensure form is linked to sheet
- Verify function names match exactly

---

## Next Steps

✅ Setup is complete! Now:

1. Train staff to use the form: https://forms.gle
2. Monitor the "Data" sheet for incoming tickets
3. Update "Assigned To" and "Status" columns as needed
4. Watch Column Y record the solved timestamp and Column Z record successful notification
5. Monitor dashboard for pending tickets

For more information:
- [SHEET_SCHEMA.md](./SHEET_SCHEMA.md) - Data structure documentation
- [MAIL_COLUMN_FORMULA.md](./MAIL_COLUMN_FORMULA.md) - Email notification tracking columns
