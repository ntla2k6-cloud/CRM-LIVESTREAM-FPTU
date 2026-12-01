import { classifyComment, extractPhone, extractMajor, HOT_LEAD_SCORE } from './comment-classifier.js';

describe('extractPhone', () => {
  it.each([
    ['sdt em 0912345678 nha', '0912345678'],
    ['zalo 091 234 5678', '0912345678'],
    ['0912.345.678', '0912345678'],
    ['+84912345678', '0912345678'],
    ['84 912 345 678 ạ', '0912345678'],
    ['038-123-4567', '0381234567'],
  ])('%s → %s', (input, expected) => {
    expect(extractPhone(input)).toBe(expected);
  });

  it.each(['0212345678', '091234567', 'học phí 2024 bao nhiêu', '1A', ''])('không nhận nhầm: %s', (input) => {
    expect(extractPhone(input)).toBeNull();
  });
});

describe('extractMajor', () => {
  it('nhận diện ngành', () => {
    expect(extractMajor('em muốn học ngành ai ạ')).toBe('Trí tuệ nhân tạo');
    expect(extractMajor('cntt ra trường làm gì')).toBe('Công nghệ thông tin');
    expect(extractMajor('thiết kế đồ họa có thi vẽ không')).toBe('Thiết kế đồ họa');
  });

  it('không nhầm đại từ "ai" / chữ "sẽ" không dấu', () => {
    expect(extractMajor('ai biết không')).toBeNull();
    expect(extractMajor('em se xem live tiep')).toBeNull();
  });
});

describe('classifyComment', () => {
  it.each(['A', '1A', '1.a', '2-b', '3 c'])('đáp án minigame: %s', (input) => {
    expect(classifyComment(input).category).toBe('QUIZ');
  });

  it('comment có SĐT là lead nóng', () => {
    const r = classifyComment('Cho em xin tư vấn ngành CNTT, sđt 0987654321');
    expect(r.category).toBe('LEAD');
    expect(r.intent).toBe('ADMISSION_PHONE');
    expect(r.phone).toBe('0987654321');
    expect(r.major).toBe('Công nghệ thông tin');
    expect(r.score).toBeGreaterThanOrEqual(HOT_LEAD_SCORE);
  });

  it('hỏi tư vấn không có SĐT vẫn là LEAD', () => {
    expect(classifyComment('cho em xin tư vấn với ạ')).toMatchObject({ category: 'LEAD', intent: 'ADMISSION_CONTACT' });
  });

  it('hỏi học phí là ADMISSION', () => {
    expect(classifyComment('học phí 1 năm bao nhiêu ạ')).toMatchObject({ category: 'ADMISSION', intent: 'ADMISSION_TUITION' });
  });

  it('không bắt nhầm chữ chứa "it"/"dk" bên trong từ khác', () => {
    expect(classifyComment('hôm nay vui quá').category).toBe('CHAT');
    expect(classifyComment('kidk kitty').category).toBe('CHAT');
  });

  it('spam link', () => {
    expect(classifyComment('xem tại https://abc.com').category).toBe('SPAM');
  });

  it('câu hỏi chung', () => {
    expect(classifyComment('mc tên gì vậy?').category).toBe('QUESTION');
  });
});

describe('bộ keyword mới (file Excel)', () => {
  const c = (t: string) => classifyComment(t);

  it.each([
    ['Trường mk tuyển sinh bn điểm v', 'ADMISSION_REQUIREMENT'],
    ['Em 9.0 có hb hông', 'ADMISSION_SCHOLARSHIP'],
    ['Năm nay có hb không anh', 'ADMISSION_SCHOLARSHIP'],
    ['Trường có ct đi nước ngoài free hông', 'ADMISSION_INTERNATIONAL'],
    ['hp 1 ky bn vay a', 'ADMISSION_TUITION'],
    ['ra trường làm gì vậy anh', 'ADMISSION_CAREER'],
    ['ktx có máy lạnh ko', 'ADMISSION_DORM'],
    ['em mất gốc tiếng anh có theo kịp không', 'ADMISSION_ENGLISH'],
    ['học phí cao quá nhà em khó khăn', 'ADMISSION_TUITION'],
    ['trường ở đâu vậy', 'ADMISSION_CAMPUS'],
    ['có clb gì không ạ', 'ADMISSION_STUDENT_LIFE'],
  ])('%s → %s', (text, intent) => {
    expect(c(text).intent).toBe(intent);
  });

  it('HOT: tư vấn / đăng ký / muốn học FPT → LEAD', () => {
    expect(c('ib em với ạ')).toMatchObject({ category: 'LEAD', intent: 'ADMISSION_CONTACT' });
    expect(c('em muốn nộp hồ sơ nv1')).toMatchObject({ category: 'LEAD', intent: 'ADMISSION_REGISTER' });
    expect(c('năm sau em chốt fptu luôn')).toMatchObject({ category: 'LEAD', intent: 'ADMISSION_WANT' });
    expect(c('thích nhà Cóc quá')).toMatchObject({ category: 'LEAD', intent: 'ADMISSION_WANT' });
  });

  it('gõ không dấu vẫn nhận', () => {
    expect(c('hoc phi bao nhieu a').intent).toBe('ADMISSION_TUITION');
    expect(c('dang phan van giua cac truong').intent).toBe('ADMISSION_CONSIDERING');
  });

  it('ghi nhận cả nhóm tâm lý đi kèm', () => {
    const r = c('học phí cao quá, ba mẹ chưa đồng ý');
    expect(r.tags).toEqual(expect.arrayContaining(['ADMISSION_TUITION', 'CONCERN_FINANCE', 'CONCERN_FAMILY']));
  });

  it('không bắt nhầm từ thường', () => {
    for (const t of ['Hi', 'E chào mọi người nhaa', 'Mấy anh tên gì v', 'đâu ra vậy', 'về nhà thôi', 'vợ anh đâu', 'đâu rồi', 'ai biết không', 'ta đi thôi', '34'])
      expect(c(t).intent, t).toBeNull();
  });
});
