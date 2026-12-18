/**
 * Creates a custom menu in Google Sheets when the spreadsheet opens.
 */
function onOpen() {
  updateCustomMenu();
}

function updateCustomMenu() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;

    const ui = SpreadsheetApp.getUi();
    let unassignedCount = 0;
    
    // Fetch pending analysis from the Data sheet
    const analysis = getSidebarAnalysis();
    unassignedCount = (analysis && analysis.unassigned) ? analysis.unassigned.length : 0;

    const menuTitle = unassignedCount > 0 ? `🔴 ERP Tools (${unassignedCount})` : 'ERP Tools';
    
    // BUILD AND ATTACH MENU TO UI
    ui.createMenu(menuTitle)
      .addItem('Open ERP Assistant', 'showSidebar')
      .addToUi();
      
    // SHOW TOAST NOTIFICATION
    if (unassignedCount > 0) {
      ss.toast(
        `Found ${unassignedCount} unassigned pending orders.`, 
        "Pending Tasks Alert",
        5
      );
    }
  } catch (e) {
    // Gracefully handle background trigger context where getUi is unavailable
    if (e.message.indexOf("Cannot call SpreadsheetApp.getUi()") === -1) {
      console.warn("Menu update skipped: " + e.message);
    }
  }
}

/**
 * Loads all initial sidebar state in a single call.
 */
function getInitialSidebarBundle() {
  return {
    analysis: getSidebarAnalysis(),
    stores: getStoreList(),
    tickets: getPendingTicketDetails(),
    remainingQuota: MailApp.getRemainingDailyQuota(),
    ccSuggestions: (typeof CC_CONTACT_SUGGESTIONS !== 'undefined') ? CC_CONTACT_SUGGESTIONS : []
  };
}

function getRemainingEmailQuota() {
  return MailApp.getRemainingDailyQuota();
}

/**
 * Set this on an Hourly Time-Driven Trigger in Apps Script.
 * Runs 10 AM - 7 PM and emails the team if unassigned tasks are found.
 */
function checkUnassignedAndNotify() {
  const now = new Date();
  const hour = now.getHours();
  
  // Office hours check (10 AM to 7 PM)
  if (hour < 10 || hour >= 19) return;

  const analysis = getSidebarAnalysis();
  const unassignedCount = (analysis && analysis.unassigned) ? analysis.unassigned.length : 0;

  // Only take action if there are tickets waiting for assignment
  if (unassignedCount > 0) {
    MailApp.sendEmail({
      to: "erphimalaya@gmail.com",
      subject: `[Alert] ${unassignedCount} Unassigned Pending Tasks in ERP Sheet`,
      body: `Hello Team,\n\nThere are currently ${unassignedCount} unassigned pending tasks in the Data sheet.\n\nPlease assign them as soon as possible.\n\nRows pending: ${analysis.unassigned.join(', ')}`
    });
  }
}

/**
 * Opens the HTML sidebar interface in Google Sheets.
 */
function showSidebar() {
  try {
    const html = HtmlService.createHtmlOutputFromFile('sidebar')
      .setTitle('ERP Assistant & Emailer')
      .setWidth(300);
    SpreadsheetApp.getUi().showSidebar(html);
  } catch (err) {
    SpreadsheetApp.getUi().alert("Error opening sidebar: " + err.message);
  }
}

/**
 * Analyzes the "Data" sheet for pending issues and groups them by assignee.
 * Used by TAB 1 (Pending Analysis) in sidebar.html.
 */
function getSidebarAnalysis() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("Data");

  if (!dataSheet) {
    throw new Error("Sheet 'Data' not found.");
  }

  const lastRow = dataSheet.getLastRow();
  if (lastRow < 2) {
    return { counts: {}, unassigned: [] };
  }

  // Read ONLY Columns I (9) and J (10) -> 2 columns instead of 20
  const values = dataSheet.getRange(2, 9, lastRow - 1, 2).getValues();

  const counts = {};
  const unassigned = [];

  for (let i = 0; i < values.length; i++) {
    const status = values[i][1] ? values[i][1].toString().trim().toLowerCase() : "";

    if (status === "pending") {
      const actualRowIndex = i + 2;
      const person = values[i][0] ? values[i][0].toString().trim() : "";

      if (person) {
        if (!counts[person]) {
          counts[person] = { count: 0, rows: [] };
        }
        counts[person].count++;
        counts[person].rows.push(actualRowIndex);
      } else {
        unassigned.push(actualRowIndex);
      }
    }
  }

  return {
    counts: counts,
    unassigned: unassigned
  };
}

/**
 * Highlights and selects a single row in the active sheet.
 */
function highlightRow(rowNumber) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("Data");
  if (dataSheet) {
    dataSheet.activate();
    dataSheet.getRange(rowNumber, 1, 1, dataSheet.getLastColumn()).activate();
  }
}

/**
 * Highlights multiple rows simultaneously using getRangeList.
 */
function highlightPersonRows(rowArray) {
  if (!rowArray || rowArray.length === 0) return;
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("Data");
  
  if (dataSheet) {
    dataSheet.activate();
    
    // Map row numbers to A1 notation ranges (e.g. ["A2:Z2", "A5:Z5"])
    const a1Ranges = rowArray.map(r => `A${r}:Z${r}`);
    
    // Use getRangeList to select all ranges at once safely
    const rangeList = dataSheet.getRangeList(a1Ranges);
    rangeList.activate();
  }
}

/**
 * Returns a sorted array of store names for the dropdown in TAB 2.
 * Uses the global STORE_EMAIL_MAP variable.
 */
function getStoreList() {
  if (typeof STORE_EMAIL_MAP === 'undefined') {
    throw new Error("STORE_EMAIL_MAP is not defined.");
  }
  return Object.keys(STORE_EMAIL_MAP).sort();
}

/**
 * Fetches pending tickets along with:
 * Col A (0): Ticket ID, Col B (1): Store Name, Col F (5): Reference No, 
 * Col G (6): Reply Note, Col J (9): Status
 */
/**
 * Fetches pending tickets fast by scanning ONLY Column J first,
 * then reading Columns A-G only for the matching pending rows.
 */
function getPendingTicketDetails() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("Data");
  
  if (!dataSheet) return [];

  const lastRow = dataSheet.getLastRow();
  if (lastRow < 2) return [];

  // 1. Read ONLY Column J (Status) -> 1 column instead of 10
  const statusValues = dataSheet.getRange(2, 10, lastRow - 1, 1).getValues();
  const pendingRowNumbers = [];

  for (let i = 0; i < statusValues.length; i++) {
    const status = statusValues[i][0] ? statusValues[i][0].toString().trim().toLowerCase() : "";
    if (status === "pending") {
      pendingRowNumbers.push(i + 2);
    }
  }

  if (pendingRowNumbers.length === 0) return [];

  // 2. Fetch Columns A-G ONLY for the few pending rows (instead of all 4,000 rows)
  const pendingTickets = [];
  pendingRowNumbers.forEach(rowNum => {
    const row = dataSheet.getRange(rowNum, 1, 1, 7).getValues()[0];
    const ticketID  = row[0] ? row[0].toString().trim() : "";
    const storeName = row[1] ? row[1].toString().trim() : "";
    const refNo     = row[5] ? row[5].toString().trim() : "";
    const colGText  = row[6] ? row[6].toString().trim() : "";

    if (ticketID) {
      pendingTickets.push({
        ticketID: ticketID,
        storeName: storeName,
        refNo: refNo,
        colGSnippet: colGText.substring(0, 10).trim()
      });
    }
  });

  return pendingTickets;
}

/**
 * Handles dispatching both General and Ticket-based emails.
 */
/**
 * Dispatches a custom email to a selected store via Sidebar.
 */
function sendCustomStoreEmail(data) {
  const storeName = data.storeName;
  let subject   = data.subject || "ERP Communication";
  const message   = data.message || "";
  const extraCc   = (data.additionalCc || "").trim();

  if (typeof STORE_EMAIL_MAP === 'undefined') {
    throw new Error("STORE_EMAIL_MAP is not defined.");
  }

  if (!storeName || !STORE_EMAIL_MAP[storeName]) {
    throw new Error("Invalid or unmapped store selected.");
  }
  const finalCc = extraCc; // Only CC if the user entered extra CC(s)
  const recipientEmail = STORE_EMAIL_MAP[storeName];

  // IF TICKET-BASED MAIL: Append first 10 characters of Column G if present
  if (data.ticketID && data.refNo) {
    const colGSnippet = data.colGSnippet ? data.colGSnippet.substring(0, 10).trim() : "";
    subject = `${data.ticketID} > ${data.refNo}${colGSnippet ? " - " + colGSnippet : ""}`;
  }

  const body = 
`Dear Recipient,

${message}

Thanks & Regards,
Team ERP
033 4041 5091 | 033 4530 4358
Please send your REPLY to THIS MAIL only`;

const mailOptions = {
    to: recipientEmail,
    subject: subject,
    body: body
  };

  if (finalCc) {
    mailOptions.cc = finalCc;
  }

  MailApp.sendEmail(mailOptions);

  return "Email sent successfully to " + storeName + " (" + recipientEmail + ")";
}