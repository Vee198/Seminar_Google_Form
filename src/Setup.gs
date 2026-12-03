/**
 * Setup — รันครั้งเดียว: สร้างฟอร์ม, จัดหน้าชีต, สร้างโฟลเดอร์ Drive, ติดตั้ง Trigger
 * สคริปต์นี้ต้องผูกกับ Google Sheet (เปิดจาก Sheet > ส่วนขยาย > Apps Script)
 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('กรุณาเปิดสคริปต์จาก Google Sheet (ส่วนขยาย > Apps Script)');
  if (prop_('FORM_ID')) {
    throw new Error('ระบบถูกติดตั้งแล้ว (FORM_ID มีอยู่) — ถ้าต้องการติดตั้งใหม่ให้รัน resetSetup() ก่อน');
  }
  ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);
  setProp_('SPREADSHEET_ID', ss.getId());

  // 1) โฟลเดอร์ Drive
  var root = DriveApp.createFolder('ระบบรับสมัครอบรม – ' + CONFIG.EVENT.TITLE.slice(0, 40));
  var slips = root.createFolder('01_สลิปโอนเงิน');
  var invoices = root.createFolder('02_ใบแจ้งหนี้');
  var receipts = root.createFolder('03_ใบเสร็จ-ใบกำกับภาษี');
  setProp_('FOLDER_ROOT', root.getId());
  setProp_('FOLDER_SLIPS', slips.getId());
  setProp_('FOLDER_INVOICES', invoices.getId());
  setProp_('FOLDER_RECEIPTS', receipts.getId());
  DriveApp.getFileById(ss.getId()).moveTo(root);

  // 2) ชีตหลัก
  setupSheet_(ss);
  setupDashboard_(ss);

  // 3) ฟอร์ม
  var form = buildForm_();
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId()); // เก็บคำตอบดิบสำรองไว้อีกแท็บ
  DriveApp.getFileById(form.getId()).moveTo(root);
  setProp_('FORM_ID', form.getId());

  // 4) Triggers
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onFormSubmitHandler').forForm(form).onFormSubmit().create();
  ScriptApp.newTrigger('onEditHandler').forSpreadsheet(ss).onEdit().create();

  var msg = [
    '✅ ติดตั้งเสร็จแล้ว',
    'ฟอร์ม (แก้ไข): ' + form.getEditUrl(),
    'ฟอร์ม (ลิงก์สำหรับผู้สมัคร): ' + form.getPublishedUrl(),
    'โฟลเดอร์ Drive: ' + root.getUrl(),
    '',
    'ขั้นต่อไป: Deploy เป็น Web app แล้วนำ URL ไปใส่ CONFIG.WEBAPP_URL (ดู README ขั้นที่ 6)'
  ].join('\n');
  Logger.log(msg);
  setProp_('FORM_PUBLIC_URL', form.getPublishedUrl());
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { /* รันจาก editor */ }
}

function setupSheet_(ss) {
  var T = CONFIG.THEME;
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME, 0);
  sheet.clear();
  sheet.getRange(1, 1, 1, COLS.length).setValues([COLS])
    .setBackground(T.NAVY).setFontColor('#FFFFFF').setFontWeight('bold')
    .setVerticalAlignment('middle').setWrap(true);
  sheet.setRowHeight(1, 42);
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(4);

  // ไฮไลต์คอลัมน์ที่แอดมินต้องใช้
  sheet.getRange(1, col_('ยืนยันชำระ')).setBackground(T.ACCENT);
  sheet.getRange(1, col_('สถานะ')).setBackground(T.PRIMARY);

  // ช่อง checkbox ยืนยันชำระ
  var maxRows = Math.max(sheet.getMaxRows(), CONFIG.EVENT.CAPACITY + 50);
  if (sheet.getMaxRows() < maxRows) sheet.insertRowsAfter(sheet.getMaxRows(), maxRows - sheet.getMaxRows());
  sheet.getRange(2, col_('ยืนยันชำระ'), maxRows - 1, 1).insertCheckboxes();

  // รูปแบบตัวเลข
  ['มูลค่าก่อน VAT', 'VAT', 'ยอดรวม', 'หัก ณ ที่จ่าย', 'ยอดที่ต้องโอน'].forEach(function (c) {
    sheet.getRange(2, col_(c), maxRows - 1, 1).setNumberFormat('#,##0.00');
  });
  sheet.getRange(2, col_('เลขประจำตัวผู้เสียภาษี'), maxRows - 1, 1).setNumberFormat('@');
  sheet.getRange(2, col_('โทรศัพท์'), maxRows - 1, 1).setNumberFormat('@');

  // สีตามสถานะ
  var stRange = sheet.getRange(2, col_('สถานะ'), maxRows - 1, 1);
  var rules = [
    [STATUS.PENDING_PAYMENT, '#FFF4D6', '#8A5A00'],
    [STATUS.SLIP_UPLOADED, '#FFE3D9', '#B23A12'],
    [STATUS.PAID, '#DDF5E8', '#11633C'],
    [STATUS.CANCELLED, '#ECECEC', '#777777'],
    [STATUS.ERROR, '#FAD4D4', '#9B1C1C']
  ].map(function (r) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(r[0]).setBackground(r[1]).setFontColor(r[2]).setBold(true)
      .setRanges([stRange]).build();
  });
  sheet.setConditionalFormatRules(rules);

  // แถวสลับสี
  sheet.getRange(1, 1, maxRows, COLS.length)
    .applyRowBanding(SpreadsheetApp.BandingTheme.BLUE, true, false);

  // ซ่อนคอลัมน์เทคนิค
  sheet.hideColumns(col_('Token'));
  sheet.setColumnWidths(1, COLS.length, 140);
  sheet.setColumnWidth(col_('สถานะ'), 200);
}

function setupDashboard_(ss) {
  var T = CONFIG.THEME;
  var d = ss.getSheetByName(CONFIG.DASHBOARD_NAME) || ss.insertSheet(CONFIG.DASHBOARD_NAME, 1);
  d.clear();
  var S = "'" + CONFIG.SHEET_NAME + "'!";
  var stCol = S + columnLetter_(col_('สถานะ')) + '2:' + columnLetter_(col_('สถานะ'));
  var totCol = S + columnLetter_(col_('ยอดรวม')) + '2:' + columnLetter_(col_('ยอดรวม'));
  var rows = [
    ['สรุปการรับสมัคร', ''],
    ['ที่นั่งทั้งหมด', CONFIG.EVENT.CAPACITY],
    ['สมัครแล้ว (ไม่รวมยกเลิก)', '=COUNTA(' + stCol + ')-COUNTIF(' + stCol + ',"' + STATUS.CANCELLED + '")'],
    ['ที่นั่งคงเหลือ', '=B2-B3'],
    ['รอชำระเงิน', '=COUNTIF(' + stCol + ',"' + STATUS.PENDING_PAYMENT + '")'],
    ['แนบสลิปแล้ว รอตรวจ', '=COUNTIF(' + stCol + ',"' + STATUS.SLIP_UPLOADED + '")'],
    ['ชำระแล้ว', '=COUNTIF(' + stCol + ',"' + STATUS.PAID + '")'],
    ['รายรับที่ยืนยันแล้ว (บาท รวม VAT)', '=SUMIF(' + stCol + ',"' + STATUS.PAID + '",' + totCol + ')']
  ];
  d.getRange(1, 1, rows.length, 2).setValues(rows);
  d.getRange('A1:B1').merge().setBackground(T.NAVY).setFontColor('#fff').setFontSize(16).setFontWeight('bold');
  d.getRange('A2:A8').setFontWeight('bold').setBackground(T.LIGHT);
  d.getRange('B2:B8').setFontSize(14).setHorizontalAlignment('right');
  d.getRange('B8').setNumberFormat('#,##0.00');
  d.setColumnWidth(1, 280); d.setColumnWidth(2, 180);
}

function columnLetter_(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** ใช้เมื่อต้องการติดตั้งใหม่ (ไม่ลบฟอร์ม/ไฟล์เดิม แค่ล้างค่าที่จำไว้และ trigger) */
function resetSetup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  PropertiesService.getScriptProperties().deleteAllProperties();
  Logger.log('ล้างค่าแล้ว — รัน setup() ใหม่ได้');
}

/** เมนูใน Google Sheet */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🎓 ระบบอบรม')
    .addItem('ออกใบเสร็จ/ใบกำกับภาษี ให้แถวที่เลือก', 'menuIssueReceipt')
    .addItem('ส่งใบแจ้งหนี้ซ้ำ ให้แถวที่เลือก', 'menuResendInvoice')
    .addItem('ส่งอีเมลเตือนผู้ที่ยังไม่ชำระ', 'menuRemindUnpaid')
    .addItem('ยกเลิกการสมัคร แถวที่เลือก', 'menuCancel')
    .addSeparator()
    .addItem('อัปเดตที่นั่งคงเหลือในฟอร์ม', 'menuRefreshSeats')
    .addItem('ดูลิงก์ฟอร์ม / โฟลเดอร์', 'menuShowLinks')
    .addToUi();
}
