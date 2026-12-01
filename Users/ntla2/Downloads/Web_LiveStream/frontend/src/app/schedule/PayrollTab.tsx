"use client"
import React, { useEffect, useMemo, useState } from 'react';
import { FileText, CheckCircle2, AlertCircle, DollarSign, Save, Download, Plus, X, Trash2, ClipboardList } from 'lucide-react';
import {
  computeRow, monthKeyOf, monthLabel, payrollCsv, acceptanceCsv, downloadFile, STATUSES,
  type PayrollEntry, type PayrollExtra, type PayrollMonth,
} from '@/lib/payroll';

const fmt = (n: number) => `${(n || 0).toLocaleString('vi-VN')} ₫`;
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const newId = () => Math.random().toString(36).slice(2, 10);

// Bảng nghiệm thu: chỉ Quản trị viên (trang cha chỉ hiện tab này cho ADMIN; API cũng chặn).
export default function PayrollTab({ staffList, shifts, notify, getRoleBadge }: {
  staffList: any[]; shifts: any[]; notify: (msg: string, type?: 'error' | 'success') => void; getRoleBadge: (role: string) => string;
}) {
  const [data, setData] = useState<Record<string, PayrollMonth>>({});
  const [loaded, setLoaded] = useState(false);
  const [month, setMonth] = useState<string>(thisMonth());
  const [draft, setDraft] = useState<Record<string, PayrollEntry>>({}); // thay đổi chưa lưu của tháng đang xem
  const [saving, setSaving] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [onlyWorked, setOnlyWorked] = useState(false);

  const load = async () => {
    try {
      const res = await fetch('/api/payroll', { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Lỗi tải bảng lương');
      setData(j.months || {});
    } catch (e: any) { notify(e.message); }
    finally { setLoaded(true); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const months = useMemo(() => {
    const set = new Set<string>([thisMonth(), ...Object.keys(data), ...(shifts.map(monthKeyOf).filter(Boolean) as string[])]);
    return Array.from(set).sort().reverse();
  }, [data, shifts]);

  const editable = month !== 'ALL';
  const dirty = Object.keys(draft).length > 0;
  // Dữ liệu tính toán = đã lưu + bản nháp của tháng đang xem
  const merged = useMemo(() => {
    if (!editable) return data;
    const base = data[month]?.staff ?? {};
    const staff: Record<string, PayrollEntry> = { ...base };
    for (const [id, e] of Object.entries(draft)) staff[id] = { ...(base[id] ?? {}), ...e };
    return { ...data, [month]: { ...(data[month] ?? {}), staff } };
  }, [data, draft, month, editable]);

  const rows = useMemo(() => staffList.map((s) => computeRow(s, shifts, month, merged))
    .filter((r) => !onlyWorked || r.shiftsWorked > 0 || r.totalEarned > 0 || r.paid > 0), [staffList, shifts, month, merged, onlyWorked]);
  const total = rows.reduce((s, r) => s + r.totalEarned, 0);
  const paid = rows.reduce((s, r) => s + r.paid, 0);

  const entryOf = (id: string): PayrollEntry => merged[month]?.staff?.[id] ?? {};
  const change = (id: string, patch: Partial<PayrollEntry>) => setDraft((d) => ({ ...d, [id]: { ...entryOf(id), ...(d[id] ?? {}), ...patch } }));

  const changeMonth = (m: string) => {
    if (dirty) { notify('Lưu hoặc hủy thay đổi trước khi đổi tháng'); return; }
    setMonth(m);
  };

  const save = async () => {
    if (!dirty) { notify('Không có thay đổi nào để lưu', 'success'); return; }
    setSaving(true);
    try {
      const staff = Object.fromEntries(Object.keys(draft).map((id) => [id, entryOf(id)]));
      const res = await fetch('/api/payroll', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ month, staff }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Lỗi lưu bảng lương');
      setData((d) => ({ ...d, [month]: { staff: j.staff, updatedAt: j.updatedAt, updatedBy: j.updatedBy } }));
      setDraft({});
      notify(`Đã lưu bảng nghiệm thu ${monthLabel(month)}`, 'success');
    } catch (e: any) { notify(e.message); }
    finally { setSaving(false); }
  };

  const detail = detailId ? rows.find((r) => String(r.id) === detailId) ?? computeRow(staffList.find((s) => String(s.id) === detailId), shifts, month, merged) : null;
  const extras: PayrollExtra[] = detailId ? entryOf(detailId).extras ?? [] : [];
  const setExtras = (list: PayrollExtra[]) => detailId && change(detailId, { extras: list });
  const editExtra = (i: number, patch: Partial<PayrollExtra>) => setExtras(extras.map((y, j) => (j === i ? { ...y, ...patch } : y)));
  // Ca LIVE + thưởng (tự tính); Phát sinh / Hỗ trợ hiển thị riêng để sửa trên dòng
  const fixedLines = detail ? detail.lines.filter((l) => l.kind === 'SHIFT' || l.title === 'Thưởng (Bonus)') : [];
  const cell = 'w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-[#F58220]';

  const numInput = (value: number | undefined, onChange: (n: number) => void, tone = 'slate') => (
    <input type="number" min={0} value={value ?? ''} placeholder="0" disabled={!editable}
      onChange={(e) => onChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
      className={`w-28 bg-transparent border border-transparent hover:border-slate-200 focus:border-[#005691] focus:bg-white rounded-lg px-3 py-1.5 font-bold outline-none disabled:hover:border-transparent ${tone === 'green' ? 'text-[#00A859]' : 'text-slate-700'}`} />
  );

  return (
    <div className="animate-in fade-in duration-500 flex flex-col gap-6">
      {/* Tổng quan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Tổng lương cần trả', val: total, icon: FileText, cls: 'bg-blue-50 text-[#005691]', txt: 'text-slate-900' },
          { label: 'Đã thanh toán', val: paid, icon: CheckCircle2, cls: 'bg-green-50 text-[#00A859]', txt: 'text-[#00A859]' },
          { label: 'Tổng dư nợ', val: total - paid, icon: AlertCircle, cls: total - paid > 0 ? 'bg-red-50 text-red-500' : 'bg-slate-50 text-slate-400', txt: total - paid > 0 ? 'text-red-500' : 'text-slate-900' },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${k.cls}`}><k.icon size={24} /></div>
            <div>
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
              <p className={`text-2xl font-black ${k.txt}`}>{fmt(k.val)}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
        <div className="p-5 border-b border-slate-100 flex flex-wrap gap-3 justify-between items-center bg-slate-50/50">
          <div>
            <h3 className="font-black text-slate-800 text-sm flex items-center gap-2"><DollarSign size={16} className="text-[#00A859]" /> Bảng Kê Chi Tiết</h3>
            <p className="text-[11px] text-slate-500 mt-1">
              {editable ? (data[month]?.updatedAt ? `Lưu lần cuối ${new Date(data[month].updatedAt!).toLocaleString('vi-VN')}${data[month].updatedBy ? ` · ${data[month].updatedBy}` : ''}` : 'Tháng này chưa lưu số liệu') : 'Lũy kế chỉ xem — chọn 1 tháng để chỉnh'}
              {' · '}Chỉ Quản trị viên được chỉnh
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <input type="checkbox" checked={onlyWorked} onChange={(e) => setOnlyWorked(e.target.checked)} /> Chỉ người có ca / có tiền
            </label>
            <select value={month} onChange={(e) => changeMonth(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 font-bold text-xs rounded-xl px-4 py-2 outline-none shadow-sm">
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              <option value="ALL">{monthLabel('ALL')}</option>
            </select>
            {dirty && <button onClick={() => setDraft({})} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100">Hủy thay đổi</button>}
            {editable && (
              <button onClick={save} disabled={saving} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white ${dirty ? 'bg-[#005691] hover:bg-[#004070]' : 'bg-slate-400'} disabled:opacity-60`}>
                <Save size={14} /> {saving ? 'Đang lưu…' : dirty ? `Lưu (${Object.keys(draft).length})` : 'Đã lưu'}
              </button>
            )}
            <button onClick={() => downloadFile(payrollCsv(rows, month), `NghiemThu_${month}.csv`)} className="flex items-center gap-2 px-4 py-2 bg-[#00A859] hover:bg-[#00904c] rounded-xl text-xs font-bold text-white">
              <Download size={14} /> Xuất Excel tổng hợp
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1250px]">
            <thead>
              <tr className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
                <th className="p-4 border-b border-slate-100 w-[230px]">Nhân sự</th>
                <th className="p-4 border-b border-slate-100 text-center w-[70px]">Số ca</th>
                <th className="p-4 border-b border-slate-100 w-[130px]">Đơn giá / ca</th>
                <th className="p-4 border-b border-slate-100 w-[130px]">Thưởng</th>
                <th className="p-4 border-b border-slate-100 w-[150px]">Phát sinh / Hỗ trợ</th>
                <th className="p-4 border-b border-slate-100 w-[150px] text-[#005691]">Tổng thu nhập</th>
                <th className="p-4 border-b border-slate-100 w-[140px] text-green-600 bg-green-50/30">Đã thanh toán</th>
                <th className="p-4 border-b border-slate-100 text-right pr-6">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {!loaded && <tr><td colSpan={8} className="p-10 text-center text-slate-400">Đang tải…</td></tr>}
              {loaded && rows.length === 0 && <tr><td colSpan={8} className="p-10 text-center text-slate-400">Không có nhân sự nào trong {monthLabel(month)}.</td></tr>}
              {rows.map((r) => {
                const id = String(r.id);
                const e = entryOf(id);
                return (
                  <tr key={id} className={`border-b border-slate-50 hover:bg-slate-50/50 ${draft[id] ? 'bg-yellow-50/40' : ''}`}>
                    <td className="p-4">
                      <button onClick={() => setDetailId(id)} className="text-left group">
                        <p className="font-bold text-slate-900 leading-none mb-1.5 group-hover:text-[#005691]">{r.name}</p>
                        <span className={`px-2 py-0.5 rounded-[4px] text-[9px] font-black uppercase border ${getRoleBadge(r.role)}`}>{r.role}</span>
                        <span className="block mt-1 text-[10px] font-bold text-[#005691] opacity-70 group-hover:opacity-100">Danh sách nghiệm thu ({r.lines.length}) →</span>
                      </button>
                    </td>
                    <td className="p-4 text-center"><span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-orange-50 text-[#F58220] font-black">{r.shiftsWorked}</span></td>
                    <td className="p-4">{editable ? numInput(e.rate ?? r.rate, (n) => change(id, { rate: n })) : <span className="font-bold text-slate-600">{fmt(r.rate)}</span>}</td>
                    <td className="p-4">{editable ? numInput(e.bonus, (n) => change(id, { bonus: n })) : <span className="font-bold text-slate-600">{fmt(r.bonus)}</span>}</td>
                    <td className="p-4">
                      <button onClick={() => setDetailId(id)} className="flex items-center gap-1.5 font-bold text-slate-700 hover:text-[#005691]">
                        {fmt(r.extrasTotal)}
                        {editable && <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-[#005691] hover:text-white" title="Thêm Phát sinh / Hỗ trợ"><Plus size={13} /></span>}
                      </button>
                    </td>
                    <td className="p-4"><span className="font-black text-[#005691] text-[15px]">{fmt(r.totalEarned)}</span></td>
                    <td className="p-4 bg-green-50/10">{editable ? numInput(e.paid, (n) => change(id, { paid: n }), 'green') : <span className="font-black text-[#00A859]">{fmt(r.paid)}</span>}</td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <select value={r.status} disabled={!editable} onChange={(ev) => change(id, { status: ev.target.value })}
                          className={`text-[11px] font-black uppercase rounded-lg px-3 py-1.5 outline-none border text-white disabled:opacity-90 ${r.status === 'Đã thanh toán' ? 'bg-[#00A859] border-[#00A859]' : r.status === 'Chưa thanh toán' ? 'bg-red-500 border-red-500' : 'bg-[#F58220] border-[#F58220]'}`}>
                          {STATUSES.map((s) => <option key={s} value={s}>{s === 'Thanh toán Tùy chỉnh' ? 'Tùy chỉnh tay' : s}</option>)}
                        </select>
                        {r.debt > 0 && <span className="text-[10px] font-black text-red-500 bg-red-50 px-2 py-0.5 rounded border border-red-100">NỢ: {fmt(r.debt)}</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Danh sách nghiệm thu riêng của 1 người + Phát sinh / Hỗ trợ */}
      {detail && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setDetailId(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90dvh] flex flex-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Danh sách nghiệm thu">
            <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-black text-slate-900 flex items-center gap-2"><ClipboardList size={18} className="text-[#005691]" /> Nghiệm thu: {detail.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{monthLabel(month)} · {detail.shiftsWorked} ca × {fmt(detail.rate)} = {fmt(detail.basePay)} · Thưởng {fmt(detail.bonus)} · Phát sinh {fmt(detail.extrasTotal)}</p>
                <p className="text-sm mt-1">Tổng <b className="text-[#005691]">{fmt(detail.totalEarned)}</b> · Đã trả <b className="text-[#00A859]">{fmt(detail.paid)}</b>{detail.debt > 0 && <> · Còn nợ <b className="text-red-500">{fmt(detail.debt)}</b></>}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => downloadFile(acceptanceCsv(detail, month), `NghiemThu_${month}_${String(detail.name).replace(/[\\/:*?"<>|\s]+/g, '_')}.csv`)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#00A859] text-white text-xs font-bold hover:bg-[#008f4c]"><Download size={13} /> Xuất biên bản</button>
                <button onClick={() => setDetailId(null)} className="text-slate-400 hover:text-slate-700" aria-label="Đóng"><X size={20} /></button>
              </div>
            </div>

            <div className="overflow-auto flex-1 p-5">
              <table className="w-full text-sm min-w-[720px]">
                <thead className="bg-slate-50 text-[11px] font-black text-slate-500 uppercase">
                  <tr>{['#', 'Ngày', 'Nội dung', 'Chi tiết / căn cứ', 'Loại', 'Số tiền', ''].map((h, i) => <th key={i} className="px-3 py-2.5 text-left">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* Ca LIVE + thưởng: tự tính, chỉ xem */}
                  {fixedLines.map((l, i) => (
                    <tr key={`f${i}`}>
                      <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600">{l.date}</td>
                      <td className="px-3 py-2 font-bold text-slate-800">{l.title}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">{l.detail}</td>
                      <td className={`px-3 py-2 text-xs font-bold ${l.kind === 'SHIFT' ? 'text-[#005691]' : 'text-[#F58220]'}`}>{l.kind === 'SHIFT' ? 'Ca LIVE' : 'Thưởng'}</td>
                      <td className="px-3 py-2 font-black text-slate-800">{fmt(l.amount)}</td>
                      <td />
                    </tr>
                  ))}
                  {/* Phát sinh / Hỗ trợ: sửa ngay trên dòng */}
                  {editable ? extras.map((x, i) => (
                    <tr key={x.id} className="bg-orange-50/30">
                      <td className="px-3 py-2 text-slate-400">{fixedLines.length + i + 1}</td>
                      <td className="px-2 py-1.5"><input type="date" value={x.date || ''} onChange={(e) => editExtra(i, { date: e.target.value })} aria-label="Ngày" className={cell} /></td>
                      <td className="px-2 py-1.5"><input value={x.label} placeholder="VD: Hỗ trợ đi lại" onChange={(e) => editExtra(i, { label: e.target.value })} aria-label="Nội dung" className={`${cell} font-bold`} autoFocus={!x.label && i === extras.length - 1} /></td>
                      <td className="px-2 py-1.5"><input value={x.note || ''} placeholder="Ghi chú / căn cứ" onChange={(e) => editExtra(i, { note: e.target.value })} aria-label="Ghi chú" className={cell} /></td>
                      <td className="px-3 py-2 text-xs font-bold text-[#F58220] whitespace-nowrap">Phát sinh / Hỗ trợ</td>
                      <td className="px-2 py-1.5"><input type="number" value={x.amount || ''} placeholder="0" onChange={(e) => editExtra(i, { amount: parseInt(e.target.value, 10) || 0 })} aria-label="Số tiền" className={`${cell} w-28 font-black ${x.amount < 0 ? 'text-red-500' : ''}`} /></td>
                      <td className="px-2 py-1.5"><button onClick={() => setExtras(extras.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-500" aria-label="Xóa khoản"><Trash2 size={15} /></button></td>
                    </tr>
                  )) : detail.lines.filter((l) => l.kind === 'EXTRA' && l.title !== 'Thưởng (Bonus)').map((l, i) => (
                    <tr key={`x${i}`}>
                      <td className="px-3 py-2 text-slate-400">{fixedLines.length + i + 1}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600">{l.date}</td>
                      <td className="px-3 py-2 font-bold text-slate-800">{l.title}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">{l.detail}</td>
                      <td className="px-3 py-2 text-xs font-bold text-[#F58220]">Phát sinh / Hỗ trợ</td>
                      <td className={`px-3 py-2 font-black ${l.amount < 0 ? 'text-red-500' : 'text-slate-800'}`}>{fmt(l.amount)}</td>
                      <td />
                    </tr>
                  ))}
                  {fixedLines.length === 0 && (editable ? extras.length === 0 : detail.lines.length === 0) && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">Chưa có ca hay khoản nào trong {monthLabel(month)}.</td></tr>
                  )}
                </tbody>
              </table>
              {editable && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button onClick={() => setExtras([...extras, { id: newId(), label: '', amount: 0, date: new Date().toISOString().slice(0, 10), note: '' }])}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#F58220] text-[#F58220] text-xs font-bold hover:bg-orange-50"><Plus size={14} /> Thêm Phát sinh / Hỗ trợ</button>
                  <p className="text-[11px] text-slate-500">Sửa trực tiếp trên dòng · số âm = khấu trừ · bấm <b>Lưu</b> ở bảng kê để ghi lại</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
