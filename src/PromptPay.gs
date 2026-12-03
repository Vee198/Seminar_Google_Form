/**
 * PromptPay — สร้าง payload มาตรฐาน EMVCo (Thai QR Payment) พร้อมยอดเงิน
 * และแปลงเป็นภาพ QR (PNG blob)
 */

function promptPayPayload_(id, amount) {
  var target = String(id).replace(/[^0-9]/g, '');
  var subTag;
  if (target.length >= 15) {
    subTag = '03';                                   // e-Wallet ID
  } else if (target.length >= 13) {
    subTag = '02';                                   // เลขประจำตัวผู้เสียภาษี / บัตรประชาชน
  } else {
    subTag = '01';                                   // เบอร์มือถือ → 0066XXXXXXXXX
    target = ('0000000000000' + target.replace(/^0/, '66')).slice(-13);
  }

  function f(tag, value) {
    var len = ('00' + value.length).slice(-2);
    return tag + len + value;
  }

  var merchant = f('00', 'A000000677010111') + f(subTag, target);
  var payload =
    f('00', '01') +
    f('01', amount ? '12' : '11') +                  // 12 = ใช้ครั้งเดียว/มียอด, 11 = ใช้ซ้ำ
    f('29', merchant) +
    f('53', '764') +                                 // THB
    (amount ? f('54', Number(amount).toFixed(2)) : '') +
    f('58', 'TH') +
    '6304';
  return payload + crc16_(payload);
}

/** CRC16-CCITT (poly 0x1021, init 0xFFFF) */
function crc16_(str) {
  var crc = 0xFFFF;
  for (var i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (var j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return ('0000' + crc.toString(16).toUpperCase()).slice(-4);
}

/**
 * สร้างภาพ QR เป็น PNG blob (ใช้บริการสร้าง QR ภายนอก มีสำรอง 2 แห่ง)
 * สีโมดูลเป็นกรมท่าตามธีม
 */
function qrBlob_(text, size, name) {
  size = size || 480;
  var dark = CONFIG.THEME.NAVY.replace('#', '');
  var urls = [
    'https://quickchart.io/qr?size=' + size + '&margin=2&ecLevel=M&dark=' + dark +
      '&text=' + encodeURIComponent(text),
    'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size +
      '&margin=8&color=' + dark + '&data=' + encodeURIComponent(text)
  ];
  for (var i = 0; i < urls.length; i++) {
    try {
      var res = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) {
        return res.getBlob().setName((name || 'qr') + '.png');
      }
    } catch (e) { /* ลองแหล่งถัดไป */ }
  }
  throw new Error('สร้าง QR ไม่สำเร็จ');
}

function blobToDataUri_(blob) {
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

/** ทดสอบ: รันแล้วดู Log ว่า payload ถูกต้อง */
function testPromptPay() {
  var p = promptPayPayload_(CONFIG.PAYMENT.PROMPTPAY_ID, CONFIG.FEE.PRICE);
  Logger.log(p);
}
