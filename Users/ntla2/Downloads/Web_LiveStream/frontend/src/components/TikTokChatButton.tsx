"use client"
import React from 'react';
import { MessageCircle } from 'lucide-react';

/**
 * Link TikTok của 1 người. TikTok web không có link mở thẳng ô chat theo người,
 * nên mở trang cá nhân (có nút "Tin nhắn"). Chỉ có tên hiển thị (có dấu cách/dấu tiếng Việt)
 * → mở trang tìm người dùng theo tên.
 */
export function tiktokLink(raw?: string | null): { url: string; exact: boolean } | null {
  const v = String(raw ?? '').trim().replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '').replace(/[/?#].*$/, '').replace(/^@/, '');
  if (!v) return null;
  if (/^[A-Za-z0-9._]{2,24}$/.test(v)) return { url: `https://www.tiktok.com/@${v}`, exact: true };
  return { url: `https://www.tiktok.com/search/user?q=${encodeURIComponent(v)}`, exact: false };
}

export default function TikTokChatButton({ handle, size = 'sm', label = 'Nhắn TikTok' }: { handle?: string | null; size?: 'xs' | 'sm'; label?: string }) {
  const link = tiktokLink(handle);
  if (!link) return null;
  const cls = size === 'xs'
    ? 'px-2 py-1 text-[10px] gap-1'
    : 'px-3 py-1.5 text-xs gap-1.5';
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={link.exact ? `Mở trang TikTok @${String(handle).replace(/^@/, '')} → bấm "Tin nhắn"` : `Chưa có @ID chính xác — tìm "${handle}" trên TikTok`}
      className={`inline-flex items-center rounded-lg font-bold bg-slate-900 text-white hover:bg-[#fe2c55] transition-colors whitespace-nowrap ${cls}`}
    >
      <MessageCircle size={size === 'xs' ? 11 : 13} /> {link.exact ? label : `${label} (tìm)`}
    </a>
  );
}
