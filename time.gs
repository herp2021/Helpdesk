/**
 * Combined onEdit Trigger for "Data" sheet.
 * 1. Column B (Column 2): Handles manual items, sets timestamp in C and formula in D.
 * 2. Column J (Column 10): If changed to "solved", locks a static timestamp in Column Y.
 */
function onEdit(e) {
  const sheetName = "Data";
  const sheet = e.source.getActiveSheet();
  
  // Safety check: Exit immediately if the edit isn't on the "Data" sheet or is on the header row
  if (sheet.getName() !== sheetName || e.range.getRow() <= 1) {
    return;
  }

  const range = e.range;
  const row = range.getRow();
  const editedColumn = range.getColumn();
  const cellValue = range.getValue();

  // ==========================================
  // BLOCK 1: COLUMN B LOGIC (Original)
  // ==========================================
  if (editedColumn === 2) {
    const timestampCell = sheet.getRange(row, 3); // Column C
    const formulaCell = sheet.getRange(row, 4);   // Column D
    const existingTimestamp = timestampCell.getValue();

    // If a value was manually typed into Column B
    if (cellValue !== "") {
      if (existingTimestamp === "") {
        timestampCell.setValue(new Date());
        formulaCell.setFormula('=IF(C' + row + '="","",INT(C' + row + '))');
      }
    } 
    // Clean up: If the user deletes the value in Column B
    else {
      if (existingTimestamp instanceof Date) {
        const today = new Date().setHours(0,0,0,0);
        const timestampDate = new Date(existingTimestamp).setHours(0,0,0,0);
        
        if (today === timestampDate) {
          timestampCell.clearContent();
          formulaCell.clearContent();
        } else {
          SpreadsheetApp.getUi().alert("Warning: You cleared a row from a previous day. Column C and D tracking data have been preserved.");
        }
      }
    }
  }

  // ==========================================
  // BLOCK 2: COLUMN J LOGIC ("solved" status)
  // ==========================================
  else if (editedColumn === 10) { 
    const statusTimestampCell = sheet.getRange(row, 25); // Column Y (25th column)
    const lowerValue = String(cellValue).toLowerCase().trim();
    
    // 1. If changed to "solved", lock in the timestamp
    if (lowerValue === "solved") {
      // Only set timestamp if Column Y doesn't already have one
      if (statusTimestampCell.getValue() === "") {
        statusTimestampCell.setValue(new Date());
      }
    } 
    // 2. If changed to pending, escalated, or cleared, remove the timestamp
    else if (lowerValue === "pending" || lowerValue === "escalated" || lowerValue === "") {
      statusTimestampCell.clearContent();
    }
  }
}