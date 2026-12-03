/**
 * Utils — ฟังก์ชันช่วยเหลือ: Properties, คอลัมน์ชีต, วันที่ไทย, จำนวนเงิน, บาทเป็นตัวอักษร, เลขเอกสาร
 */

// ---------- Script Properties ----------
function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}
function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value));
}

// ---------- ชีต & คอลัมน์ ----------
var COLS = [
  'เลขที่สมัคร', 'วันเวลาสมัคร', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'อีเมล', 'โทรศัพท์', 'LINE ID',
  'กลุ่มวิชาชีพ', 'หน่วยงาน', 'ตำแหน่ง', 'หัวข้อที่สนใจ', 'คำถามถึงวิทยากร',
  'ออกใบกำกับในนาม', 'ชื่อผู้ซื้อ (ใบกำกับ)', 'เลขประจำตัวผู้เสียภาษี', 'สาขา', 'ที่อยู่ (ใบกำกับ)',
  'มูลค่าก่อน VAT', 'VAT', 'ยอดรวม', 'หัก ณ ที่จ่าย', 'ยอดที่ต้องโอน',
  'เลขที่ใบแจ้งหนี้', 'ไฟล์ใบแจ้งหนี้', 'ครบกำหนดชำระ',
  'Token', 'ลิงก์แนบสลิป', 'ไฟล์สลิป', 'เวลาแนบสลิป',
  'ยืนยันชำระ', 'เลขที่ใบเสร็จ', 'ไฟล์ใบเสร็จ', 'วันที่ออกใบเสร็จ',
  'สถานะ', 'หมายเหตุ'
];

var STATUS = {
  PENDING_PAYMENT: 'รอชำระเงิน',
  SLIP_UPLOADED: 'แนบสลิปแล้ว รอตรวจสอบ',
  PAID: 'ชำระแล้ว ออกใบเสร็จแล้ว',
  CANCELLED: 'ยกเลิก',
  ERROR: 'ผิดพลาด'
};

function col_(name) {
  var i = COLS.indexOf(name);
  if (i < 0) throw new Error('ไม่พบคอลัมน์: ' + name);
  return i + 1;
}

function getSS_() {
  var id = prop_('SPREADSHEET_ID');
  if (!id) throw new Error('ยังไม่ได้รัน setup()');
  return SpreadsheetApp.openById(id);
}
function getSheet_() {
  return getSS_().getSheetByName(CONFIG.SHEET_NAME);
}

/** อ่านแถวเป็น object {ชื่อคอลัมน์: ค่า} */
function readRow_(sheet, row) {
  var values = sheet.getRange(row, 1, 1, COLS.length).getValues()[0];
  var obj = { _row: row };
  COLS.forEach(function (c, i) { obj[c] = values[i]; });
  return obj;
}

/** เขียนหลายคอลัมน์ของแถวเดียว */
function writeCells_(sheet, row, map) {
  Object.keys(map).forEach(function (k) {
    sheet.getRange(row, col_(k)).setValue(map[k]);
  });
}

function findRowBy_(colName, value) {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var vals = sheet.getRange(2, col_(colName), last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]) === String(value)) return i + 2;
  }
  return null;
}

// ---------- วันที่ไทย ----------
var TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

function thaiDate_(d) {
  d = d ? new Date(d) : new Date();
  var day = Number(Utilities.formatDate(d, CONFIG.TIMEZONE, 'd'));
  var m = Number(Utilities.formatDate(d, CONFIG.TIMEZONE, 'M'));
  var y = Number(Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy')) + 543;
  return day + ' ' + TH_MONTHS[m - 1] + ' ' + y;
}
function thaiDateTime_(d) {
  d = d ? new Date(d) : new Date();
  return thaiDate_(d) + ' ' + Utilities.formatDate(d, CONFIG.TIMEZONE, 'HH:mm') + ' น.';
}
function beYear_() {
  return Number(Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy')) + 543;
}

// ---------- เงิน ----------
function round2_(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

function money_(n) {
  var s = round2_(n).toFixed(2);
  var parts = s.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

/** คำนวณยอดเงิน — isCompany ใช้เพื่อคิดหัก ณ ที่จ่าย */
function calcAmounts_(isCompany) {
  var f = CONFIG.FEE;
  var base, vat, total;
  if (f.PRICE_INCLUDES_VAT) {
    total = round2_(f.PRICE);
    base = round2_(total / (1 + f.VAT_RATE));
    vat = round2_(total - base);
  } else {
    base = round2_(f.PRICE);
    vat = round2_(base * f.VAT_RATE);
    total = round2_(base + vat);
  }
  var wht = (isCompany && f.ALLOW_WHT_FOR_COMPANY) ? round2_(base * f.WHT_RATE) : 0;
  return { base: base, vat: vat, total: total, wht: wht, net: round2_(total - wht) };
}

/** แปลงจำนวนเงินเป็นตัวอักษรภาษาไทย เช่น 3,500.00 → "สามพันห้าร้อยบาทถ้วน" */
function bahtText_(amount) {
  var nums = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  var units = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

  function readInt(nStr) {
    nStr = nStr.replace(/^0+/, '');
    if (!nStr) return '';
    if (nStr.length > 6) {
      var head = nStr.slice(0, nStr.length - 6);
      var tail = nStr.slice(-6);
      var t = readInt(tail);
      return readInt(head) + 'ล้าน' + (t === 'หนึ่ง' ? 'เอ็ด' : t);
    }
    var out = '';
    var len = nStr.length;
    for (var i = 0; i < len; i++) {
      var d = Number(nStr[i]);
      var pos = len - i - 1;
      if (d === 0) continue;
      if (pos === 1 && d === 1) out += 'สิบ';
      else if (pos === 1 && d === 2) out += 'ยี่สิบ';
      else if (pos === 0 && d === 1 && len > 1) out += 'เอ็ด';
      else out += nums[d] + units[pos];
    }
    return out;
  }

  var fixed = round2_(amount).toFixed(2).split('.');
  var baht = readInt(fixed[0]);
  var satang = readInt(fixed[1]);
  if (!baht && !satang) return 'ศูนย์บาทถ้วน';
  return (baht ? baht + 'บาท' : '') + (satang ? satang + 'สตางค์' : 'ถ้วน');
}

// ---------- เลขเอกสาร (กันชนกันด้วย Lock) ----------
function nextNumber_(prefix) {
  var key = 'SEQ_' + prefix + '_' + beYear_();
  var n = Number(prop_(key) || 0) + 1;
  setProp_(key, n);
  var pad = ('0000000' + n).slice(-CONFIG.DOC.PAD);
  return prefix + beYear_() + '-' + pad;   // เช่น INV2570-0001
}

function makeToken_() {
  return Utilities.getUuid().replace(/-/g, '');
}

function escapeHtml_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fullName_(r) {
  return [r['คำนำหน้า'], r['ชื่อ'], r['นามสกุล']].filter(String).join(' ').replace(/\s+/g, ' ');
}

function webAppUrl_() {
  var url = CONFIG.WEBAPP_URL || prop_('WEBAPP_URL') || '';
  if (!url) {
    try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  }
  return url;
}

function slipLink_(token) {
  var base = webAppUrl_();
  return base ? base + '?t=' + token : '';
}
