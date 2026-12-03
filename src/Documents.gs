/**
 * Documents — สร้างใบแจ้งหนี้ และ ใบเสร็จรับเงิน/ใบกำกับภาษี เป็น PDF (จากเทมเพลต Doc.html)
 */

function docData_(r, type) {
  var isCompany = r['ออกใบกำกับในนาม'] === 'นิติบุคคล';
  var isReceipt = type === 'receipt';
  var d = {
    T: CONFIG.THEME,
    S: CONFIG.SELLER,
    E: CONFIG.EVENT,
    P: CONFIG.PAYMENT,
    isReceipt: isReceipt,
    title: isReceipt ? 'ใบเสร็จรับเงิน / ใบกำกับภาษี' : 'ใบแจ้งหนี้',
    titleEn: isReceipt ? 'RECEIPT / TAX INVOICE' : 'INVOICE',
    copyLabel: isReceipt ? 'ต้นฉบับ (ORIGINAL)' : '',
    docNo: isReceipt ? r['เลขที่ใบเสร็จ'] : r['เลขที่ใบแจ้งหนี้'],
    docDate: thaiDate_(isReceipt ? (r['วันที่ออกใบเสร็จ'] || new Date()) : r['วันเวลาสมัคร']),
    refLabel: isReceipt ? 'อ้างอิงใบแจ้งหนี้' : 'เลขที่สมัคร',
    refNo: isReceipt ? r['เลขที่ใบแจ้งหนี้'] : r['เลขที่สมัคร'],
    dueDate: r['ครบกำหนดชำระ'] ? thaiDate_(r['ครบกำหนดชำระ']) : '-',
    buyerName: r['ชื่อผู้ซื้อ (ใบกำกับ)'],
    buyerTaxId: formatTaxId_(r['เลขประจำตัวผู้เสียภาษี']),
    buyerBranch: isCompany ? (r['สาขา'] || 'สำนักงานใหญ่') : '',
    buyerAddr: r['ที่อยู่ (ใบกำกับ)'],
    attendee: fullName_(r),
    regNo: r['เลขที่สมัคร'],
    base: money_(r['มูลค่าก่อน VAT']),
    vat: money_(r['VAT']),
    vatPct: (CONFIG.FEE.VAT_RATE * 100).toFixed(0),
    total: money_(r['ยอดรวม']),
    wht: Number(r['หัก ณ ที่จ่าย']) > 0 ? money_(r['หัก ณ ที่จ่าย']) : '',
    whtPct: (CONFIG.FEE.WHT_RATE * 100).toFixed(0),
    net: money_(r['ยอดที่ต้องโอน']),
    totalText: bahtText_(r['ยอดรวม']),
    paidAt: r['เวลาแนบสลิป'] ? thaiDateTime_(r['เวลาแนบสลิป']) : thaiDate_(new Date()),
    qr: '',
    slipQr: '',
    slipLink: r['ลิงก์แนบสลิป'] || ''
  };
  if (!isReceipt) {
    d.qr = blobToDataUri_(qrBlob_(promptPayPayload_(CONFIG.PAYMENT.PROMPTPAY_ID, r['ยอดที่ต้องโอน']), 360, 'pp'));
    if (d.slipLink) d.slipQr = blobToDataUri_(qrBlob_(d.slipLink, 300, 'slip'));
  }
  return d;
}

function formatTaxId_(s) {
  s = String(s || '').replace(/\D/g, '');
  if (s.length !== 13) return s;
  return s[0] + '-' + s.slice(1, 5) + '-' + s.slice(5, 10) + '-' + s.slice(10, 12) + '-' + s[12];
}

function renderDocHtml_(r, type) {
  var t = HtmlService.createTemplateFromFile('Doc');
  t.d = docData_(r, type);
  return t.evaluate().getContent();
}

function htmlToPdf_(html, fileName, folderId) {
  var blob = Utilities.newBlob(html, 'text/html', fileName + '.html')
    .getAs('application/pdf').setName(fileName + '.pdf');
  var folder = DriveApp.getFolderById(folderId);
  var old = folder.getFilesByName(fileName + '.pdf');
  while (old.hasNext()) old.next().setTrashed(true);   // ออกซ้ำ = แทนที่ไฟล์เดิม
  return folder.createFile(blob);
}

function createInvoicePdf_(r) {
  var html = renderDocHtml_(r, 'invoice');
  return htmlToPdf_(html, r['เลขที่ใบแจ้งหนี้'] + '_' + r['ชื่อ'], prop_('FOLDER_INVOICES'));
}

function createReceiptPdf_(r) {
  var html = renderDocHtml_(r, 'receipt');
  return htmlToPdf_(html, r['เลขที่ใบเสร็จ'] + '_' + r['ชื่อ'], prop_('FOLDER_RECEIPTS'));
}

/** ทดสอบหน้าตาเอกสารโดยไม่ต้องส่งฟอร์ม: สร้าง PDF ตัวอย่างลงโฟลเดอร์ใบแจ้งหนี้ */
function testPreviewDocuments() {
  var amt = calcAmounts_(true);
  var r = {
    'เลขที่สมัคร': 'REG2570-TEST', 'วันเวลาสมัคร': new Date(), 'คำนำหน้า': 'นาย',
    'ชื่อ': 'ทดสอบ', 'นามสกุล': 'ระบบ', 'ออกใบกำกับในนาม': 'นิติบุคคล',
    'ชื่อผู้ซื้อ (ใบกำกับ)': 'บริษัท ตัวอย่าง จำกัด', 'เลขประจำตัวผู้เสียภาษี': '0105555555555',
    'สาขา': 'สำนักงานใหญ่', 'ที่อยู่ (ใบกำกับ)': '99 ถนนสาทรใต้ แขวงยานนาวา เขตสาทร กรุงเทพฯ 10120',
    'มูลค่าก่อน VAT': amt.base, 'VAT': amt.vat, 'ยอดรวม': amt.total, 'หัก ณ ที่จ่าย': amt.wht,
    'ยอดที่ต้องโอน': amt.net, 'เลขที่ใบแจ้งหนี้': 'INV2570-TEST', 'เลขที่ใบเสร็จ': 'RT2570-TEST',
    'ครบกำหนดชำระ': new Date(), 'ลิงก์แนบสลิป': slipLink_('test') || 'https://example.com',
    'วันที่ออกใบเสร็จ': new Date(), 'เวลาแนบสลิป': new Date()
  };
  var folder = prop_('FOLDER_INVOICES');
  Logger.log(htmlToPdf_(renderDocHtml_(r, 'invoice'), 'TEST_invoice', folder).getUrl());
  Logger.log(htmlToPdf_(renderDocHtml_(r, 'receipt'), 'TEST_receipt', folder).getUrl());
}
