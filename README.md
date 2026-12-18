# Google Sheet ERP Helpdesk System

🏥 A complete helpdesk ticketing system built entirely within Google Sheets and Google Forms.

## Features

✅ **Form Submission Handler** - Automatically processes helpdesk form submissions  
✅ **Ticket Generation** - Auto-generates unique ticket IDs  
✅ **Email Notifications** - Sends confirmation and resolution emails to stores  
✅ **Status Monitoring** - Tracks ticket status and notifies stores when issues are resolved  
✅ **Time-Based Triggers** - Office hours-aware automated processes  
✅ **Data Sync** - Automatically copies form data to tracking sheet  
✅ **Sidebar Dashboard** - Visual pending analysis interface  
✅ **Resolution Tracking** - Column Y records solved time; Column Z prevents duplicate notifications  

## Quick Start

### 📚 Documentation
1. **[Setup Guide](./SETUP_GUIDE.md)** - Complete step-by-step setup instructions
2. **[Sheet Schema](./SHEET_SCHEMA.md)** - Database structure and field mappings
3. **[Email Tracking](./MAIL_COLUMN_FORMULA.md)** - Resolution notification tracking

## Sheet Structure

### Form Sheet: "Support Helpdesk"
Columns: Timestamp | Ticket ID | Store | Your Name | Contact No. | Category | Issue Details | Priority | Store Remarks

### Tracking Sheet: "Data"
Columns: Ticket ID (currently not populated by sync) | Store | Submitted At | Date | Staff Name | Category | Issue Details | Priority | Assigned To | Status | ... | Solved At (Y) | Notification Sent (Z)

**Special Columns:**
- **Column Y (Solved At)**: Static timestamp written by the `onEdit` handler when status becomes Solved
- **Column Z (Notification Sent)**: Set to `SENT` after the resolution email succeeds
- **Column M**: Holds a context note; it is not used as a mail timestamp

## Files Overview

| File | Purpose |
|------|----------|
| `OnFormSubmit.gs` | Main trigger for form submissions - generates tickets and syncs data |
| `StatusMonitor.gs` | Time-based trigger - monitors solved tickets and sends notifications |
| `sidebar_logic.gs` | Dashboard backend - provides pending analysis data |
| `sidebar.html` | Dashboard UI - interactive pending tickets interface |
| `time.gs` | OnEdit trigger - handles manual data entry timestamps |

## Architecture

```
Google Form 
    ↓
    ├─→ OnFormSubmit Trigger
    │   ├─→ Processes "Support Helpdesk" response row
    │   ├─→ Process and copy to "Data" sheet
    │   ├─→ Send Confirmation Email
    │   └─→ Add to tracking
    ↓
Support Helpdesk Sheet (Form Responses)
    ↓
Data Sheet (Master Tracking)
    ├─→ Column Y: Solved timestamp from onEdit
    ├─→ Column Z: Notification sent marker
    ↓
    ├─→ StatusMonitor Trigger (Every 30 min)
    │   ├─→ Select Solved rows with blank Z
    │   ├─→ Group tickets by store
    │   └─→ Send combined resolution emails and mark Z as SENT
    ↓
Sidebar Dashboard
    ├─→ Pending Count
    ├─→ Assigned by Person
    └─→ Unassigned Tickets
```

## Column Details

### Data Sheet - Key Columns

| Column | Name | Type | Purpose | Formula/Auto |
|--------|------|------|---------|---------------|
| A | Ticket ID | Text | Not populated by current sync function |
| B | Store Name | Text | Copied from form |
| C | Submitted At | DateTime | Copied from form |
| D | Date | Date | Formula based on Column C |
| E | Staff Name | Text | Copied from form |
| F | Category | Text | Copied from form |
| G | Issue Details | Text | Form details and remarks |
| H | Priority | Text | Copied from form |
| I | Assigned To | Text | Manual |
| J | Status | Dropdown | Pending/In Progress/Solved/Escalated |
| M | Store Details Note | Note | Context note, not notification state |
| Y | Solved At | DateTime | Static timestamp set when status changes to Solved |
| Z | Notification Sent | Text | `SENT` after a successful resolution email |

There is no email timestamp formula. The status monitor checks J and Z, groups eligible rows by store, and marks successful notification rows `SENT` in Z.

## Office Hours

- **Resolution Notifications**: 10:00 AM - 8:00 PM (project timezone)
- **Unassigned Alerts**: 10:00 AM - 7:00 PM
- **Manual Edits**: Anytime; Column B and solved-status edits are timestamped

## Configuration

Before deploying, update these values in your scripts:

- **Spreadsheet ID**: Update to your Sheet ID
- **Sheet Names**: Use `Support Helpdesk` and `Data`
- **Email Recipients**: Update store email mapping
- **Phone Numbers**: Update contact information
- **Form Link**: https://forms.gle/

Store addresses are configured in `config.gs` using `STORE_EMAIL_MAP`.

## Troubleshooting

**Tickets not generating?**
- Check that the form is linked to "Support Helpdesk" sheet
- Verify the onFormSubmit trigger is enabled
- Check Apps Script execution logs

**Emails not sending?**
- Verify email addresses are correctly configured
- Check the configured office hours for the relevant notification function
- Review Apps Script error logs

**Resolution notification not sent?**
- Check Column J is `Solved`, Column Z is blank, and `STORE_EMAIL_MAP` contains a valid address
- Check the 10:00-20:00 project-time operating window and Apps Script execution logs

**Dashboard not updating?**
- Ensure sidebar.html and sidebar_logic.gs are in sync
- Clear browser cache and refresh
- Check that the Data sheet exists and has data

## Support

For issues or questions, refer to:
- [SETUP_GUIDE.md](./SETUP_GUIDE.md) for installation help
- [SHEET_SCHEMA.md](./SHEET_SCHEMA.md) for data structure questions
- Form: https://forms.gle

## License

Unlicense - See LICENSE file for details
