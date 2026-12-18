/**
 * Scans Gmail for replies matching ONLY Pending tickets (Column J = "Pending").
 * Operates strictly between 10:00 AM and 10:00 PM.
 * Walks backwards to find the latest STORE reply (ignoring internal/team emails),
 * avoids overwriting with blanks, and skips threads already synced.
 */
function syncStoreReplies() {
  // 1. TIME WINDOW CHECK: 10 AM - 10 PM
  const currentHour = Number(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "HH"));
  if (currentHour < 10 || currentHour >= 22) {
    return;
  }

  // --- ADD ALL YOUR INTERNAL / TEAM / SHARED EMAILS HERE (lowercase) ---
  const INTERNAL_EMAILS = [
    "him.erphelp@gmail.com",
    "him.stockerp@gmail.com",
    "erphimalaya@gmail.com"
    // Add your other 2 shared account emails below, e.g.:
    // "shared1@gmail.com",
    // "shared2@gmail.com"
  ];

  // Also include the currently executing account just in case
  const activeEmail = (Session.getActiveUser().getEmail() || "").toLowerCase();
  if (activeEmail && !INTERNAL_EMAILS.includes(activeEmail)) {
    INTERNAL_EMAILS.push(activeEmail);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("Data");
  if (!dataSheet) return;

  const lastRow = dataSheet.getLastRow();
  if (lastRow < 2) return;

  // Column numbers (1-based)
  const TICKET_COL = 1;       // Col A: Ticket ID
  const NOTE_COL = 7;         // Col G: Note Target Column
  const STATUS_COL = 10;      // Col J: Status (Pending check)
  const REPLY_COL = 15;       // Col O: Store Reply Text Target Column

  // 2. FAST SCAN: Read ONLY Column J to find "Pending" rows
  const statuses = dataSheet.getRange(2, STATUS_COL, lastRow - 1, 1).getValues();
  const pendingRows = [];

  for (let i = 0; i < statuses.length; i++) {
    const status = String(statuses[i][0] || "").trim().toLowerCase();
    if (status === "pending") {
      pendingRows.push(i + 2); // Actual sheet row number
    }
  }

  if (pendingRows.length === 0) return;

  // 3. Process ONLY the pending rows
  pendingRows.forEach(rowNum => {
    const ticketID = String(dataSheet.getRange(rowNum, TICKET_COL).getValue() || "").trim();
    if (!ticketID) return;

    const existingReply = String(dataSheet.getRange(rowNum, REPLY_COL).getValue() || "").trim();
    const threads = GmailApp.search(`subject:"${ticketID}"`);

    let latestStoreMsg = null;

    // Search all matching threads and walk BACKWARDS to find the newest non-internal message
    for (let t = 0; t < threads.length; t++) {
      const messages = threads[t].getMessages();
      for (let m = messages.length - 1; m >= 0; m--) {
        const msg = messages[m];
        const sender = (msg.getFrom() || "").toLowerCase();
        const isInternal = INTERNAL_EMAILS.some(email => email && sender.includes(email));

        if (!isInternal) {
          if (!latestStoreMsg || msg.getDate() > latestStoreMsg.getDate()) {
            latestStoreMsg = msg;
          }
          break; // Found the newest store message in this thread
        }
      }
    }

    if (!latestStoreMsg) return;

    const replyDate = Utilities.formatDate(latestStoreMsg.getDate(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm");

    // Skip if Column O already has this exact timestamp (prevents unnecessary re-writes)
    if (existingReply.startsWith(`[${replyDate}]`)) return;

    // 4. Clean quoted thread history (with fallback so it's never blank)
    const rawBody = (latestStoreMsg.getPlainBody() || "").trim();
    const splitParts = rawBody.split(/-----Original Message-----|From:\s*.*@.*|On\s+.*wrote:|On\s+.*<.*@.*>/i);
    let replyClean = (splitParts[0] || "").trim();

    // If stripping left it empty, fall back to the first 500 chars of raw text
    if (!replyClean && rawBody) {
      replyClean = rawBody.substring(0, 500).trim();
    }

    let replySnippet = replyClean.substring(0, 1500).trim();

    // Append attachment filenames if present
    const attachments = latestStoreMsg.getAttachments();
    if (attachments.length > 0) {
      const fileNames = attachments.map(att => att.getName()).join(", ");
      replySnippet = replySnippet
        ? `${replySnippet} | [Attachments: ${fileNames}]`
        : `[Image/Attachment Only: ${fileNames}]`;
    }

    // Final safety check: never write a blank message over valid data
    if (!replySnippet) return;

    const formattedReply = `[${replyDate}] ${replySnippet}`;

    dataSheet.getRange(rowNum, REPLY_COL).setValue(formattedReply);
    dataSheet.getRange(rowNum, NOTE_COL).setNote(`Reply received on ${replyDate}. Check Column O.`);
  });
}