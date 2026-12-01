// Nhãn tiếng Việt cho ý định lead (Lead.intent do backend comment-classifier gán theo bộ keyword
// backend/src/comment-engine/lead-keywords.ts — thêm nhóm mới ở đó thì thêm nhãn ở đây)
export const INTENT_LABELS: Record<string, string> = {
  ADMISSION_PHONE: 'Để lại SĐT trên LIVE',
  ADMISSION_CONTACT: 'Cần tư vấn / liên hệ',
  ADMISSION_REGISTER: 'Muốn đăng ký / nhập học',
  ADMISSION_WANT: 'Muốn học FPT',
  ADMISSION_TUITION: 'Hỏi học phí',
  ADMISSION_SCHOLARSHIP: 'Hỏi học bổng',
  ADMISSION_REQUIREMENT: 'Hỏi xét tuyển',
  ADMISSION_CONSIDERING: 'Đang phân vân / so sánh trường',
  CONCERN_FINANCE: 'Lo về tài chính',
  ADMISSION_MAJOR: 'Hỏi về ngành học',
  ADMISSION_ENGLISH: 'Hỏi tiếng Anh đầu vào',
  ADMISSION_CAREER: 'Hỏi việc làm / thực tập',
  CONCERN_ABILITY: 'Lo về năng lực học',
  CONCERN_FAMILY: 'Cần thuyết phục gia đình',
  CONCERN_FUTURE: 'Lo về tương lai nghề nghiệp',
  ADMISSION_GUIDANCE: 'Cần định hướng chọn ngành',
  ADMISSION_PROGRAM: 'Hỏi chương trình đào tạo',
  ADMISSION_QUALITY: 'Hỏi chất lượng / bằng cấp',
  ADMISSION_INTERNATIONAL: 'Hỏi chương trình quốc tế',
  ADMISSION_DORM: 'Hỏi ký túc xá / chỗ ở',
  ADMISSION_CAMPUS: 'Hỏi cơ sở / đi lại / tham quan',
  ADMISSION_STUDENT_LIFE: 'Hỏi đời sống sinh viên',
  HOT: 'Để lại SĐT',
  WARM: 'Quan tâm tuyển sinh',
};

export const intentLabel = (v?: string | null) => (v ? INTENT_LABELS[v] || v : 'Quan tâm tuyển sinh');
