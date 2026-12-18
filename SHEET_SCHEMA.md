# Sheet Schema Documentation - Updated for New Structure

## Overview

The helpdesk system uses these sheets:
1. **Support Helpdesk** - Direct form responses
2. **Data** - Master tracking and processing (including notification tracking in Columns Y-Z)

---

## Sheet 1: "Support Helpdesk"

This sheet stores direct Google Form submissions.

### Column Structure

| Col | Header | Type | Auto | Source |
|-----|--------|------|------|--------|
| A | Timestamp | DateTime | ✅ | Form (submission time) |
| B | Ticket ID | Text | ✅ | Assigned by `onFormSubmit` |
| C | Select Your Store | Text | ❌ | Form dropdown |
| D | Your Name | Text | ❌ | Form answer |
| E | Your Contact No. | Text | ❌ | Form answer |
| F | Category | Text | ❌ | Form answer |
| G | Issue Details | Text | ❌ | Form answer |
| H | Priority | Text | ❌ | Form answer |
| I | Store Remarks | Text | ❌ | Form answer |

### Example Data

```
A           | B   | C       | D        | E          | F      | G              | H         | I
2026-06-17  | 1   | Store 01 - North | Contact 1 | +91-00000-00000 | ORD001 | Printer broken | Technical | Not tested
2026-06-17  | 2   | Store 02 - South | Contact 2 | +91-00000-00000 | REQ002 | Login issues   | Software  | Urgent
```

### Auto-Fill Process

```
Google Form (https://forms.gle)
    ↓ (auto-submits when form is submitted)
Support Helpdesk Sheet
    ↓ (trigger processes)
OnFormSubmit() Function
    ├─→ Read from Support Helpdesk
    ├─→ Copy to Data Sheet
    ├─→ Send confirmation email
    └─→ Complete
```

---

## Sheet 2: "Data"

Master tracking sheet with processed ticket information.

### Column Structure

| Col | Header | Type | Auto | Manual | Notes |
|-----|--------|------|------|--------|-------|
| A | Ticket ID | Text | — | — | Not populated by `syncToDataSheet`; current sidebar code reads this column |
| B | Store Name | Text | ✅ | ❌ | From form |
| C | Submitted At | DateTime | ✅ | ❌ | From form |
| D | Date | Date | ✅ | ❌ | Formula based on Column C |
| E | Staff Name | Text | ✅ | ❌ | From form; contact number is stored as a cell note |
| F | Category | Text | ✅ | ❌ | From form |
| G | Issue Details | Text | ✅ | ❌ | Store issue/remarks and support remarks |
| H | Priority | Text | ✅ | ❌ | From form |
| I | Assigned To | Text | ❌ | ✅ | Manual |
| J | Status | Dropdown | ❌ | ✅ | Pending/In Progress/Solved/Escalated |
| K-L | Reserved/manual fields | Text | ❌ | ✅ | Optional |
| M | Store Details Note | Note | ✅ | ❌ | Script attaches contact/remarks as a cell note; not a timestamp |
| N-X | Reserved | — | — | — | No notification logic uses these columns |
| Y | Solved At | DateTime | ✅ | ❌ | Static timestamp set by `onEdit` when status becomes Solved |
| Z | Notification Sent | Text | ✅ | ❌ | `SENT` after resolution email succeeds; blank means not notified |

### Example Data

The script writes Columns B-H and J for each new row; A is not populated by the current sync function. Columns Y and Z are set later by edit and notification processing.

| A | B | C | D | E | F | G | H | I | J | Y | Z |
|---|---|---|---|---|---|---|---|---|---|---|---|
| *(blank)* | Store 01 - North | Submission time | Date | Contact 1 | Support | Ticket details | Normal | Manager | Solved | Solved timestamp | SENT |

---

## Special Formulas

### Column D - Date from Submission Timestamp

`syncToDataSheet` inserts this formula for each new row:
```javascript
=IF(C2="","",INT(C2))
```

### Columns Y and Z - Resolution Notification Tracking

There is no Mail timestamp formula in Column M. When Column J changes to `Solved`, the `onEdit` handler writes a static resolution timestamp to Column Y. `checkStatusAndNotify` scans Columns J and Z, groups unsent solved tickets by store, and marks the corresponding Column Z cells `SENT` only after the combined email succeeds.

See [MAIL_COLUMN_FORMULA.md](./MAIL_COLUMN_FORMULA.md) for the trigger flow and behavior.

---

## Data Flow & Processing

### Complete Ticket Lifecycle

**Day 1: Ticket Creation**

```
1. User submits form at: https://forms.gle

2. Form auto-populates Support Helpdesk sheet:
   A2: 2026-06-17 10:30 (timestamp)
   B2: 1 (auto ID)
   C2: Store 01 - North (selected)
   D2: Contact 1 (name)
   E2: +91-00000-00000 (phone)
   F2: ORD001 (order no.)
   G2: Printer broken (issue)
   H2: Technical (module)
   I2: Not tested yet (remarks)

3. OnFormSubmit trigger runs automatically:
   - Copies data to Data sheet row 2
   - B2: Store 01 - North
   - C2: 2026-06-17 10:30 (submitted at)
   - D2: Date derived from C2
   - E2: Contact 1
   - F2: ORD001
   - H2: Technical
   - J2: "Pending" (default status)
   - Y2: (empty until status becomes Solved)
   - Z2: (empty until notification email succeeds)

4. Confirmation email sent to the configured store address
```

**Day 2: Assignment**

```
Staff manually updates Data sheet:
   I2: "Manager" (Assigned To)
   J2: "In Progress" (Status changed)
   Y2: (empty, not yet solved)
```

**Day 3: Resolution**

```
Staff marks as resolved:
   J2: "Solved" (Status changed to solved - lowercase)
   Y2: Static timestamp written by `onEdit`

StatusMonitor trigger (every 30 minutes, 10:00-20:00 project time):
   - Scans Columns J and Z
   - Groups unsent solved tickets by store and sends one combined email per store
   - Writes SENT to Column Z after the email succeeds
   
   - Next run: Sees `SENT` in Z and skips the row
```

---

## Field Mapping: Form → Support Helpdesk → Data

### Processing Pipeline

| Google Form field | Support Helpdesk | Data sheet | Processing |
|---|---|---|---|
| Timestamp | A | C | Copied |
| Ticket ID | B | Embedded in G | Added to details text |
| Select Your Store | C | B | Copied |
| Staff Name | D | E | Copied |
| Contact Number | E | E cell note | Stored as a note |
| Category | F | F | Copied |
| Issue Details | G | G | Cleaned and formatted |
| Priority | H | H | Copied |
| Store Remarks | I | G text and M note | Included in details/note |

---

## Status Field (Column J) - Lifecycle

### Valid Status Values

| Status | Meaning | Email Triggered |
|--------|---------|------------------|
| Pending | New ticket, awaiting assignment | No |
| In Progress | Being worked on | No |
| Solved | Issue resolved, ready to notify | Yes, queued for status monitor |
| Escalated | Escalated for follow-up | No |

### Status Workflow

```
Ticket Created
    ↓
J2 = "Pending"
Y2 = empty; Z2 = empty
    ↓ (staff reviews)
    ↓
J2 = "In Progress"
Y2 = empty; Z2 = empty
    ↓ (issue resolved)
    ↓
J2 = "Solved" ← onEdit writes a timestamp to Y2
Y2 = 2026-06-17 14:30:00
Z2 = empty ← StatusMonitor considers this row unsent
    ↓ (email sent)
    ↓
Z2 = "SENT" ← written only after the email succeeds
```

### Case Sensitivity

- `onEdit` and `checkStatusAndNotify` compare status case-insensitively after trimming whitespace.
- `onEdit` clears the Column Y timestamp when status becomes `Pending`, `Escalated`, or blank.

---

## Email Notification Tracking (Columns Y and Z)

### How the Tracking Works

**When Status Changes to "Solved":**

```
1. onEdit writes a static timestamp to Column Y if it is empty.
2. checkStatusAndNotify finds rows whose Column J is Solved and Column Z is blank.
3. It groups eligible tickets by store and sends one combined email per store.
4. After a successful send, it writes SENT to Column Z for those rows.
```

**StatusMonitor Trigger Integration:**

```
Every 30 minutes, between 10:00 and 20:00 project time:
    ↓
Scan Columns J and Z for solved, unsent rows
    ↓
Group eligible rows by store and check email quota
    ↓
Send combined email per store; then mark successful rows SENT in Z
```

---

## Column Purposes Summary

### Information Columns (B-F)
- **B: Store Name** - Must match `STORE_EMAIL_MAP`
- **C: Submitted At** - Form submission time
- **D: Date** - Date formula derived from Column C
- **E: Staff Name** - Person who reported the issue
- **F: Category** - Ticket category

### Issue Columns (G-H)
- **G: Issue Details** - Issue text plus ticket ID and remarks
- **H: Priority** - Form priority

### Tracking Columns (I-L)
- **I: Assigned To** - Staff handling ticket
- **J: Status** - Current ticket state
- **K-L: Optional/manual tracking fields**
- **M: Store details note** - Context note, not notification state

### Notification Columns (Y-Z)
- **Y: Solved At** - Static timestamp recorded when status is set to Solved
- **Z: Notification Sent** - `SENT` after the resolution email succeeds

---

## Validation Rules

### Required Fields
- Column B (Store Name) - Must match `STORE_EMAIL_MAP`
- Column C (Submitted At) - Copied from the form
- Column J (Status) - Defaults to `Pending`

### Optional Fields
- Columns I, K, and L - Assignment and optional tracking fields

### Dropdown Values

**Column J (Status):**
- Pending
- In Progress
- Solved
- Escalated

---

## Performance & Optimization

### Processing
- `checkStatusAndNotify` reads only Columns J and Z to find unsent solved tickets.
- The sidebar reads only the needed columns for pending tickets.

### Optimization Tips
1. Archive solved and notified tickets according to your retention policy.
2. Keep the notification marker in Column Z intact to prevent duplicate emails.
3. Clear test/dummy rows regularly
4. Monitor trigger execution logs

---

## Extending the Schema

### To Add New Columns

1. Insert new column in Data sheet
2. Add header in row 1
3. (Optional) Update form to include new field
4. Update `OnFormSubmit.gs` to map field
5. Test with sample data

### Example: Add "Priority" Column

```javascript
// In OnFormSubmit.gs, after line 225:
const priority = sourceValues[6];  // From form
dataSheet.getRange(targetRow, 14).setValue(priority);  // Column N
```

---

## Backup & Recovery

### Critical Data
- **Support Helpdesk**: Form auto-saves, cannot be lost
- **Data**: Master tracking - MUST backup regularly
- **Archive**: Old tickets - backup monthly

### Backup Process

1. **Monthly**: Download Data sheet as CSV
2. **Store**: Save to Google Drive backup folder
3. **Keep**: Last 3 months of backups
4. **Document**: Any manual data corrections

---

## Related Documentation

- [SETUP_GUIDE.md](./SETUP_GUIDE.md) - How to set up
- [MAIL_COLUMN_FORMULA.md](./MAIL_COLUMN_FORMULA.md) - Notification tracking details
- Form: https://forms.gle
