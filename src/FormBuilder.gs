/**
 * FormBuilder — สร้าง Google Form ทั้งหมด (คำถาม, Section, การแตกเส้นทาง, Validation)
 * ชื่อคำถามเก็บใน Q เพื่อให้ตัวรับคำตอบจับคู่ได้ถูกต้อง — ถ้าแก้ข้อความคำถาม ให้แก้ที่นี่ที่เดียว
 */
var Q = {
  PREFIX: 'คำนำหน้าชื่อ',
  FIRST: 'ชื่อ',
  LAST: 'นามสกุล',
  EMAIL: 'อีเมล (ใช้รับใบแจ้งหนี้และใบเสร็จ)',
  PHONE: 'เบอร์โทรศัพท์มือถือ',
  LINE: 'LINE ID (ถ้ามี)',
  PROFESSION: 'กลุ่มวิชาชีพ',
  ORG: 'หน่วยงาน / บริษัท / สำนักงาน',
  POSITION: 'ตำแหน่ง',
  TOPICS: 'หัวข้อที่สนใจเป็นพิเศษ',
  QUESTION: 'คำถามที่อยากถามวิทยากรล่วงหน้า',
  SOURCE: 'ทราบข่าวการอบรมจากช่องทางใด',
  BILL_TYPE: 'ต้องการออกใบเสร็จรับเงิน/ใบกำกับภาษีในนาม',
  P_NAME: 'ชื่อ-นามสกุล ที่ใช้ออกใบกำกับภาษี',
  P_TAXID: 'เลขประจำตัวประชาชน 13 หลัก',
  P_ADDR: 'ที่อยู่สำหรับออกใบกำกับภาษี (บุคคล)',
  C_NAME: 'ชื่อนิติบุคคล (ตามที่จดทะเบียน)',
  C_TAXID: 'เลขประจำตัวผู้เสียภาษีนิติบุคคล 13 หลัก',
  C_BRANCH: 'สำนักงานใหญ่ / สาขา',
  C_ADDR: 'ที่อยู่สำหรับออกใบกำกับภาษี (นิติบุคคล)',
  CONSENT: 'ความยินยอมด้านข้อมูลส่วนบุคคล (PDPA)'
};

var BILL_PERSON = 'บุคคลธรรมดา (ชื่อตนเอง)';
var BILL_COMPANY = 'นิติบุคคล / บริษัท / สำนักงาน';

function buildForm_() {
  var E = CONFIG.EVENT;
  var amt = calcAmounts_(false);

  var form = FormApp.create(E.TITLE);
  form.setTitle(E.TITLE)
    .setDescription(formDescription_(E.CAPACITY))
    .setProgressBar(true)
    .setCollectEmail(false)
    .setAllowResponseEdits(false)
    .setLimitOneResponsePerUser(false)
    .setShowLinkToRespondAgain(false)
    .setConfirmationMessage(
      '✅ ลงทะเบียนเรียบร้อยแล้ว\n\n' +
      'ระบบได้ส่ง "ใบแจ้งหนี้ + QR PromptPay + ลิงก์แนบสลิป" ไปที่อีเมลของท่านภายใน 1–2 นาที\n' +
      'หากไม่พบ กรุณาตรวจสอบในโฟลเดอร์ Spam/Promotions\n\n' +
      'สอบถาม: ' + E.CONTACT_PHONE + ' | LINE ' + E.CONTACT_LINE);

  // ===== Section 1: ข้อมูลผู้สมัคร =====
  form.addSectionHeaderItem()
    .setTitle('① ข้อมูลผู้เข้าอบรม')
    .setHelpText('กรุณากรอกข้อมูลจริง ใช้สำหรับป้ายชื่อและใบประกาศ');

  form.addListItem().setTitle(Q.PREFIX).setRequired(true)
    .setChoiceValues(['นาย', 'นาง', 'นางสาว', 'ดร.', 'ผศ.', 'รศ.', 'ศ.', 'อื่น ๆ']);

  form.addTextItem().setTitle(Q.FIRST).setRequired(true);
  form.addTextItem().setTitle(Q.LAST).setRequired(true);

  form.addTextItem().setTitle(Q.EMAIL).setRequired(true)
    .setHelpText('ระบบจะส่งเอกสารทั้งหมดไปที่อีเมลนี้')
    .setValidation(FormApp.createTextValidation()
      .requireTextIsEmail()
      .setHelpText('รูปแบบอีเมลไม่ถูกต้อง')
      .build());

  form.addTextItem().setTitle(Q.PHONE).setRequired(true)
    .setHelpText('ตัวเลข 10 หลัก เช่น 0812345678')
    .setValidation(FormApp.createTextValidation()
      .requireTextMatchesPattern('^0[0-9]{9}$')
      .setHelpText('กรุณากรอกเบอร์มือถือ 10 หลัก ไม่ต้องมีขีด')
      .build());

  form.addTextItem().setTitle(Q.LINE).setRequired(false);

  var prof = form.addMultipleChoiceItem().setTitle(Q.PROFESSION).setRequired(true);
  prof.setChoices([
    prof.createChoice('ทนายความ / นิติกร'),
    prof.createChoice('นักบัญชี / ผู้สอบบัญชี'),
    prof.createChoice('ผู้เชี่ยวชาญการเงิน / ธนาคาร'),
    prof.createChoice('ผู้บริหาร / เจ้าของกิจการ')
  ]).showOtherOption(true);

  form.addTextItem().setTitle(Q.ORG).setRequired(true);
  form.addTextItem().setTitle(Q.POSITION).setRequired(false);

  // ===== Section 2: ความสนใจ =====
  form.addPageBreakItem()
    .setTitle('② ความสนใจและคำถามถึงวิทยากร')
    .setHelpText('วิทยากรทั้งสองท่านเคยร่วมพิจารณา พ.ร.บ.ล้มละลายฉบับใหม่ — ส่งคำถามล่วงหน้าเพื่อให้ตอบได้ตรงประเด็น');

  form.addCheckboxItem().setTitle(Q.TOPICS).setRequired(false)
    .setChoiceValues([
      'ตัวเลขทางการเงินพื้นฐานเพื่อการฟื้นฟู (40%)',
      'กลไกฟื้นฟูผ่านศาลล้มละลาย (60%)',
      'การเขียนแผนฟื้นฟูฐานะบุคคลธรรมดา',
      'ประเด็นเปลี่ยนแปลงใน พ.ร.บ.ล้มละลายฉบับใหม่'
    ]);

  form.addParagraphTextItem().setTitle(Q.QUESTION).setRequired(false)
    .setHelpText('ไม่บังคับ');

  form.addCheckboxItem().setTitle(Q.SOURCE).setRequired(false)
    .setChoiceValues(['เพจ Facebook', 'LINE', 'เพื่อน / คนรู้จัก', 'สภาทนายความ / สภาวิชาชีพบัญชี', 'อีเมล'])
    .showOtherOption(true);

  // ===== Section 3: ประเภทใบกำกับภาษี (แตกเส้นทาง) =====
  var billPage = form.addPageBreakItem()
    .setTitle('③ ข้อมูลออกใบเสร็จรับเงิน / ใบกำกับภาษี')
    .setHelpText('ค่าอบรม ' + money_(amt.total) + ' บาท/ท่าน (รวม VAT ' + Math.round(CONFIG.FEE.VAT_RATE * 100) + '% แล้ว)');
  var billType = form.addMultipleChoiceItem().setTitle(Q.BILL_TYPE).setRequired(true);

  // Section 3A บุคคล
  var personPage = form.addPageBreakItem().setTitle('③-A ออกในนามบุคคลธรรมดา');
  form.addTextItem().setTitle(Q.P_NAME).setRequired(true);
  form.addTextItem().setTitle(Q.P_TAXID).setRequired(true)
    .setValidation(FormApp.createTextValidation()
      .requireTextMatchesPattern('^[0-9]{13}$')
      .setHelpText('ตัวเลข 13 หลัก ไม่ต้องมีขีด').build());
  form.addParagraphTextItem().setTitle(Q.P_ADDR).setRequired(true);

  // Section 3B นิติบุคคล
  var companyPage = form.addPageBreakItem().setTitle('③-B ออกในนามนิติบุคคล');
  form.addTextItem().setTitle(Q.C_NAME).setRequired(true);
  form.addTextItem().setTitle(Q.C_TAXID).setRequired(true)
    .setValidation(FormApp.createTextValidation()
      .requireTextMatchesPattern('^[0-9]{13}$')
      .setHelpText('ตัวเลข 13 หลัก ไม่ต้องมีขีด').build());
  form.addTextItem().setTitle(Q.C_BRANCH).setRequired(true)
    .setHelpText('เช่น "สำนักงานใหญ่" หรือ "สาขาที่ 00001"');
  form.addParagraphTextItem().setTitle(Q.C_ADDR).setRequired(true);
  if (CONFIG.FEE.ALLOW_WHT_FOR_COMPANY) {
    companyPage.setHelpText('นิติบุคคลหักภาษี ณ ที่จ่าย ' + Math.round(CONFIG.FEE.WHT_RATE * 100) +
      '% ได้ — ยอดโอนสุทธิจะแสดงในใบแจ้งหนี้');
  }

  // ===== Section 4: ยืนยัน =====
  var finalPage = form.addPageBreakItem()
    .setTitle('④ ยืนยันการสมัคร')
    .setHelpText('หลังกดส่ง ท่านจะได้รับอีเมล: ใบแจ้งหนี้ (PDF) + QR PromptPay + ลิงก์/QR สำหรับแนบสลิป\n' +
      'เมื่อทีมงานตรวจสอบยอดแล้ว ระบบจะส่งใบเสร็จรับเงิน/ใบกำกับภาษีให้อัตโนมัติ');

  form.addCheckboxItem().setTitle(Q.CONSENT).setRequired(true)
    .setChoiceValues(['ข้าพเจ้ายินยอมให้ผู้จัดเก็บและใช้ข้อมูลข้างต้น เพื่อการจัดอบรม การออกเอกสารทางการเงิน และการติดต่อเกี่ยวกับงานนี้เท่านั้น']);

  // เส้นทาง: บุคคล → 3A → ④ ; นิติบุคคล → 3B → ④
  billType.setChoices([
    billType.createChoice(BILL_PERSON, personPage),
    billType.createChoice(BILL_COMPANY, companyPage)
  ]);
  // หมายเหตุ: setGoToPage บน PageBreak = "หลังจบ Section ก่อนหน้า page break นี้ ให้ไปที่..."
  // จึงตั้งที่ companyPage เพื่อให้จบ 3A แล้วข้าม 3B ไป ④
  companyPage.setGoToPage(finalPage);

  return form;
}

function formDescription_(seatsLeft) {
  var E = CONFIG.EVENT;
  var amt = calcAmounts_(false);
  return [
    E.ORGANIZER,
    '',
    '📌 ' + E.SUBTITLE,
    '🗓  ' + E.DATE_TEXT + '  |  ⏰ ' + E.TIME_TEXT,
    '📍 ' + E.VENUE,
    '💳 ค่าอบรม ' + money_(amt.total) + ' บาท/ท่าน (รวม VAT) — ชำระผ่าน QR PromptPay',
    '',
    '🎓 วิทยากร',
    '• ด้านการเงินเพื่อเตรียมการฟื้นฟู — อดีตกรรมการธนาคารพาณิชย์',
    '• ด้านกลไกฟื้นฟูผ่านศาลล้มละลาย — อดีตอธิบดีศาลล้มละลายกลาง',
    '',
    '📄 ผู้เข้าอบรมได้รับ: เอกสารแนวทางการเขียนแผนฟื้นฟูฐานะบุคคลธรรมดา',
    '',
    '🔥 รับจำนวนจำกัด ' + E.CAPACITY + ' ท่าน — เหลือ ' + seatsLeft + ' ที่นั่ง',
    '',
    'ขั้นตอน: ① กรอกฟอร์ม → ② รับอีเมลใบแจ้งหนี้ + QR → ③ โอนและแนบสลิป → ④ รับใบเสร็จ/ใบกำกับภาษีทางอีเมล'
  ].join('\n');
}

/** อัปเดตจำนวนที่นั่งคงเหลือ และปิดรับเมื่อเต็ม */
function refreshSeats_() {
  var form = FormApp.openById(prop_('FORM_ID'));
  var used = countActiveRegistrations_();
  var left = Math.max(0, CONFIG.EVENT.CAPACITY - used);
  form.setDescription(formDescription_(left));
  if (left <= 0 && form.isAcceptingResponses()) {
    form.setAcceptingResponses(false)
      .setCustomClosedFormMessage('ขออภัย ที่นั่งเต็มแล้ว (' + CONFIG.EVENT.CAPACITY +
        ' ท่าน) ติดตามรอบถัดไปได้ทางเพจ ' + CONFIG.EVENT.FACEBOOK_PAGE);
  }
  return left;
}

function countActiveRegistrations_() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var st = sheet.getRange(2, col_('สถานะ'), last - 1, 1).getValues();
  return st.filter(function (r) { return r[0] && r[0] !== STATUS.CANCELLED; }).length;
}
