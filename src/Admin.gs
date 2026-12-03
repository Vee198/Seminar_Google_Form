/**
 * Admin — ฝั่งทีมงาน: ติ๊ก "ยืนยันชำระ" ในชีต → ออกใบเสร็จรับเงิน/ใบกำกับภาษี + ส่งอีเมลอัตโนมัติ
 * และเมนู 🎓 ระบบอบรม
 */

/** Installable onEdit trigger (ติดตั้งโดย setup) */
function onEditHandler(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== CONFIG.SHEET_NAME) return;
  var c = col_('ยืนยันชำระ');
  if (e.range.getColumn() > c || e.range.getLastColumn() < c) return;

  for (var row = e.range.getRow(); row <= e.range.getLastRow(); row++) {
    if (row < 2) continue;
    if (sheet.getRange(row, c).getValue() === true) {
      issueReceiptSafe_(row);
    }
  }
}

function issueReceiptSafe_(row) {
  var sheet = getSheet_();
  try {
    var msg = issueReceipt_(row);
    if (msg) sheet.getRange(row, col_('หมายเหตุ')).setValue(msg);
  } catch (err) {
    sheet.getRange(row, col_('หมายเหตุ')).setValue('ออกใบเสร็จไม่สำเร็จ: ' + err.message);
    sheet.getRange(row, col_('ยืนยันชำระ')).setValue(false);
  }
}

/** ออกใบเสร็จ 1 แถว — กันออกซ้ำ: ถ้ามีเลขใบเสร็จแล้วจะไม่ออกใหม่ */
function issueReceipt_(row) {
  var sheet = getSheet_();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var r;
  try {
    r = readRow_(sheet, row);
    if (!r['เลขที่สมัคร']) return '';
    if (r['สถานะ'] === STATUS.CANCELLED) throw new Error('รายการนี้ถูกยกเลิกแล้ว');
    if (r['เลขที่ใบเสร็จ']) return 'ออกใบเสร็จไปแล้ว (' + r['เลขที่ใบเสร็จ'] + ') — ใช้เมนูส่งซ้ำได้';
    writeCells_(sheet, row, {
      'เลขที่ใบเสร็จ': nextNumber_(CONFIG.DOC.RECEIPT_PREFIX),
      'วันที่ออกใบเสร็จ': new Date()
    });
    SpreadsheetApp.flush();
    r = readRow_(sheet, row);
  } finally {
    lock.releaseLock();
  }

  var pdf = createReceiptPdf_(r);
  sendReceiptEmail_(r, pdf.getBlob());
  writeCells_(sheet, row, {
    'ไฟล์ใบเสร็จ': pdf.getUrl(),
    'สถานะ': STATUS.PAID
  });
  return 'ส่งใบเสร็จแล้ว ' + thaiDateTime_(new Date());
}

// ---------- เมนู ----------
function selectedDataRows_() {
  var sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== CONFIG.SHEET_NAME) {
    SpreadsheetApp.getUi().alert('กรุณาเลือกแถวในแท็บ "' + CONFIG.SHEET_NAME + '"');
    return [];
  }
  var rows = [];
  sheet.getActiveRangeList().getRanges().forEach(function (rg) {
    for (var i = rg.getRow(); i <= rg.getLastRow(); i++) if (i >= 2) rows.push(i);
  });
  return rows;
}

function menuIssueReceipt() {
  var rows = selectedDataRows_();
  rows.forEach(function (row) {
    getSheet_().getRange(row, col_('ยืนยันชำระ')).setValue(true);
    issueReceiptSafe_(row);
  });
  if (rows.length) SpreadsheetApp.getActive().toast('ดำเนินการ ' + rows.length + ' แถว', 'ใบเสร็จ');
}

function menuResendInvoice() {
  var sheet = getSheet_();
  selectedDataRows_().forEach(function (row) {
    var r = readRow_(sheet, row);
    if (!r['เลขที่สมัคร']) return;
    if (!r['ลิงก์แนบสลิป'] && webAppUrl_()) {
      sheet.getRange(row, col_('ลิงก์แนบสลิป')).setValue(slipLink_(r['Token']));
      r = readRow_(sheet, row);
    }
    var pdf = createInvoicePdf_(r);
    sheet.getRange(row, col_('ไฟล์ใบแจ้งหนี้')).setValue(pdf.getUrl());
    sendInvoiceEmail_(r, pdf.getBlob());
    if (r['สถานะ'] === STATUS.ERROR) sheet.getRange(row, col_('สถานะ')).setValue(STATUS.PENDING_PAYMENT);
    sheet.getRange(row, col_('หมายเหตุ')).setValue('ส่งใบแจ้งหนี้ซ้ำ ' + thaiDateTime_(new Date()));
  });
  SpreadsheetApp.getActive().toast('ส่งใบแจ้งหนี้แล้ว', 'เสร็จ');
}

function menuRemindUnpaid() {
  var ui = SpreadsheetApp.getUi();
  var sheet = getSheet_();
  var last = sheet.getLastRow(), targets = [];
  for (var row = 2; row <= last; row++) {
    var r = readRow_(sheet, row);
    if (r['เลขที่สมัคร'] && r['สถานะ'] === STATUS.PENDING_PAYMENT) targets.push(r);
  }
  if (!targets.length) return ui.alert('ไม่มีผู้ค้างชำระ');
  if (ui.alert('ส่งอีเมลเตือนชำระถึง ' + targets.length + ' คน?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  targets.forEach(function (r) {
    sendReminderEmail_(r);
    sheet.getRange(r._row, col_('หมายเหตุ')).setValue('ส่งเตือนชำระ ' + thaiDateTime_(new Date()));
  });
  ui.alert('ส่งแล้ว ' + targets.length + ' ฉบับ');
}

function menuCancel() {
  var ui = SpreadsheetApp.getUi();
  var rows = selectedDataRows_();
  if (!rows.length) return;
  if (ui.alert('ยกเลิกการสมัคร ' + rows.length + ' แถว? (ที่นั่งจะคืนเข้าระบบ)', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  rows.forEach(function (row) {
    writeCells_(getSheet_(), row, { 'สถานะ': STATUS.CANCELLED, 'หมายเหตุ': 'ยกเลิกโดยทีมงาน ' + thaiDateTime_(new Date()) });
  });
  menuRefreshSeats();
}

function menuRefreshSeats() {
  var form = FormApp.openById(prop_('FORM_ID'));
  var left = refreshSeats_();
  if (left > 0 && !form.isAcceptingResponses()) form.setAcceptingResponses(true);
  SpreadsheetApp.getActive().toast('ที่นั่งคงเหลือ ' + left, 'อัปเดตฟอร์มแล้ว');
}

function menuShowLinks() {
  var form = FormApp.openById(prop_('FORM_ID'));
  var html = '<div style="font-family:Tahoma;font-size:13px;line-height:1.8">' +
    '<b>ลิงก์ฟอร์มสำหรับผู้สมัคร</b><br><a target="_blank" href="' + form.getPublishedUrl() + '">' + form.getPublishedUrl() + '</a><br>' +
    '<b>แก้ไขฟอร์ม</b><br><a target="_blank" href="' + form.getEditUrl() + '">เปิด</a><br>' +
    '<b>โฟลเดอร์ Drive</b><br><a target="_blank" href="' + DriveApp.getFolderById(prop_('FOLDER_ROOT')).getUrl() + '">เปิด</a><br>' +
    '<b>Web app แนบสลิป</b><br>' + (webAppUrl_() || '<span style="color:#c00">ยังไม่ได้ตั้งค่า WEBAPP_URL</span>') +
    '</div>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(520).setHeight(300), 'ลิงก์ระบบ');
}

/** สร้าง QR ของลิงก์ฟอร์ม (ใช้ทำโปสเตอร์/โพสต์) บันทึกลง Drive */
function makeFormQr() {
  var url = FormApp.openById(prop_('FORM_ID')).getPublishedUrl();
  var file = DriveApp.getFolderById(prop_('FOLDER_ROOT')).createFile(qrBlob_(url, 1000, 'QR_สมัครอบรม'));
  Logger.log('QR ฟอร์ม: ' + file.getUrl());
}
