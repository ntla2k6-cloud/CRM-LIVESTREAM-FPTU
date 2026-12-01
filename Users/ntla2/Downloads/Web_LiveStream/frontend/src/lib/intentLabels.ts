// Nhãn tiếng Việt cho ý định lead (Lead.intent do backend comment-classifier gán)
export const INTENT_LABELS: Record<string, string> = {
  ADMISSION_PHONE: 'Để lại SĐT trên LIVE',
  ADMISSION_CONTACT: 'Cần tư vấn / liên hệ',
  ADMISSION_REGISTER: 'Muốn đăng ký',
  ADMISSION_TUITION: 'Hỏi học phí / học bổng',
  ADMISSION_REQUIREMENT: 'Hỏi điều kiện xét tuyển',
  ADMISSION_DORM: 'Hỏi ký túc xá',
  ADMISSION_MAJOR: 'Hỏi về ngành học',
  HOT: 'Để lại SĐT',
  WARM: 'Quan tâm tuyển sinh',
};

export const intentLabel = (v?: string | null) => (v ? INTENT_LABELS[v] || v : 'Quan tâm tuyển sinh');
