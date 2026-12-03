/**
 * WebApp — หน้าแนบสลิป (ไม่ต้องล็อกอิน Google)
 * Deploy: Execute as = Me, Who has access = Anyone
 * URL: <WEBAPP_URL>?t=<token>  (token เฉพาะผู้สมัครแต่ละคน ส่งไปในอีเมล)
 */
var MAX_SLIP_BYTES = 5 * 1024 * 1024;
var ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

function doGet(e) {
  var token = (e && e.parameter && e.parameter.t) || '';
  var t = HtmlService.createTemplateFromFile('Upload');
  t.v = viewModel_(token);
  return t.evaluate()
    .setTitle('แนบสลิปโอนเงิน | ' + CONFIG.EVENT.TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function viewModel_(token) {
  var v = { ok: false, T: CONFIG.THEME, E: CONFIG.EVENT, P: CONFIG.PAYMENT, token: token };
  if (!/^[a-f0-9]{32}$/.test(token)) return v;
  var row = findRowBy_('Token', token);
  if (!row) return v;
  var r = readRow_(getSheet_(), row);
  v.ok = true;
  v.name = fullName_(r);
  v.regNo = r['เลขที่สมัคร'];
  v.invNo = r['เลขที่ใบแจ้งหนี้'];
  v.amount = money_(r['ยอดที่ต้องโอน']);
  v.due = r['ครบกำหนดชำระ'] ? thaiDate_(r['ครบกำหนดชำระ']) : '';
  v.status = r['สถานะ'];
  v.paid = r['สถานะ'] === STATUS.PAID;
  v.cancelled = r['สถานะ'] === STATUS.CANCELLED;
  v.uploaded = !!r['ไฟล์สลิป'];
  v.uploadedAt = r['เวลาแนบสลิป'] ? thaiDateTime_(r['เวลาแนบสลิป']) : '';
  v.wht = Number(r['หัก ณ ที่จ่าย']) > 0;
  v.qr = '';
  if (!v.paid && !v.cancelled) {
    try {
      v.qr = blobToDataUri_(qrBlob_(promptPayPayload_(CONFIG.PAYMENT.PROMPTPAY_ID, r['ยอดที่ต้องโอน']), 420, 'pp'));
    } catch (err) { v.qr = ''; }
  }
  return v;
}

/** เรียกจากหน้าเว็บผ่าน google.script.run */
function uploadSlip(token, base64, mimeType, fileName) {
  if (!/^[a-f0-9]{32}$/.test(String(token))) throw new Error('ลิงก์ไม่ถูกต้อง');
  if (ALLOWED_MIME.indexOf(mimeType) < 0) throw new Error('รองรับเฉพาะไฟล์รูปภาพ (JPG/PNG) หรือ PDF');
  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > MAX_SLIP_BYTES) throw new Error('ไฟล์ใหญ่เกิน 5 MB');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getSheet_();
    var row = findRowBy_('Token', token);
    if (!row) throw new Error('ไม่พบข้อมูลการสมัคร');
    var r = readRow_(sheet, row);
    if (r['สถานะ'] === STATUS.CANCELLED) throw new Error('การสมัครนี้ถูกยกเลิกแล้ว');

    var ext = (String(fileName).match(/\.[a-z0-9]+$/i) || [''])[0];
    var stamp = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd-HHmmss');
    var name = r['เลขที่สมัคร'] + '_' + r['ชื่อ'] + '_' + stamp + ext;
    var file = DriveApp.getFolderById(prop_('FOLDER_SLIPS'))
      .createFile(Utilities.newBlob(bytes, mimeType, name));

    var prev = String(r['ไฟล์สลิป'] || '');
    var map = {
      'ไฟล์สลิป': prev ? prev + '\n' + file.getUrl() : file.getUrl(),
      'เวลาแนบสลิป': new Date()
    };
    if (r['สถานะ'] !== STATUS.PAID) map['สถานะ'] = STATUS.SLIP_UPLOADED;
    writeCells_(sheet, row, map);

    var ssUrl = getSS_().getUrl() + '#gid=' + sheet.getSheetId() + '&range=A' + row;
    notifyAdmin_('💰 สลิปใหม่: ' + r['เลขที่สมัคร'] + ' ' + fullName_(r) + ' (' + money_(r['ยอดที่ต้องโอน']) + ' บาท)',
      'สลิป: ' + file.getUrl() + '\nตรวจยอดแล้วติ๊ก "ยืนยันชำระ" ในชีต: ' + ssUrl,
      emailShell_('มีสลิปใหม่รอตรวจ', r['เลขที่สมัคร'] + ' · ' + fullName_(r),
        'ยอดที่ต้องได้รับ: <b>' + money_(r['ยอดที่ต้องโอน']) + ' บาท</b><br><br>' +
        button_(file.getUrl(), 'ดูสลิป') + ' &nbsp; ' + button_(ssUrl, 'เปิดชีตเพื่อยืนยัน', CONFIG.THEME.ACCENT) +
        '<p style="font-size:13px;color:' + CONFIG.THEME.MUTED + '">ตรวจยอดเข้าบัญชีแล้วติ๊กช่อง "ยืนยันชำระ" ระบบจะออกใบเสร็จ/ใบกำกับภาษีและส่งให้ผู้สมัครอัตโนมัติ</p>'));
    return { ok: true, at: thaiDateTime_(new Date()) };
  } finally {
    lock.releaseLock();
  }
}

