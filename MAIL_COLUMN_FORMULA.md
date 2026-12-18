# Resolution Email Tracking

## Overview

The current scripts do not use a formula in Column M to track email timestamps. Resolution tracking is split between two fields:

| Column | Name | Purpose |
|---|---|---|
| J | Status | `Solved` makes a ticket eligible for a resolution notification |
| Y | Solved At | Static timestamp written by the spreadsheet `onEdit` handler |
| Z | Notification Sent | `SENT` marker written after the resolution email succeeds |

Column M is not a mail timestamp column. `OnFormSubmit.gs` attaches a note with store issue/remarks context to M; it does not write a timestamp there.

## How it works

1. A user changes a row's Column J status to `Solved`.
2. The simple `onEdit(e)` handler in `time.gs` stores the time in Column Y, but only if Y is empty.
3. The time-driven `checkStatusAndNotify` function reads Columns J and Z and selects rows where the status is `Solved` and Z is blank.
4. It groups selected tickets by store and sends one combined message per store, subject to the daily email quota.
5. After a group's email succeeds, it writes `SENT` to Column Z for each row in that group. Failed sends are not marked sent, so a later run can retry.
6. Later runs skip rows with a non-empty Z marker.

The monitor runs every 30 minutes when its installable trigger is configured. It only sends between 10:00 and 20:00 in the Apps Script project's timezone.

## Status edit behavior

The `onEdit(e)` handler in `time.gs`:

- Writes a static date/time to Y when J is changed to `Solved`, if Y is blank.
- Clears Y when J is changed to `Pending`, `Escalated`, or blank.
- Leaves Y unchanged for other status values.

The comparison ignores capitalization and surrounding whitespace.

## Initial setup and existing rows

- Do not add a formula to M for email tracking.
- Ensure Column Y is available for solved timestamps and Column Z for notification markers.
- If existing solved tickets should not receive a new notification, run `markExistingAsSent()` once before enabling the status-monitor trigger. It marks currently solved rows as `SENT` in Z.
- If existing solved tickets should be notified, do not run `markExistingAsSent()`; leave their Z cells blank.

## Trigger setup

Create one installable time-driven trigger for `checkStatusAndNotify`:

- Event source: **Time-driven**
- Timer: **Minutes timer**
- Interval: **Every 30 minutes**

`onEdit(e)` in `time.gs` is a simple trigger and runs automatically for spreadsheet edits; do not install a second trigger for it.

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for all trigger setup steps and [SHEET_SCHEMA.md](./SHEET_SCHEMA.md) for the sheet layout.
