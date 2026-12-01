// Bộ keyword thu lead từ livestream TikTok (file "Bộ keyword thu lead từ livestream tiktok.xlsx", 4 sheet).
// Sửa/thêm keyword ở đây. Viết có dấu hoặc không dấu đều được: so khớp cả 2 dạng (xem comment-classifier.ts).
// score: HOT ≥ 50 (tư vấn/đăng ký rõ ràng) · WARM 15–20 (đang tìm hiểu, cân nhắc) · COLD 5–10 (quan tâm ban đầu).
// Comment có score ≥ 30 → category LEAD, thấp hơn → ADMISSION (vẫn tạo lead cho CSKH).

export type KeywordGroup = { intent: string; label: string; score: number; keywords: string[] };

export const KEYWORD_GROUPS: KeywordGroup[] = [
  // ── HOT: có nhu cầu tư vấn / đăng ký rõ ràng (sheet 1 nhóm 1, 5 + sheet 3 HOT + sheet 2 "Mong muốn nhập học")
  { intent: 'ADMISSION_CONTACT', label: 'Cần tư vấn / liên hệ', score: 50, keywords: [
    'tư vấn', 'tư vấn em', 'tư vấn giúp em', 'liên hệ em', 'inbox em', 'ib em', 'rep em', 'xin tư vấn', 'cần tư vấn', 'xin thông tin',
    'xin link', 'đăng ký tư vấn', 'liên hệ', 'inbox', 'số điện thoại', 'sđt', 'sdt', 'zalo', 'xin link đăng ký', 'đăng ký ở đâu',
  ] },
  { intent: 'ADMISSION_REGISTER', label: 'Muốn đăng ký / nhập học', score: 50, keywords: [
    'nhập học', 'đăng ký học', 'đăng ký', 'đăng kí', 'đăng ký ngay', 'nộp hồ sơ', 'làm hồ sơ', 'giữ chỗ', 'nguyện vọng', 'nguyện vọng 1',
    'nguyện vọng 2', 'trúng tuyển', 'đậu', 'rớt', 'thời gian nhập học', 'hạn đăng ký', 'muốn nhập học',
  ] },
  { intent: 'ADMISSION_WANT', label: 'Muốn học FPT', score: 50, keywords: [
    'muốn học', 'muốn vào', 'thích trường', 'thích fpt', 'mê fpt', 'chọn fpt', 'chốt fpt', 'quyết định học', 'định học', 'dự định học',
    'năm sau vào', 'hẹn gặp ở fpt',
  ] },

  // ── WARM: đang tìm hiểu, cân nhắc
  { intent: 'ADMISSION_TUITION', label: 'Hỏi học phí', score: 20, keywords: [
    'học phí', 'học fí', 'bao nhiêu tiền', 'nhiêu tiền', 'tiền học', 'đóng tiền', 'một kỳ bao nhiêu', '1 kỳ bao nhiêu', 'một năm bao nhiêu',
    '1 năm bao nhiêu', 'tổng học phí', 'học phí toàn khóa', 'tăng học phí', 'học phí bao nhiêu',
  ] },
  { intent: 'ADMISSION_SCHOLARSHIP', label: 'Hỏi học bổng', score: 20, keywords: [
    'học bổng', 'scholarship', 'săn học bổng', 'thi học bổng', 'xét học bổng', 'điều kiện học bổng', 'giữ học bổng', 'miễn giảm',
    'học bổng toàn phần', 'học bổng 50%', 'học bổng 100%',
  ] },
  { intent: 'ADMISSION_REQUIREMENT', label: 'Hỏi xét tuyển', score: 20, keywords: [
    'xét tuyển', 'tuyển sinh', 'điểm chuẩn', 'điểm sàn', 'đủ điểm', 'học bạ', 'top 50', 'schoolrank', 'đánh giá năng lực', 'đgnl',
    'tuyển thẳng', 'hoc ba', 'tổ hợp môn', 'khối thi', 'điều kiện xét tuyển', 'điểm bao nhiêu', 'điều kiện',
  ] },
  { intent: 'ADMISSION_CONSIDERING', label: 'Đang phân vân / so sánh trường', score: 20, keywords: [
    'phân vân', 'đang cân nhắc', 'đang tìm hiểu', 'chưa chọn trường', 'nên học không', 'có nên học', 'đáng học không', 'đáng tiền không',
    'so sánh', 'khác gì', 'hơn gì', 'trường nào tốt', 'nên chọn trường nào', 'fpt hay', 'chọn bên nào', 'trường nào ổn hơn', 'có phù hợp không',
  ] },
  { intent: 'CONCERN_FINANCE', label: 'Lo về tài chính', score: 20, keywords: [
    'đắt', 'mắc', 'học phí cao', 'không đủ tiền', 'nhà không khá giả', 'nhà khó khăn', 'áp lực tài chính', 'trả góp', 'vay học phí', 'hỗ trợ tài chính',
  ] },
  { intent: 'ADMISSION_MAJOR', label: 'Hỏi về ngành học', score: 15, keywords: [
    'chọn ngành', 'ngành học', 'chuyên ngành', 'học ngành gì', 'có ngành nào', 'ngành nào tốt', 'ngành nào dễ học', 'đổi ngành', 'chuyển ngành',
    'hợp ngành nào', 'học song ngành', 'ngành', 'nganh',
  ] },
  { intent: 'ADMISSION_ENGLISH', label: 'Hỏi tiếng Anh đầu vào', score: 15, keywords: [
    'ielts', 'toeic', 'mất gốc tiếng anh', 'yếu tiếng anh', 'không biết tiếng anh', 'tiếng anh dự bị', 'test tiếng anh', 'miễn tiếng anh',
    'chuẩn đầu ra', 'dự bị',
  ] },
  { intent: 'ADMISSION_CAREER', label: 'Hỏi việc làm / thực tập', score: 15, keywords: [
    'việc làm', 'xin việc', 'thất nghiệp', 'mức lương', 'lương', 'đầu ra', 'tuyển dụng', 'ra trường làm gì', 'dễ xin việc không',
    'cam kết việc làm', 'cơ hội nghề nghiệp', 'cơ hội việc làm', 'thực tập', 'ojt', 'internship', 'doanh nghiệp', 'thực tập có lương',
    'đi làm sớm', 'thực chiến', 'kỳ thực tập',
  ] },
  { intent: 'CONCERN_ABILITY', label: 'Lo về năng lực học', score: 15, keywords: [
    'học yếu', 'học dở', 'mất gốc', 'không giỏi toán', 'không giỏi anh', 'chưa biết code', 'chưa biết lập trình', 'sợ không theo kịp', 'sợ rớt môn',
  ] },
  { intent: 'CONCERN_FAMILY', label: 'Cần thuyết phục gia đình', score: 15, keywords: [
    'ba mẹ', 'bố mẹ', 'phụ huynh', 'không cho học', 'thuyết phục ba mẹ', 'ba mẹ chưa đồng ý',
  ] },
  { intent: 'CONCERN_FUTURE', label: 'Lo về tương lai nghề nghiệp', score: 15, keywords: [
    'sợ thất nghiệp', 'sợ không có việc', 'khó xin việc', 'ngành bão hòa', 'ai thay thế', 'sợ chọn sai ngành',
  ] },
  { intent: 'ADMISSION_GUIDANCE', label: 'Cần định hướng chọn ngành', score: 15, keywords: [
    'chưa biết học gì', 'không biết chọn ngành', 'không biết mình thích gì', 'hướng nghiệp', 'chọn sai ngành',
  ] },

  // ── COLD: quan tâm ban đầu
  { intent: 'ADMISSION_PROGRAM', label: 'Hỏi chương trình đào tạo', score: 10, keywords: [
    'chương trình học', 'đào tạo', 'giáo trình', 'môn học', 'tín chỉ', 'học kỳ', 'học mấy năm', 'học bao lâu', 'lịch học', 'học thực hành',
    'học lý thuyết', 'học online', 'thi cử', 'học lại', 'ai first', 'ai trong học tập', 'học với ai', 'ứng dụng ai', 'nghiên cứu khoa học',
    'công nghệ mới', 'chatgpt',
  ] },
  { intent: 'ADMISSION_QUALITY', label: 'Hỏi chất lượng / bằng cấp', score: 10, keywords: [
    'bằng cấp', 'bằng đại học', 'bằng tốt nghiệp', 'giá trị bằng', 'công nhận bằng', 'kiểm định', 'bằng quốc tế', 'tốt nghiệp', 'chất lượng',
    'giảng viên', 'giáo viên', 'dạy tốt không', 'uy tín', 'review trường', 'đánh giá trường', 'môi trường học tập',
  ] },
  { intent: 'ADMISSION_INTERNATIONAL', label: 'Hỏi chương trình quốc tế', score: 10, keywords: [
    'du học', 'trao đổi sinh viên', 'học kỳ nước ngoài', 'học nước ngoài', 'chuyển tiếp', 'giao lưu quốc tế', 'chương trình quốc tế', 'đi nước ngoài',
  ] },
  { intent: 'ADMISSION_DORM', label: 'Hỏi ký túc xá / chỗ ở', score: 10, keywords: [
    'ký túc xá', 'kí túc xá', 'dorm', 'phòng trọ', 'thuê trọ', 'tiền trọ', 'chỗ ở', 'ở nội trú', 'ở ngoại trú', 'ở ghép',
  ] },
  { intent: 'ADMISSION_CAMPUS', label: 'Hỏi cơ sở / đi lại / tham quan', score: 10, keywords: [
    'campus', 'cơ sở', 'địa chỉ', 'trường ở đâu', 'phòng học', 'phòng lab', 'thư viện', 'căn tin', 'sân bóng', 'phòng gym', 'wifi',
    'xe buýt', 'bus', 'xe đưa đón', 'gửi xe', 'đi lại', 'đường đi', 'xa nhà', 'gần nhà', 'di chuyển', 'shuttle bus', 'xa quá', 'khác tỉnh',
    'học xa', 'chuyển cơ sở', 'ở tỉnh', 'đi lại khó', 'tham quan', 'campus tour', 'open day', 'trải nghiệm trường', 'đến trường',
    'visit campus', 'đăng ký tham quan', 'học thử', 'campus đẹp', 'trường có gì',
  ] },
  { intent: 'ADMISSION_STUDENT_LIFE', label: 'Hỏi đời sống sinh viên', score: 5, keywords: [
    'clb', 'câu lạc bộ', 'sự kiện', 'event', 'hoạt động', 'ngoại khóa', 'vovinam', 'võ', 'nhạc cụ', 'văn nghệ', 'thể thao', 'tình nguyện',
    'sinh viên vui không', 'clb gì',
  ] },
];

/** Viết tắt / không dấu (sheet 4) → dạng chuẩn KHÔNG DẤU (so trên chữ đã bỏ dấu). Khớp nguyên từ. */
export const SLANG: Array<[string[], string]> = [
  [['bn', 'bnh', 'bnhieu', 'nhiu'], 'bao nhieu'],
  [['k', 'ko', 'kh', 'hok', 'hong', 'hem', 'khum'], 'khong'],
  [['dc'], 'duoc'],
  [['hp', 'hocphi', 'hoc fi'], 'hoc phi'],
  [['hb', 'hocbong'], 'hoc bong'],
  [['tv', 'tuvan', 'ib'], 'tu van'],
  [['dk', 'dangky', 'dang ki'], 'dang ky'],
  [['xt', 'xettuyen'], 'xet tuyen'],
  [['hocba'], 'hoc ba'],
  [['nv1'], 'nguyen vong 1'],
  [['nv2'], 'nguyen vong 2'],
  [['nv'], 'nguyen vong'],
  [['dh'], 'dai hoc'],
  [['ktx', 'ki tuc xa'], 'ky tuc xa'],
  [['fptu', 'fu', 'truong f', 'dai hoc f', 'truong coc', 'nha coc'], 'fpt'],
  [['ac', 'acj', 'anh cj', 'ad'], 'anh chi'],
  [['sv', 'sinhvien'], 'sinh vien'],
  [['hs', 'hocsinh'], 'hoc sinh'],
];
