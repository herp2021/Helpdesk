/**
 * Monitors the "Data" sheet for "Solved" status in Column J.
 * Groups multiple unsent "Solved" tickets for the same store into ONE email,
 * then marks all included rows as "SENT" in Column Z.
 *
 * OFFICE HOURS LOGIC:
 * Only sends emails between 10:00 AM and 8:00 PM (Project Timezone).
 *
 * SETUP INSTRUCTIONS:
 * 1. Run 'markExistingAsSent' ONCE if starting fresh on an existing sheet.
 * 2. Go to Triggers (Clock icon on the left).
 * 3. Add a trigger for 'checkStatusAndNotify' -> Time-driven -> Every 30 minutes.
 */
function checkStatusAndNotify() {
  // --- OFFICE HOURS CHECK ---
  const now = new Date();
  const currentHour = now.getHours();
  const startHour = 10; // 10 AM
  const endHour = 20;   // 8 PM

  if (currentHour < startHour || currentHour >= endHour) {
    console.log("Outside of office hours (" + currentHour + ":00). Skipping status check.");
    return;
  }

  // Prevent overlapping trigger runs from sending duplicate emails
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    console.warn("Another instance is currently running. Skipping.");
    return;
  }

  try {
    const spreadsheetId = "1oHeb_Vm2MyGo3h-pkRW9eTnd7IvgHlnmCctb-gJdPoI";
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const dataSheet = ss.getSheetByName("Data");

    if (!dataSheet) {
      console.error("Sheet 'Data' not found.");
      return;
    }

    // Column Settings
    const storeColumn = 2;     // Column B
    const issueColumn = 7;     // Column G
    const statusColumn = 10;   // Column J
    const notifiedColumn = 26; // Column Z

    const lastRow = dataSheet.getLastRow();
    if (lastRow < 2) return;

    const numRows = lastRow - 1;

    // 1. Read ONLY Column J (Status) and Column Z (Notified) for fast scanning
    const statuses = dataSheet.getRange(2, statusColumn, numRows, 1).getValues();
    const notified = dataSheet.getRange(2, notifiedColumn, numRows, 1).getValues();

    const rowsToProcess = [];
    for (let i = 0; i < numRows; i++) {
      const status = String(statuses[i][0] || "").trim().toLowerCase();
      const alreadyNotified = String(notified[i][0] || "").trim();

      if (status === "solved" && !alreadyNotified) {
        rowsToProcess.push(i + 2); // Actual sheet row number
      }
    }

    if (rowsToProcess.length === 0) {
      console.log("No new Solved rows to notify.");
      return;
    }

    // 2. Group unsent Solved tickets by Store Name
    const groupedByStore = {};
    rowsToProcess.forEach(rowNum => {
      const storeName = String(dataSheet.getRange(rowNum, storeColumn).getValue() || "").trim();
      const issueDescription = String(dataSheet.getRange(rowNum, issueColumn).getValue() || "").trim();
      const email = STORE_EMAIL_MAP[storeName];

      if (!email || !email.includes("@")) {
        console.warn("Row " + rowNum + ": No valid email found in STORE_EMAIL_MAP for '" + storeName + "'");
        return;
      }

      if (!groupedByStore[storeName]) {
        groupedByStore[storeName] = {
          email: email,
          tickets: []
        };
      }

      groupedByStore[storeName].tickets.push({
        rowNum: rowNum,
        description: issueDescription
      });
    });

    // 3. Check remaining daily quota before sending
    let remainingQuota = MailApp.getRemainingDailyQuota();
    const storeNames = Object.keys(groupedByStore);

    if (remainingQuota <= 0) {
      console.warn("Daily email quota exhausted. Skipping " + storeNames.length + " store notification(s).");
      return;
    }

    // 4. Send ONE combined email per store
    for (let s = 0; s < storeNames.length; s++) {
      if (remainingQuota <= 0) {
        console.warn("Quota reached mid-run. Remaining stores will be sent after reset.");
        break;
      }

      const storeName = storeNames[s];
      const group = groupedByStore[storeName];
      const ticketCount = group.tickets.length;

      const subject = ticketCount === 1
        ? "Update: Your Issue has been Solved - " + storeName
        : "Update: " + ticketCount + " Issues have been Solved - " + storeName;

      let plainDetails = "";
      let htmlDetails = "";

      group.tickets.forEach((ticket, idx) => {
        const label = ticketCount > 1 ? `ISSUE #${idx + 1}` : "ISSUE DETAILS";

        plainDetails +=
          `##### ${label} #####\n` +
          `Description: ${ticket.description}\n` +
          `Status: Solved\n\n`;

        htmlDetails +=
          `<div style='margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e0e0e0;'>` +
            `<span style='color: red; font-weight: bold;'>###### ${label} ######</span><br>` +
            `Description:<br>${formatIssueDescriptionHtml(ticket.description)}<br><br>` +
            `Status: <span style='color: green; font-weight: bold;'>Solved</span>` +
          `</div>`;
      });

      const introLine = ticketCount === 1
        ? "We are pleased to inform you that your reported issue has been marked as SOLVED."
        : `We are pleased to inform you that ${ticketCount} of your reported issues have been marked as SOLVED.`;

      try {
        MailApp.sendEmail({
          to: group.email,
          subject: subject,
          body: "Hello " + storeName + " Team,\n\n" +
                introLine + "\n\n" +
                plainDetails +
                "If you require further assistance regarding these matters, please feel free to contact us.\n\n" +
                "Thanks & Regards\n" +
                "Team ERP\n" +
                "033 4041 5091 | 033 4530 4358",
          htmlBody: "Hello " + storeName + " Team,<br><br>" +
                    introLine + "<br><br>" +
                    htmlDetails +
                    "If you require further assistance regarding these matters, please feel free to contact us.<br><br>" +
                    "Thanks & Regards<br>" +
                    "Team ERP<br>" +
                    "033 4041 5091 | 033 4530 4358"
        });

        // Mark ALL rows for this store as SENT in Column Z
        group.tickets.forEach(ticket => {
          dataSheet.getRange(ticket.rowNum, notifiedColumn).setValue("SENT");
        });

        SpreadsheetApp.flush();
        remainingQuota--;

        console.log(
          "Sent 1 combined email (" + ticketCount + " ticket(s)) to " + storeName +
          " (Quota left: " + remainingQuota + ")"
        );
      } catch (err) {
        console.error("Failed to send email to " + storeName + ": " + err);
      }
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * Formats the issue description for HTML email, isolating and highlighting
 * the ERP TEAM REMARKS section (supports both "-" and "•" prefixes).
 */
function formatIssueDescriptionHtml(text) {
  const escapeHtml = (str) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\r?\n/g, "<br>");

  // Matches "- ERP TEAM REMARKS:" or "• ERP TEAM REMARKS:" (case-insensitive)
  const remarksRegex = /(?:[\^\-\s]*\r?\n)?\s*[\-\•]\s*ERP TEAM REMARKS\s*:\s*/i;
  const match = text.match(remarksRegex);

  if (!match) {
    return escapeHtml(text);
  }

  const splitIndex = match.index;
  const storePart = text
    .slice(0, splitIndex)
    .replace(/\r?\n\s*\^+\s*$/, "")
    .trim();
  const erpRemarkText = text.slice(splitIndex + match[0].length).trim();

  return (
    "<div style='color: #333333; margin-top: 4px;'>" +
      escapeHtml(storePart) +
    "</div>" +
    "<div style='margin-top: 12px; padding: 10px 12px; background-color: #fff3cd; border-left: 4px solid #d93025; color: #111111;'>" +
      "<strong style='color: #d93025; font-size: 14px;'>ERP TEAM REMARKS:</strong><br>" +
      "<span style='font-weight: bold; font-size: 14px;'>" + escapeHtml(erpRemarkText) + "</span>" +
    "</div>"
  );
}

/**
 * RUN THIS ONCE: Marks all current "Solved" rows as "SENT" in Column Z
 */
function markExistingAsSent() {
  const spreadsheetId = "1oHeb_Vm2MyGo3h-pkRW9eTnd7IvgHlnmCctb-gJdPoI";
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const dataSheet = ss.getSheetByName("Data");
  const lastRow = dataSheet.getLastRow();
  if (lastRow < 2) return;

  const statusColumn = 10;   // J
  const notifiedColumn = 26; // Z

  const statuses = dataSheet.getRange(2, statusColumn, lastRow - 1, 1).getValues();
  const notifiedValues = statuses.map(row =>
    [String(row[0] || "").trim().toLowerCase() === "solved" ? "SENT" : ""]
  );

  dataSheet.getRange(2, notifiedColumn, notifiedValues.length, 1).setValues(notifiedValues);
  SpreadsheetApp.flush();
  console.log("All existing Solved rows marked as SENT in Column Z.");
}