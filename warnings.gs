/**
 * ============================================================
 * HEADER PROTECTION FOR DATA SHEET
 * ============================================================
 *
 * Sheet Name: Data
 * Protected Row: 1
 *
 * Features:
 * - Prevents accidental header changes
 * - Restores original headers
 * - Preserves hyperlinks
 * - Can be temporarily disabled
 *
 */


/**
 * ============================================================
 * FIRST-TIME SETUP
 * ============================================================
 *
 * Run this ONCE after installing.
 */
function setupDataHeaderProtection() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Data");

  if (!sheet) {
    throw new Error('Sheet "Data" not found.');
  }

  saveCurrentHeaders_();

  deleteWarningTriggers_();

  ScriptApp.newTrigger("warningOnEdit")
    .forSpreadsheet(ss)
    .onEdit()
    .create();

  SpreadsheetApp.getUi().alert(
    "Header protection installed successfully."
  );
}


/**
 * ============================================================
 * EDIT TRIGGER
 * ============================================================
 */
function warningOnEdit(e) {

  if (!e || !e.range) return;

  const properties =
    PropertiesService.getDocumentProperties();

  // Protection disabled?
  const disabled =
    properties.getProperty(
      "DATA_HEADER_PROTECTION_DISABLED"
    );

  if (disabled === "true") {
    return;
  }

  const sheet = e.range.getSheet();

  if (sheet.getName() !== "Data") {
    return;
  }

  const firstRow = e.range.getRow();
  const lastRow =
    firstRow + e.range.getNumRows() - 1;

  // Row 1 not touched
  if (firstRow > 1 || lastRow < 1) {
    return;
  }

  restoreHeaders_();

  SpreadsheetApp.getUi().alert(
    "⚠ WARNING\n\n" +
    "Header row cannot be changed.\n\n" +
    "Original headers restored."
  );
}


/**
 * ============================================================
 * TEMPORARILY DISABLE PROTECTION
 * ============================================================
 */
function disableHeaderWarning() {

  PropertiesService
    .getDocumentProperties()
    .setProperty(
      "DATA_HEADER_PROTECTION_DISABLED",
      "true"
    );

  SpreadsheetApp.getUi().alert(
    "Header protection disabled.\n\n" +
    "You can now edit Row 1."
  );
}


/**
 * ============================================================
 * ENABLE PROTECTION
 * SAVE CURRENT HEADERS
 * ============================================================
 */
function enableHeaderWarning() {

  saveCurrentHeaders_();

  PropertiesService
    .getDocumentProperties()
    .setProperty(
      "DATA_HEADER_PROTECTION_DISABLED",
      "false"
    );

  SpreadsheetApp.getUi().alert(
    "Header protection enabled.\n\n" +
    "New headers saved."
  );
}


/**
 * ============================================================
 * SAVE CURRENT HEADERS
 * ============================================================
 */
function saveCurrentHeaders_() {

  const sheet =
    SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName("Data");

  const lastColumn =
    sheet.getLastColumn();

  const richText =
    sheet
      .getRange(1,1,1,lastColumn)
      .getRichTextValues();

  const stored = richText.map(row =>
    row.map(cell => ({
      text: cell.getText(),
      link: cell.getLinkUrl()
    }))
  );

  PropertiesService
    .getDocumentProperties()
    .setProperty(
      "DATA_HEADERS",
      JSON.stringify(stored)
    );

  PropertiesService
    .getDocumentProperties()
    .setProperty(
      "DATA_HEADER_COLS",
      lastColumn.toString()
    );
}


/**
 * ============================================================
 * RESTORE HEADERS
 * ============================================================
 */
function restoreHeaders_() {

  const properties =
    PropertiesService.getDocumentProperties();

  const data =
    JSON.parse(
      properties.getProperty("DATA_HEADERS")
    );

  const cols =
    Number(
      properties.getProperty("DATA_HEADER_COLS")
    );

  const richHeaders = data.map(row =>
    row.map(cell => {

      const builder =
        SpreadsheetApp
          .newRichTextValue()
          .setText(cell.text);

      if (cell.link) {
        builder.setLinkUrl(cell.link);
      }

      return builder.build();

    })
  );

  SpreadsheetApp
    .getActiveSpreadsheet()
    .getSheetByName("Data")
    .getRange(1,1,1,cols)
    .setRichTextValues(richHeaders);
}


/**
 * ============================================================
 * DELETE OLD TRIGGERS
 * ============================================================
 */
function deleteWarningTriggers_() {

  const triggers =
    ScriptApp.getProjectTriggers();

  triggers.forEach(trigger => {

    if (
      trigger.getHandlerFunction() ===
      "warningOnEdit"
    ) {

      ScriptApp.deleteTrigger(trigger);

    }

  });
}

/**
 * Triggers automatically on structural changes to warn about column deletions.
 */
function onChange(e) {
  // Check if a column was removed
  if (e && e.changeType === 'REMOVE_COLUMN') {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var user = Session.getActiveUser().getEmail() || "A user";
    
    // Display an alert modal to the user
    SpreadsheetApp.getUi().alert(
      '⚠️ WARNING: COLUMN DELETED!',
      user + ' just deleted an important column in sheet "' + sheet.getName() + '".\n\n' +
      'If this was a mistake, please press Ctrl + Z (or Cmd + Z) immediately to undo.',
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

/**
 * Generates a CSV backup for the "data" tab, truncated to the last row where Column B contains a value.
 */
function createDataTabCSVBackup() {
  var FOLDER_ID = "1w5C7hwXegd-XdEEa7s2uzu161FBs8kUU"; 
  
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("data");
  
  if (!sheet) {
    Logger.log("Error: Tab named 'data' was not found.");
    return;
  }
  
  var fullData = sheet.getDataRange().getValues();
  if (fullData.length === 0) return;
  
  // 1. Find the last row where Column B (index 1) has a non-empty value
  var lastRowWithColB = 0;
  for (var i = 0; i < fullData.length; i++) {
    var colBValue = fullData[i][1]; // Column B is index 1
    if (colBValue !== "" && colBValue !== null && colBValue !== undefined) {
      lastRowWithColB = i + 1; // Store 1-based row index
    }
  }
  
  // If no data found in Column B, exit early
  if (lastRowWithColB === 0) {
    Logger.log("No data found in Column B.");
    return;
  }
  
  // 2. Slice the dataset up to the last populated row of Column B
  var trimmedData = fullData.slice(0, lastRowWithColB);
  
  // 3. Convert trimmed data into CSV format
  var csvContent = trimmedData.map(function(row) {
    return row.map(function(field) {
      var stringField = String(field);
      if (stringField.indexOf('"') !== -1) {
        stringField = stringField.replace(/"/g, '""');
      }
      if (stringField.indexOf(',') !== -1 || stringField.indexOf('\n') !== -1) {
        stringField = '"' + stringField + '"';
      }
      return stringField;
    }).join(",");
  }).join("\n");

  // 4. Create file name with timestamp
  var formattedDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd_HH-mm");
  var fileName = "Backup_data_" + formattedDate + ".csv";
  
  // 5. Save file to Google Drive folder
  try {
    var folder = DriveApp.getFolderById(FOLDER_ID);
    folder.createFile(fileName, csvContent, MimeType.CSV);
    Logger.log("Data tab backup created successfully (" + lastRowWithColB + " rows): " + fileName);
  } catch (err) {
    Logger.log("Error creating backup: " + err.toString());
  }
}