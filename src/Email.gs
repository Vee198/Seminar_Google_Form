/**
 * Email — เทมเพลตอีเมล HTML ธีมเดียวกับโปสเตอร์ (ใช้ table layout เพื่อให้แสดงผลถูกใน Gmail/Outlook)
 */

function emailShell_(heading, sub, bodyHtml) {
  var T = CONFIG.THEME, E = CONFIG.EVENT;
  return '' +
  '<div style="background:' + T.BG + ';padding:24px 0;font-family:Tahoma,Arial,sans-serif;color:' + T.TEXT + '">' +
  '<table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden;border:1px solid ' + T.BORDER + '">' +
  '<tr><td style="background:' + T.NAVY + ';padding:22px 28px;color:#fff">' +
    '<div style="font-size:12px;color:#BFD6F6">' + escapeHtml_(E.ORGANIZER) + '</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-top:6px">' + escapeHtml_(heading) + '</div>' +
    (sub ? '<div style="font-size:14px;color:#D8E6FA;margin-top:4px">' + escapeHtml_(sub) + '</div>' : '') +
  '</td></tr>' +
  '<tr><td style="height:4px;background:' + T.GOLD + ';line-height:4px;font-size:0">&nbsp;</td></tr>' +
  '<tr><td style="padding:24px 28px;font-size:15px;line-height:1.65">' + bodyHtml + '</td></tr>' +
  '<tr><td style="background:' + T.LIGHT + ';padding:16px 28px;font-size:12px;color:' + T.MUTED + '">' +
    '📞 ' + escapeHtml_(E.CONTACT_PHONE) + ' &nbsp;·&nbsp; LINE ' + escapeHtml_(E.CONTACT_LINE) +
    '<br>อีเมลนี้ส่งอัตโนมัติจากระบบลงทะเบียน กรุณาอย่าตอบกลับหากไม่จำเป็น' +
  '</td></tr></table></div>';
}

function eventCard_() {
  var T = CONFIG.THEME, E = CONFIG.EVENT;
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + T.LIGHT + ';border-radius:10px;margin:14px 0">' +
    '<tr><td style="padding:14px 16px;font-size:14px">' +
    '<b style="color:' + T.NAVY + '">' + escapeHtml_(E.TITLE) + '</b><br>' +
    '🗓 ' + escapeHtml_(E.DATE_TEXT) + ' &nbsp;⏰ ' + escapeHtml_(E.TIME_TEXT) + '<br>' +
    '📍 ' + escapeHtml_(E.VENUE) +
    '</td></tr></table>';
}

function button_(href, label, color) {
  return '<a href="' + href + '" style="display:inline-block;background:' + (color || CONFIG.THEME.PRIMARY) +
    ';color:#fff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:999px;font-size:15px">' +
    escapeHtml_(label) + '</a>';
}

function mailOptions_(extra) {
  var o = { name: CONFIG.EMAIL.SENDER_NAME };
  if (CONFIG.EMAIL.REPLY_TO) o.replyTo = CONFIG.EMAIL.REPLY_TO;
  Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
  return o;
}

// ---------- 1) ใบแจ้งหนี้ ----------
function sendInvoiceEmail_(r, pdfBlob) {
  var T = CONFIG.THEME;
  var ppBlob = qrBlob_(promptPayPayload_(CONFIG.PAYMENT.PROMPTPAY_ID, r['ยอดที่ต้องโอน']), 440, 'promptpay');
  var link = r['ลิงก์แนบสลิป'];
  var inline = { pp: ppBlob };
  var slipQrHtml = '';
  if (link) {
    inline.slip = qrBlob_(link, 300, 'slip');
    slipQrHtml = '<img src="cid:slip" width="130" height="130" alt="QR แนบสลิป" style="display:block;margin:0 auto 6px">';
  }

  var body =
    'เรียน คุณ' + escapeHtml_(r['ชื่อ']) + ' ' + escapeHtml_(r['นามสกุล']) + '<br><br>' +
    'ขอบคุณที่ลงทะเบียน เลขที่สมัครของท่านคือ <b style="color:' + T.PRIMARY + '">' + r['เลขที่สมัคร'] + '</b>' +
    eventCard_() +
    // Steps
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 16px;font-size:13px;text-align:center">' +
    '<tr>' + step_('1', 'ลงทะเบียน', true) + step_('2', 'ชำระเงิน', false, true) + step_('3', 'แนบสลิป') + step_('4', 'รับใบเสร็จ') + '</tr></table>' +
    // Payment card
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid ' + T.PRIMARY + ';border-radius:12px">' +
    '<tr><td style="padding:16px;text-align:center;width:50%;border-right:1px dashed ' + T.BORDER + '">' +
      '<div style="font-size:13px;color:' + T.MUTED + '">สแกนจ่าย PromptPay</div>' +
      '<img src="cid:pp" width="190" height="190" alt="PromptPay QR" style="display:block;margin:8px auto">' +
      '<div style="font-size:24px;font-weight:bold;color:' + T.NAVY + '">' + money_(r['ยอดที่ต้องโอน']) + ' ฿</div>' +
      '<div style="font-size:12px;color:' + T.MUTED + '">ชำระภายใน ' + thaiDate_(r['ครบกำหนดชำระ']) + '</div>' +
    '</td><td style="padding:16px;text-align:center">' +
      '<div style="font-size:13px;color:' + T.MUTED + '">โอนแล้ว? แนบสลิปที่นี่</div>' +
      '<div style="margin:10px 0">' + slipQrHtml + '</div>' +
      (link ? button_(link, '📎 แนบสลิปโอนเงิน', T.ACCENT) : '<i>ทีมงานจะส่งลิงก์แนบสลิปให้ภายหลัง</i>') +
    '</td></tr></table>' +
    '<p style="font-size:13px;color:' + T.MUTED + '">หรือโอนเข้า ' + escapeHtml_(CONFIG.PAYMENT.BANK_NAME) +
      ' เลขที่ <b>' + escapeHtml_(CONFIG.PAYMENT.BANK_ACCOUNT_NO) + '</b> ชื่อบัญชี ' + escapeHtml_(CONFIG.PAYMENT.ACCOUNT_NAME) +
      (Number(r['หัก ณ ที่จ่าย']) > 0 ? '<br>ยอดนี้หักภาษี ณ ที่จ่ายแล้ว กรุณาแนบหนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) มาพร้อมสลิป' : '') +
    '</p>' +
    '<p>ใบแจ้งหนี้เลขที่ <b>' + r['เลขที่ใบแจ้งหนี้'] + '</b> แนบมาในอีเมลนี้ เมื่อทีมงานตรวจสอบยอดแล้ว ระบบจะส่ง <b>ใบเสร็จรับเงิน/ใบกำกับภาษี</b> ให้ทางอีเมลอัตโนมัติ</p>';

  GmailApp.sendEmail(r['อีเมล'],
    '[' + r['เลขที่สมัคร'] + '] ใบแจ้งหนี้ค่าอบรม และวิธีชำระเงิน',
    'กรุณาเปิดอีเมลในรูปแบบ HTML',
    mailOptions_({
      htmlBody: emailShell_('ลงทะเบียนสำเร็จ 🎉', 'ขั้นตอนถัดไป: ชำระเงินและแนบสลิป', body),
      inlineImages: inline,
      attachments: [pdfBlob]
    }));
}

function step_(n, label, done, active) {
  var T = CONFIG.THEME;
  var bg = done ? T.SUCCESS : (active ? T.PRIMARY : '#C9D6EA');
  return '<td style="width:25%"><div style="width:30px;height:30px;line-height:30px;border-radius:50%;background:' + bg +
    ';color:#fff;font-weight:bold;margin:0 auto">' + (done ? '✓' : n) + '</div>' +
    '<div style="margin-top:4px;color:' + (active ? T.PRIMARY : T.MUTED) + ';font-weight:' + (active ? 'bold' : 'normal') + '">' + label + '</div></td>';
}

// ---------- 2) ใบเสร็จ ----------
function sendReceiptEmail_(r, pdfBlob) {
  var T = CONFIG.THEME;
  var body =
    'เรียน คุณ' + escapeHtml_(r['ชื่อ']) + ' ' + escapeHtml_(r['นามสกุล']) + '<br><br>' +
    'ทีมงานได้รับชำระเงินเรียบร้อยแล้ว ✅ ที่นั่งของท่านได้รับการยืนยัน' +
    eventCard_() +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">' +
    row2_('เลขที่สมัคร', r['เลขที่สมัคร']) +
    row2_('เลขที่ใบเสร็จ/ใบกำกับภาษี', r['เลขที่ใบเสร็จ']) +
    row2_('ยอดชำระ', money_(r['ยอดรวม']) + ' บาท') +
    '</table>' +
    '<p>ใบเสร็จรับเงิน/ใบกำกับภาษี (PDF) แนบมาในอีเมลนี้</p>' +
    '<p style="background:' + T.LIGHT + ';padding:12px 14px;border-radius:10px;font-size:14px">' +
    '<b>วันงาน:</b> กรุณาแสดงเลขที่สมัคร <b>' + r['เลขที่สมัคร'] + '</b> ที่จุดลงทะเบียน ' +
    'ท่านจะได้รับเอกสารแนวทางการเขียนแผนฟื้นฟูฐานะบุคคลธรรมดา</p>';

  var opt = mailOptions_({
    htmlBody: emailShell_('ยืนยันการชำระเงิน', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', body),
    attachments: [pdfBlob]
  });
  if (CONFIG.EMAIL.ETAX_CC) opt.cc = CONFIG.EMAIL.ETAX_CC;
  GmailApp.sendEmail(r['อีเมล'],
    '[' + r['เลขที่สมัคร'] + '] ใบเสร็จรับเงิน/ใบกำกับภาษี เลขที่ ' + r['เลขที่ใบเสร็จ'],
    'กรุณาเปิดอีเมลในรูปแบบ HTML', opt);
}

function row2_(k, v) {
  return '<tr><td style="padding:6px 0;color:' + CONFIG.THEME.MUTED + '">' + k + '</td>' +
    '<td style="padding:6px 0;text-align:right;font-weight:bold">' + escapeHtml_(v) + '</td></tr>';
}

// ---------- 3) เตือนชำระ ----------
function sendReminderEmail_(r) {
  var link = r['ลิงก์แนบสลิป'];
  var body =
    'เรียน คุณ' + escapeHtml_(r['ชื่อ']) + '<br><br>' +
    'ระบบยังไม่พบหลักฐานการชำระเงินสำหรับเลขที่สมัคร <b>' + r['เลขที่สมัคร'] + '</b> ' +
    'ยอด <b>' + money_(r['ยอดที่ต้องโอน']) + ' บาท</b><br>ที่นั่งมีจำนวนจำกัด กรุณาชำระและแนบสลิปเพื่อยืนยันที่นั่ง' +
    eventCard_() +
    (link ? '<div style="text-align:center;margin:18px 0">' + button_(link, 'ชำระเงิน / แนบสลิป', CONFIG.THEME.ACCENT) + '</div>' : '') +
    '<p style="font-size:13px;color:' + CONFIG.THEME.MUTED + '">หากชำระแล้ว ขออภัยในความไม่สะดวก กรุณาแนบสลิปผ่านลิงก์ด้านบน</p>';
  GmailApp.sendEmail(r['อีเมล'], '[' + r['เลขที่สมัคร'] + '] แจ้งเตือนการชำระค่าอบรม',
    'กรุณาเปิดอีเมลในรูปแบบ HTML',
    mailOptions_({ htmlBody: emailShell_('แจ้งเตือนการชำระเงิน', '', body) }));
}

// ---------- 4) แจ้งแอดมิน ----------
function notifyAdmin_(subject, text, htmlBody) {
  var to = CONFIG.EMAIL.ADMIN_EMAIL;
  if (!to || /^TODO/.test(to)) to = Session.getEffectiveUser().getEmail();
  var opt = mailOptions_({});
  if (htmlBody) opt.htmlBody = htmlBody;
  GmailApp.sendEmail(to, subject, text, opt);
}
