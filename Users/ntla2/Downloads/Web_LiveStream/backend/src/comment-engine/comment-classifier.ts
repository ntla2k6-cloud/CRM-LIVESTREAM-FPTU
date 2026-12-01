// Phân loại comment livestream: QUIZ / LEAD / ADMISSION / SPAM / QUESTION / CHAT,
// đồng thời bóc tách SĐT và ngành quan tâm. Hàm thuần để test được.
// Bộ keyword: lead-keywords.ts (từ file Excel "Bộ keyword thu lead từ livestream tiktok").
import { KEYWORD_GROUPS, SLANG } from './lead-keywords.js';

export interface CommentClassification {
  category: string;
  intent: string | null;
  score: number;
  phone: string | null;
  major: string | null;
  /** Mọi nhóm nhu cầu/tâm lý khớp (intent chính = nhóm điểm cao nhất) */
  tags: string[];
}

// Điểm >= 80 được coi là lead nóng (CSKH hiển thị "HOT")
export const HOT_LEAD_SCORE = 80;
// Từ điểm này comment là LEAD (nhu cầu rõ ràng), thấp hơn là ADMISSION
const LEAD_CATEGORY_SCORE = 30;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
// Ranh giới từ cho tiếng Việt: \b của JS không hiểu chữ có dấu
const W = (body: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${body})(?=$|[^\\p{L}\\p{N}])`, 'iu');

/** Bỏ dấu tiếng Việt: "Học phí" → "hoc phi" */
export const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const hasAccent = (s: string) => stripAccents(s) !== s;

// Từ không dấu dễ trùng nghĩa với từ thường ("đầu ra" ≈ "đâu ra") → chỉ khớp khi gõ có dấu
const ACCENT_ONLY = new Set(['đầu ra']);

type Matcher = { accented?: RegExp; plain?: RegExp };
function compile(keyword: string): Matcher {
  const kw = keyword.toLowerCase().trim();
  const plain = stripAccents(kw);
  if (!hasAccent(kw)) return { plain: W(escapeRe(plain)) };
  // Có dấu: luôn khớp bản có dấu; bản không dấu chỉ khi đủ dài để không trùng từ khác ("đậu" ≠ "đâu", "võ" ≠ "vợ")
  return { accented: W(escapeRe(kw)), plain: plain.length >= 6 && !ACCENT_ONLY.has(kw) ? W(escapeRe(plain)) : undefined };
}

const GROUPS = KEYWORD_GROUPS.map((g) => ({ ...g, matchers: g.keywords.map(compile) }));
const SLANG_RE = SLANG.map(([from, to]) => ({ re: new RegExp(`(?:^|(?<=[^\\p{L}\\p{N}]))(?:${from.map(escapeRe).join('|')})(?=$|[^\\p{L}\\p{N}])`, 'giu'), to }));

/** Chữ thường có dấu + bản không dấu đã thay viết tắt (hp → hoc phi, ko → khong, fptu → fpt…) */
function prepare(text: string) {
  const accented = text.toLowerCase().normalize('NFC').trim();
  let plain = stripAccents(accented);
  for (const { re, to } of SLANG_RE) plain = plain.replace(re, to);
  return { accented, plain };
}

const matches = (m: Matcher, t: { accented: string; plain: string }) => (m.accented?.test(t.accented) ?? false) || (m.plain?.test(t.plain) ?? false);

const MAJORS = ([
  // "ai" trần là đại từ ("ai biết...") nên chỉ nhận khi đi kèm ngữ cảnh ngành học
  { keywords: ['trí tuệ nhân tạo', 'ngành ai', 'học ai', 'ai-iot', 'a.i'], name: 'Trí tuệ nhân tạo' },
  { keywords: ['kỹ thuật phần mềm', 'ktpm', 'software', 'lập trình', 'coding'], name: 'Kỹ thuật phần mềm' },
  { keywords: ['an toàn thông tin', 'attt', 'cybersecurity', 'cyber security', 'bảo mật'], name: 'An toàn thông tin' },
  { keywords: ['cntt', 'công nghệ thông tin', 'it'], name: 'Công nghệ thông tin' },
  { keywords: ['thiết kế đồ họa', 'đồ họa', 'design', 'graphic design', 'tkđh', 'tkdh', 'mỹ thuật'], name: 'Thiết kế đồ họa' },
  { keywords: ['digital marketing', 'marketing', 'mkt'], name: 'Digital Marketing' },
  { keywords: ['kinh doanh quốc tế', 'kdqt'], name: 'Kinh doanh quốc tế' },
  { keywords: ['thương mại điện tử', 'tmđt', 'tmdt'], name: 'Thương mại điện tử' },
  { keywords: ['tài chính', 'fintech'], name: 'Tài chính' },
  { keywords: ['quản trị kinh doanh', 'qtkd', 'kinh doanh', 'kinh tế', 'business'], name: 'Quản trị kinh doanh' },
  { keywords: ['ngôn ngữ anh', 'tiếng anh'], name: 'Ngôn ngữ Anh' },
  { keywords: ['ngôn ngữ nhật', 'tiếng nhật'], name: 'Ngôn ngữ Nhật' },
  { keywords: ['ngôn ngữ hàn', 'tiếng hàn'], name: 'Ngôn ngữ Hàn' },
  { keywords: ['ngôn ngữ trung', 'tiếng trung'], name: 'Ngôn ngữ Trung' },
  { keywords: ['truyền thông đa phương tiện', 'đa phương tiện', 'multimedia', 'truyền thông', 'media'], name: 'Truyền thông đa phương tiện' },
  { keywords: ['logistics', 'chuỗi cung ứng'], name: 'Logistics' },
  { keywords: ['ô tô', 'vi mạch', 'bán dẫn', 'iot'], name: 'Kỹ thuật (Ô tô/Vi mạch/IoT)' },
] as Array<{ keywords: string[]; name: string }>).map((m) => ({ ...m, matchers: m.keywords.map(compile) }));

const PHONE_SCORE = 80;

/** Tìm SĐT di động Việt Nam (0xx/+84xx, cho phép dấu cách/chấm/gạch). Trả về dạng 0xxxxxxxxx. */
export function extractPhone(text: string): string | null {
  const candidates = text.match(/(?:\+?84|0)[\s.\-]?\d(?:[\s.\-]?\d){8}/g);
  if (!candidates) return null;
  for (const raw of candidates) {
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('84')) digits = '0' + digits.slice(2);
    if (/^0[35789]\d{8}$/.test(digits)) return digits;
  }
  return null;
}

export function extractMajor(text: string): string | null {
  const t = prepare(text);
  return MAJORS.find((m) => m.matchers.some((x) => matches(x, t)))?.name ?? null;
}

export function classifyComment(text: string): CommentClassification {
  const none = { phone: null, major: null, tags: [] as string[] };
  if (!text) return { category: 'CHAT', intent: null, score: 0, ...none };
  const normalized = text.toLowerCase().trim();

  // Đáp án minigame: "A", "1A", "1.A", "2-b"
  if (/^([1-9][0-9]?[.\-\s]?)?[a-d]$/i.test(normalized)) {
    return { category: 'QUIZ', intent: 'ANSWER', score: 0, ...none };
  }

  const t = prepare(text);
  const phone = extractPhone(normalized);
  const major = extractMajor(text);

  let score = 0;
  let intent: string | null = null;
  const tags: string[] = [];
  for (const g of GROUPS) {
    if (!g.matchers.some((m) => matches(m, t))) continue;
    tags.push(g.intent);
    if (g.score > score) { score = g.score; intent = g.intent; }
  }
  if (!intent && major) {
    score = 15;
    intent = 'ADMISSION_MAJOR';
    tags.push(intent);
  }

  if (phone) {
    return { category: 'LEAD', intent: 'ADMISSION_PHONE', score: Math.max(PHONE_SCORE, score), phone, major, tags };
  }

  if (intent) {
    return { category: score >= LEAD_CATEGORY_SCORE ? 'LEAD' : 'ADMISSION', intent, score, phone: null, major, tags };
  }

  if (/(https?:\/\/|www\.|\.com\b|\.vn\b)/.test(normalized)) {
    return { category: 'SPAM', intent: null, score: 0, ...none };
  }

  if (/\?\s*$/.test(normalized)) {
    return { category: 'QUESTION', intent: null, score: 0, ...none };
  }

  return { category: 'CHAT', intent: null, score: 0, ...none };
}

/** Nhãn tiếng Việt cho intent (dùng ở thống kê) */
export const INTENT_LABELS: Record<string, string> = {
  ADMISSION_PHONE: 'Để lại SĐT',
  ...Object.fromEntries(KEYWORD_GROUPS.map((g) => [g.intent, g.label])),
};
