import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/session';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// Bảng nghiệm thu lương: mỗi tháng 1 bản ghi AppSetting "payroll:YYYY-MM". Chỉ Quản trị viên (ADMIN) xem và sửa.
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const PREFIX = 'payroll:';
const MAX_EXTRAS = 50;

const int = (v: unknown, min = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(n, 1_000_000_000)) : 0;
};
const text = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);

function cleanEntry(e: any) {
  if (!e || typeof e !== 'object') return null;
  const out: any = {};
  if (e.rate !== undefined && e.rate !== null && e.rate !== '') out.rate = int(e.rate);
  out.bonus = int(e.bonus);
  out.paid = int(e.paid);
  if (e.status) out.status = text(e.status, 40);
  if (e.note) out.note = text(e.note, 500);
  out.extras = (Array.isArray(e.extras) ? e.extras : []).slice(0, MAX_EXTRAS)
    .map((x: any) => ({ id: text(x?.id, 40) || Math.random().toString(36).slice(2, 10), label: text(x?.label, 120), amount: int(x?.amount, -1_000_000_000), date: text(x?.date, 20), note: text(x?.note, 300) }))
    .filter((x: any) => x.label || x.amount);
  return out;
}

export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
  if (me.role !== 'ADMIN') return NextResponse.json({ error: 'Chỉ Quản trị viên xem được bảng lương' }, { status: 403 });
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: PREFIX } } });
  const months: Record<string, any> = {};
  for (const r of rows) months[r.key.slice(PREFIX.length)] = { ...(r.value as any), updatedAt: r.updatedAt };
  return NextResponse.json({ months });
}

/** Lưu số liệu 1 tháng: { month: 'YYYY-MM', staff: { [staffId]: entry } } — gộp vào bản đã có */
export async function PUT(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
  if (me.role !== 'ADMIN') return NextResponse.json({ error: 'Chỉ Quản trị viên được sửa bảng lương' }, { status: 403 });
  const body = await req.json().catch(() => null);
  const month = String(body?.month ?? '');
  if (!MONTH_RE.test(month)) return NextResponse.json({ error: 'Tháng không hợp lệ' }, { status: 400 });
  const input = body?.staff;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 });

  const key = PREFIX + month;
  const before = await prisma.appSetting.findUnique({ where: { key } });
  const staff: Record<string, any> = { ...((before?.value as any)?.staff ?? {}) };
  for (const [id, e] of Object.entries(input)) {
    if (!/^\d{1,9}$/.test(id)) continue;
    const c = cleanEntry(e);
    if (c) staff[id] = c;
  }
  const value = { staff, updatedBy: me.name || me.email || me.id };
  const row = await prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  await logAudit(req, { id: me.id, name: me.name, role: me.role }, { action: 'PUT', path: `/payroll/${month}`, status: 200, detail: { changed: Object.keys(input) } });
  return NextResponse.json({ month, ...value, updatedAt: row.updatedAt });
}
