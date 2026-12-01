// Chương trình phát quà (giống backend/src/order/programs.ts). Đơn lưu ở Shipment.senderName = ô "TỪ" trên tem.
export const PROGRAMS = ['Uống Gì Chưa', 'Ting Vào Bài'] as const;
export const DEFAULT_PROGRAM = PROGRAMS[0];
export const SENDER_ADDRESS = 'FPT University HCM, Số 7, đường D1, phường Tăng Nhơn Phú';

const norm = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Chương trình của đơn (đơn cũ/không rõ → Uống Gì Chưa) */
export const programOf = (v: unknown): string => PROGRAMS.find((p) => norm(p) === norm(v)) ?? DEFAULT_PROGRAM;
