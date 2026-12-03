/**
 * Registration — ทำงานทุกครั้งที่มีคนส่งฟอร์ม
 * 1) บันทึกลงชีต  2) ออกใบแจ้งหนี้ PDF  3) ส่งอีเมล (ใบแจ้งหนี้ + QR PromptPay + ลิงก์/QR แนบสลิป)
 * 4) อัปเดตที่นั่งคงเหลือ / ปิดฟอร์มเมื่อเต็ม
 */
function onFormSubmitHandler(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var sheet = getSheet_();
  var row;
  try {
    var a = answersByTitle_(e.response);
    var isCompany = a[Q.BILL_TYPE] === BILL_COMPANY;
    var amt = calcAmounts_(isCompany);
    var regNo = nextNumber_(CONFIG.DOC.REG_PREFIX);
    var invNo = nextNumber_(CONFIG.DOC.INVOICE_PREFIX);
    var token = makeToken_();
    var now = new Date();
    var due = new Date(now.getTime() + CONFIG.FEE.PAYMENT_DUE_DAYS * 86400000);
    var email = String(a[Q.EMAIL] || '').trim().toLowerCase();

    var note = findRowBy_('อีเมล', email) ? 'อีเมลนี้เคยสมัครแล้ว — ตรวจสอบรายการซ้ำ' : '';

    var data = {};
    data['เลขที่สมัคร'] = regNo;
    data['วันเวลาสมัคร'] = now;
    data['คำนำหน้า'] = a[Q.PREFIX] || '';
    data['ชื่อ'] = a[Q.FIRST] || '';
    data['นามสกุล'] = a[Q.LAST] || '';
    data['อีเมล'] = email;
    data['โทรศัพท์'] = String(a[Q.PHONE] || '');   // คอลัมน์ตั้งเป็น Plain text ไว้แล้ว เลข 0 นำหน้าไม่หาย
    data['LINE ID'] = a[Q.LINE] || '';
    data['กลุ่มวิชาชีพ'] = a[Q.PROFESSION] || '';
    data['หน่วยงาน'] = a[Q.ORG] || '';
    data['ตำแหน่ง'] = a[Q.POSITION] || '';
    data['หัวข้อที่สนใจ'] = [].concat(a[Q.TOPICS] || []).join(', ');
    data['คำถามถึงวิทยากร'] = a[Q.QUESTION] || '';
    data['ออกใบกำกับในนาม'] = isCompany ? 'นิติบุคคล' : 'บุคคลธรรมดา';
    data['ชื่อผู้ซื้อ (ใบกำกับ)'] = isCompany ? a[Q.C_NAME] : a[Q.P_NAME];
    data['เลขประจำตัวผู้เสียภาษี'] = String((isCompany ? a[Q.C_TAXID] : a[Q.P_TAXID]) || '');
    data['สาขา'] = isCompany ? (a[Q.C_BRANCH] || 'สำนักงานใหญ่') : '';
    data['ที่อยู่ (ใบกำกับ)'] = isCompany ? a[Q.C_ADDR] : a[Q.P_ADDR];
    data['มูลค่าก่อน VAT'] = amt.base;
    data['VAT'] = amt.vat;
    data['ยอดรวม'] = amt.total;
    data['หัก ณ ที่จ่าย'] = amt.wht;
    data['ยอดที่ต้องโอน'] = amt.net;
    data['เลขที่ใบแจ้งหนี้'] = invNo;
    data['ครบกำหนดชำระ'] = due;
    data['Token'] = token;
    data['ลิงก์แนบสลิป'] = slipLink_(token);
    data['สถานะ'] = STATUS.PENDING_PAYMENT;
    data['หมายเหตุ'] = note;

    row = firstEmptyRow_(sheet);
    writeCells_(sheet, row, data);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // งานที่ใช้เวลานาน ทำนอก lock
  try {
    var r = readRow_(sheet, row);
    var pdf = createInvoicePdf_(r);
    sheet.getRange(row, col_('ไฟล์ใบแจ้งหนี้')).setValue(pdf.getUrl());
    sendInvoiceEmail_(readRow_(sheet, row), pdf.getBlob());
  } catch (err) {
    sheet.getRange(row, col_('สถานะ')).setValue(STATUS.ERROR);
    sheet.getRange(row, col_('หมายเหตุ')).setValue('ส่งใบแจ้งหนี้ไม่สำเร็จ: ' + err.message);
    notifyAdmin_('⚠️ ส่งใบแจ้งหนี้ไม่สำเร็จ แถว ' + row, err.stack || err.message);
  }

  try { refreshSeats_(); } catch (err2) { Logger.log(err2); }
}

/** แปลงคำตอบเป็น {ชื่อคำถาม: คำตอบ} */
function answersByTitle_(response) {
  var out = {};
  response.getItemResponses().forEach(function (ir) {
    out[ir.getItem().getTitle()] = ir.getResponse();
  });
  return out;
}

/** หาแถวว่างแรก (คอลัมน์ checkbox ทำให้ getLastRow ไม่น่าเชื่อถือ) */
function firstEmptyRow_(sheet) {
  var vals = sheet.getRange(2, 1, sheet.getMaxRows() - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0] === '') return i + 2;
  }
  sheet.insertRowAfter(sheet.getMaxRows());
  sheet.getRange(sheet.getMaxRows(), col_('ยืนยันชำระ')).insertCheckboxes();
  return sheet.getMaxRows();
}
