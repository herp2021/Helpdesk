/**
 * MAIN TRIGGER: Triggered on Form Submission
 */
function onFormSubmit(e) {
  if (!e) {
    console.warn("No event object found.");
    return;
  }

  // --- LATENCY BUFFER ---
  Utilities.sleep(2000);

  // --- SETTINGS ---
  const spreadsheetId = "1oHeb_Vm2MyGo3h-pkRW9eTnd7IvgHlnmCctb-gJdPoI";
  const sheetName = "ERP Helpline"; 
  const ticketColumn = 2;     // Column B
  const storeNameColumn = 3;  // Column C
  
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheet = ss.getSheetByName(sheetName);
  const row = e.range ? e.range.getRow() : sheet.getLastRow();
  
  // Get Store Name
  let storeName = "";
  try {
    storeName = sheet.getRange(row, storeNameColumn).getValue().toString().trim();
  } catch (err) {
    console.error("Error reading store name: " + err);
  }

  // --- STORE EMAIL LOOKUP ---
  let userEmail = "";
  if (typeof STORE_EMAIL_MAP !== 'undefined' && storeName) {
    userEmail = STORE_EMAIL_MAP[storeName] || "";
  }
  
  // --- COUNTER LOGIC ---
  const props = PropertiesService.getScriptProperties();
  let counter = props.getProperty("TICKET_COUNTER");
  
  if (!counter || counter == "0") {
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const ids = sheet.getRange(1, ticketColumn, lastRow, 1).getValues().flat();
      let maxId = 0;
      ids.forEach(val => {
        if (typeof val === 'string' && val.startsWith("TIC")) {
          let num = parseInt(val.replace("TIC", ""), 10);
          if (!isNaN(num) && num > maxId) maxId = num;
        }
      });
      counter = maxId;
    } else {
      counter = 0;
    }
  }
  
  counter = Number(counter) + 1;
  const formatted = ("0000" + counter).slice(-4);
  const ticketID = "TIC" + formatted;

  try {
    sheet.getRange(row, ticketColumn).setValue(ticketID);
    props.setProperty("TICKET_COUNTER", counter);
  } catch (err) {
    Utilities.sleep(1000);
    sheet.getRange(row, ticketColumn).setValue(ticketID);
  }

  // --- EXECUTE SEPARATE DATA SYNC ---
  syncToDataSheet(ss, sheet, row);

  // --- SUBMISSION DETAILS FROM SHEET (No FormApp required) ---
  const rowData = sheet.getRange(row, 1, 1, 10).getValues()[0];
  const submissionDetails = 
    "Staff Name: " + (rowData[3] || "N/A") + "\n" +
    "Category: " + (rowData[5] || "N/A") + "\n" +
    "Issue Details: " + (rowData[6] || "N/A") + "\n" +
    "Priority: " + (rowData[7] || "N/A") + "\n" +
    "Remarks: " + (rowData[8] || "N/A");

  // --- SEND EMAIL ---
  if (userEmail && userEmail.includes("@")) {
    let attempts = 0;
    let sent = false;
    while (!sent && attempts < 3) {
      try {
        MailApp.sendEmail({
          to: userEmail.trim(),
          subject: "Confirmation: Ticket ID " + ticketID + " for " + storeName,
          body: "Hello " + storeName + " Team,\n\n" +
                "Thank you for reaching out to the ERP Helpline. Your request has been logged successfully.\n\n" +
                "--- TICKET SUMMARY ---\n" +
                "Ticket ID: " + ticketID + "\n" +
                "Store Name: " + storeName + "\n" +
                "Status: Pending Review\n\n" +
                "--- SUBMISSION DETAILS ---\n" + 
                submissionDetails + "\n\n" +
                "Please keep this ID for your records.\n\n" +
                "Thanks & Regards\n" +
                "Team ERP\n" +
                "033 4041 5091 | 033 4530 4358\n" +
                "Mon to Friday 11:00 - 7:00, Saturday 11:00 - 6:00"
        });
        sent = true;
      } catch (err) {
        attempts++;
        Utilities.sleep(2000 * attempts);
      }
    }
  }
}

/**
 * SEPARATE FUNCTION: Copies data from "ERP Helpline" to "Data"
 */
function syncToDataSheet(ss, sourceSheet, sourceRow) {
  try {
    const dataSheet = ss.getSheetByName("Data");
    if (!dataSheet) return;

    // Read full source row (Columns A to J)
    const sourceValues = sourceSheet.getRange(sourceRow, 1, 1, 10).getValues()[0];
    
    // Mapping:
    const valA = sourceValues[0]; // Column A (Timestamp)
    const valB = sourceValues[1]; // Column B (Ticket ID)
    const valC = sourceValues[2]; // Column C (Store Name)
    const valD = sourceValues[3]; // Column D (User/Staff Name)
    const valF = sourceValues[5]; // Column F (Category)
    const valG = sourceValues[6]; // Column G (Issue Details)
    const valH = sourceValues[7]; // Column H (Priority)
    const valI = sourceValues[8]; // Column I (Store Remarks)
    const valJ = sourceValues[4]; // Column E (Contact Number)

    // Data Cleaning
    var cleanValI = (valI && valI.toString().trim() !== "") ? valI.toString().trim() : "NA";
    var cleanValJ = (valJ && valJ.toString().trim() !== "") ? valJ.toString().trim() : "No Contact Submitted";
    
    var cleanValG = "";
    if (valG) {
      cleanValG = valG.toString()
        .replace(/\r\n/g, "\n")      // Normalize line breaks
        .split("\n")                 // Split lines
        .map(line => line.trim())    // Trim spaces
        .filter(line => line !== "") // Remove empty lines
        .join("\n");                 // Join back
    }
    
    // Find ACTUAL next empty row in "Data" sheet by checking Column B from bottom up
    const colBValues = dataSheet.getRange("B:B").getValues();
    let lastRowWithData = 0;
    for (let i = colBValues.length - 1; i >= 0; i--) {
      if (colBValues[i][0] !== "") {
        lastRowWithData = i + 1;
        break;
      }
    }
    const targetRow = lastRowWithData + 1;
    
    // Write mapped data to "Data" sheet
    dataSheet.getRange(targetRow, 3).setValue(valA);            // ERP A -> Data C (Date/Time)
    dataSheet.getRange(targetRow, 2).setValue(valC);            // ERP C -> Data B (Store Name)
    dataSheet.getRange(targetRow, 5).setValue(valD);            // ERP D -> Data E (Staff Name)
    dataSheet.getRange(targetRow, 6).setValue(valF);            // ERP F -> Data F (Category)
    
    // Column G (Details & Summary)
    var targetCellG = dataSheet.getRange(targetRow, 7);
    targetCellG.setValue(valB + ">\n# Store's Issue: \n\n" + cleanValG + "\n\n# Store's Remarks: " + cleanValI + "\n ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\n• ERP TEAM REMARKS: ");  
    
    // Set cell notes
    dataSheet.getRange(targetRow, 13).setNote("Store's:\n• Issue: " + cleanValG + "\n• Remarks: " + cleanValI);
    dataSheet.getRange(targetRow, 5).setNote(cleanValJ);
    
    dataSheet.getRange(targetRow, 8).setValue(valH);            // ERP H -> Data H (Priority)
    dataSheet.getRange(targetRow, 10).setValue("Pending");      // Column J -> Status

    // Date Formula in Column D
    dataSheet.getRange(targetRow, 4).setFormula('=IF(C' + targetRow + '="","",INT(C' + targetRow + '))');
    
    console.log("Data synced successfully to row " + targetRow);
  } catch (err) {
    console.error("Error in syncToDataSheet: " + err);
  }
}

/**
 * Resets the script property counter to 0
 */
function resetCounter() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty("TICKET_COUNTER", 0);
  console.log("Ticket counter memory has been cleared.");
}