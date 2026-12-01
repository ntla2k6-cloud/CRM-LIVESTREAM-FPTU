// Chương trình phát quà. Đơn lưu chương trình ở Shipment.senderName (tên hiện ở ô "TỪ" trên tem).
// Kho quà dùng chung, nhưng mỗi lần trừ/hoàn kho ghi chương trình để đối chiếu riêng.
export const PROGRAMS = ['Uống Gì Chưa', 'Ting Vào Bài'] as const;
export const DEFAULT_PROGRAM = PROGRAMS[0];
export const SENDER_ADDRESS = 'FPT University HCM, Số 7, đường D1, phường Tăng Nhơn Phú';

const norm = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Tên chương trình hợp lệ; không khớp → null */
export function matchProgram(v: unknown): string | null {
  const n = norm(v);
  return PROGRAMS.find((p) => norm(p) === n) ?? null;
}

/** Chương trình của đơn (đơn cũ/không rõ → Uống Gì Chưa) */
export const programOf = (v: unknown) => matchProgram(v) ?? DEFAULT_PROGRAM;
