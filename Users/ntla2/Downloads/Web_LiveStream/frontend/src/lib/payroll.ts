// Bảng nghiệm thu lương theo tháng. Số liệu Admin chỉnh lưu ở AppSetting "payroll:YYYY-MM" (qua /api/payroll).

export const DEFAULT_RATE = 300000;

/** Khoản Phát sinh / Hỗ trợ cộng vào lương (có thể âm nếu là khấu trừ) */
export type PayrollExtra = { id: string; label: string; amount: number; date?: string; note?: string };
/** Số liệu Admin chỉnh cho 1 nhân sự trong 1 tháng */
export type PayrollEntry = { rate?: number; bonus?: number; paid?: number; status?: string; note?: string; extras?: PayrollExtra[] };
export type PayrollMonth = { staff: Record<string, PayrollEntry>; updatedAt?: string; updatedBy?: string };

export const STATUSES = ['Chưa thanh toán', 'Thanh toán 1 phần', 'Đã thanh toán', 'Thanh toán Tùy chỉnh'] as const;

/** "2026-11" của ca (null nếu ca chưa có ngày) */
export function monthKeyOf(shift: any): string | null {
  if (shift?.year && shift?.month) return `${shift.year}-${String(shift.month).padStart(2, '0')}`;
  if (shift?.scheduledAt) {
    const d = new Date(shift.scheduledAt);
    if (!isNaN(d.getTime())) return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return null;
}

export const monthLabel = (key: string) => (key === 'ALL' ? 'Tất cả các tháng (Lũy kế)' : `Tháng ${Number(key.slice(5))}/${key.slice(0, 4)}`);

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/** Một dòng trong danh sách nghiệm thu của 1 người */
export type AcceptanceLine = { kind: 'SHIFT' | 'EXTRA'; date: string; title: string; detail: string; amount: number };

export type PayrollRow = Record<string, any> & {
  id: any; name: string; role: string; shiftsWorked: number; rate: number; basePay: number; bonus: number;
  extrasTotal: number; totalEarned: number; paid: number; debt: number; status: string; lines: AcceptanceLine[];
};

export function computeRow(staff: any, shifts: any[], month: string, data: Record<string, PayrollMonth>): PayrollRow {
  const id = String(staff.id);
  const mine = shifts.filter((s) => (s.assigned || []).map(String).includes(id));
  const months = month === 'ALL'
    ? Array.from(new Set([...mine.map(monthKeyOf).filter(Boolean) as string[], ...Object.keys(data).filter((k) => data[k]?.staff?.[id])])).sort()
    : [month];

  let shiftsWorked = 0, basePay = 0, bonus = 0, extrasTotal = 0, paid = 0;
  let rate = num(staff.rate) || DEFAULT_RATE;
  let status: string | undefined;
  const lines: AcceptanceLine[] = [];
  for (const m of months) {
    const e = data[m]?.staff?.[id] ?? {};
    const r = e.rate !== undefined ? num(e.rate) : num(staff.rate) || DEFAULT_RATE;
    const inMonth = mine.filter((s) => monthKeyOf(s) === m);
    shiftsWorked += inMonth.length;
    basePay += inMonth.length * r;
    bonus += num(e.bonus);
    paid += num(e.paid);
    if (month !== 'ALL') { rate = r; status = e.status; }
    for (const s of inMonth) {
      const day = s.scheduledAt ? new Date(s.scheduledAt).toLocaleDateString('vi-VN', { timeZone: 'UTC' }) : `${s.day ?? ''}/${m.slice(5)}/${m.slice(0, 4)}`;
      lines.push({ kind: 'SHIFT', date: day, title: s.title || 'Ca LIVE', detail: [s.time, s.project].filter(Boolean).join(' · '), amount: r });
    }
    for (const x of e.extras ?? []) {
      extrasTotal += num(x.amount);
      lines.push({ kind: 'EXTRA', date: /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? `${x.date!.slice(8)}/${x.date!.slice(5, 7)}/${x.date!.slice(0, 4)}` : x.date || monthLabel(m), title: x.label || 'Phát sinh / Hỗ trợ', detail: x.note || '', amount: num(x.amount) });
    }
    if (num(e.bonus)) lines.push({ kind: 'EXTRA', date: monthLabel(m), title: 'Thưởng (Bonus)', detail: '', amount: num(e.bonus) });
  }
  // Ca không có ngày chỉ tính ở chế độ Lũy kế
  if (month === 'ALL') {
    const undated = mine.filter((s) => !monthKeyOf(s));
    shiftsWorked += undated.length;
    basePay += undated.length * (num(staff.rate) || DEFAULT_RATE);
    for (const s of undated) lines.push({ kind: 'SHIFT', date: `Ngày ${s.day ?? '?'}`, title: s.title || 'Ca LIVE', detail: s.time || '', amount: num(staff.rate) || DEFAULT_RATE });
  }

  const totalEarned = basePay + bonus + extrasTotal;
  const debt = totalEarned - paid;
  if (!status || status !== 'Thanh toán Tùy chỉnh') {
    status = totalEarned <= 0 ? 'Chưa thanh toán' : paid <= 0 ? 'Chưa thanh toán' : paid < totalEarned ? 'Thanh toán 1 phần' : 'Đã thanh toán';
  }
  return { ...staff, shiftsWorked, rate, basePay, bonus, extrasTotal, totalEarned, paid, debt, status, lines };
}

const csvCell = (c: unknown) => `"${String(c ?? '').replace(/"/g, '""')}"`;
export const toCsv = (rows: unknown[][]) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n');

/** Bảng nghiệm thu chi tiết của 1 người (căn cứ gửi đi) */
export function acceptanceCsv(row: PayrollRow, month: string) {
  return toCsv([
    ['BIÊN BẢN NGHIỆM THU', monthLabel(month)],
    ['Nhân sự', row.name, 'Vai trò', row.role],
    [],
    ['STT', 'Ngày', 'Nội dung', 'Chi tiết', 'Loại', 'Số tiền (đ)'],
    ...row.lines.map((l, i) => [i + 1, l.date, l.title, l.detail, l.kind === 'SHIFT' ? 'Ca LIVE' : 'Phát sinh / Hỗ trợ', l.amount]),
    [],
    ['', '', 'Số ca', row.shiftsWorked, 'Lương ca', row.basePay],
    ['', '', '', '', 'Thưởng', row.bonus],
    ['', '', '', '', 'Phát sinh / Hỗ trợ', row.extrasTotal],
    ['', '', '', '', 'TỔNG THU NHẬP', row.totalEarned],
    ['', '', '', '', 'Đã thanh toán', row.paid],
    ['', '', '', '', 'Còn nợ', row.debt],
  ]);
}

/** Bảng tổng hợp + chi tiết từng người (1 file) */
export function payrollCsv(rows: PayrollRow[], month: string) {
  const out: unknown[][] = [
    ['BẢNG TỔNG HỢP NGHIỆM THU', monthLabel(month)],
    ['Nhân sự', 'Vai trò', 'Số ca', 'Đơn giá / ca', 'Lương ca', 'Thưởng', 'Phát sinh / Hỗ trợ', 'Tổng thu nhập', 'Đã thanh toán', 'Còn nợ', 'Trạng thái'],
    ...rows.map((r) => [r.name, r.role, r.shiftsWorked, r.rate, r.basePay, r.bonus, r.extrasTotal, r.totalEarned, r.paid, r.debt, r.status]),
    ['TỔNG', '', rows.reduce((s, r) => s + r.shiftsWorked, 0), '', rows.reduce((s, r) => s + r.basePay, 0), rows.reduce((s, r) => s + r.bonus, 0),
      rows.reduce((s, r) => s + r.extrasTotal, 0), rows.reduce((s, r) => s + r.totalEarned, 0), rows.reduce((s, r) => s + r.paid, 0), rows.reduce((s, r) => s + r.debt, 0), ''],
  ];
  for (const r of rows.filter((x) => x.lines.length)) {
    out.push([], [`CHI TIẾT: ${r.name}`], ['Ngày', 'Nội dung', 'Chi tiết', 'Loại', 'Số tiền (đ)']);
    for (const l of r.lines) out.push([l.date, l.title, l.detail, l.kind === 'SHIFT' ? 'Ca LIVE' : 'Phát sinh / Hỗ trợ', l.amount]);
  }
  return toCsv(out);
}

export function downloadFile(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
