"use client"
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play, Square, MessageSquare, Users, Trash2, Timer, Video, ListTodo, Pin, CheckCircle2, Phone, BellRing, Trophy, Clock, Zap, Target, TrendingUp, AlertTriangle, Gift, Heart
, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { connectSocket } from '@/lib/socket';
import TikTokChatButton from '@/components/TikTokChatButton';
import { intentLabel } from '@/lib/intentLabels';
import { fetchApi } from '@/lib/api';

let socket: any;

// Chủ đề tuyển sinh để đếm trong tab AI Analytics (không dấu/có dấu đều bắt)
const KEYWORD_TOPICS: Array<[string, RegExp]> = [
  ['Học phí', /h[oọ]c ph[ií]|hoc phi|bao nhi[eê]u ti[eề]n|\btiền\b/],
  ['Học bổng', /h[oọ]c b[oổ]ng|hoc bong/],
  ['Ngành học', /ng[aà]nh|nganh|chuy[eê]n ng[aà]nh/],
  ['Xét tuyển / điểm chuẩn', /x[eé]t tuy[eể]n|xet tuyen|đi[eể]m chu[aẩ]n|diem chuan|\bđiểm\b|h[oồ] s[oơ]/],
  ['Ký túc xá', /k[ýy] t[uú]c|ktx|ch[oỗ] [oở]/],
  ['Cơ sở / địa chỉ', /c[oơ] s[oở]|đ[iị]a ch[iỉ]|ở đâu|o dau|campus/],
  ['Ra trường / việc làm', /ra tr[uư][oờ]ng|vi[eệ]c l[aà]m|l[uư][oơ]ng|th[uự]c t[aậ]p/],
  ['Xin tư vấn / SĐT', /t[uư] v[aấ]n|tu van|inbox|ib\b|(?:0|\+84)\d{9}/],
];

export default function LiveControlPage() {
  const router = useRouter();
  const [activeTabLeft, setActiveTabLeft] = useState<'SCRIPT' | 'TRIVIA' | 'KEYWORDS'>('SCRIPT');
  const [activeTabRight, setActiveTabRight] = useState<'COMMENTS' | 'LEADS' | 'WINNERS'>('COMMENTS');

  // ============ STATES: KỊCH BẢN & DỮ LIỆU ============
  const DEFAULT_SCRIPT = "1. Chào hỏi & Minigame đầu giờ (15p)\n- Kêu gọi thả tim, share livestream\n\n2. Q&A Giải đáp thắc mắc\n- Tập trung trả lời câu hỏi được ghim\n\n3. Trắc nghiệm Minigame\n- Chơi 3 câu nhận Balo FPTU";
  const [scriptContent, setScriptContent] = useState('');
  // Kịch bản lưu DB theo phiên (cả ekip cùng thấy), tự lưu 1.5s sau khi ngừng gõ
  const [scriptState, setScriptState] = useState<'loading' | 'idle' | 'saving' | 'saved' | 'error'>('loading');
  const scriptDirty = useRef(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [newLeadAlert, setNewLeadAlert] = useState(false);
  // Comment cuối cùng về CRM → đèn trạng thái extension (xanh nếu < 2 phút)
  const [lastCommentAt, setLastCommentAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // ============ STATES: TRIVIA / MINIGAME ============
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [stats, setStats] = useState({ total: 0, correct: 0 });
  const [sendingDMs, setSendingDMs] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // ============ STATES: TIKTOK CONNECTOR ============
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [tiktokStatus, setTiktokStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');

  const params = typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : 'demo';
  const [sessionData, setSessionData] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const questionsRef = useRef<any[]>([]);
  useEffect(() => { questionsRef.current = questions; }, [questions]);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<any>(null);

  // Câu mẫu: chỉ dùng khi MC bấm "Tạo 3 câu mẫu" (lưu DB rồi mới chạy được)
  const SAMPLE_QUESTIONS = [
    { id: 'q1', code: 'Q1', content: 'Cơ sở vật chất của FPTU HCM có gì đặc biệt?', answer: 'C', timeLimit: 30, options: { A: 'Hồ bơi Olympic', B: 'Sân golf 9 lỗ', C: 'Thư viện 3 tầng, sân bóng tiêu chuẩn FIFA, hồ sen', D: 'Khu vườn ươm cây' } },
    { id: 'q2', code: 'Q2', content: 'FPTU HCM thuộc hệ thống Đại học nào?', answer: 'A', timeLimit: 30, options: { A: 'FPT University', B: 'Đại học Quốc gia HCM', C: 'Đại học Bách Khoa', D: 'Đại học Khoa học Tự nhiên' } },
    { id: 'q3', code: 'Q3', content: 'Ngành học hot nhất tại FPTU HCM năm 2026 là gì?', answer: 'B', timeLimit: 30, options: { A: 'Quản trị kinh doanh', B: 'Kỹ thuật phần mềm & AI', C: 'Báo chí đa phương tiện', D: 'Thiết kế đồ họa' } },
  ];

  useEffect(() => {
    const baseUrl = '/api/backend';
    fetch(`${baseUrl}/live-session/${params}`)
      .then(res => res.json())
      .then(current => {
        if (current && current.id) {
          setSessionData(current);
          if (current.creatorUsername) {
            setTiktokUsername(current.creatorUsername);
          }
          if (current.status === 'COMPLETED') {
            setTiktokStatus('disconnected'); // or 'completed'
          }
          const apiQuestions = (current.questions || []).map(toUiQuestion)
            .sort((a: any, b: any) => a.code.localeCompare(b.code, undefined, { numeric: true }));
          setQuestions(apiQuestions);
          // Câu đang chạy (MC tải lại trang giữa chừng) → chạy tiếp đồng hồ + dựng lại bảng xếp hạng
          const running = current.questions?.find((q: any) => q.status === 'ACTIVE');
          if (running?.startedAt) {
            const left = running.timeLimit - Math.floor((Date.now() - new Date(running.startedAt).getTime()) / 1000);
            if (left > 0) {
              setActiveQuestion(running.id);
              setTimeLeft(left);
              loadLeaderboard(running.id);
            } else {
              fetchApi(`/question/${running.id}/end`, { method: 'POST' }).catch(() => {});
            }
          }
        } else {
          setQuestions([]);
        }
      })
      .catch(() => setQuestions([]));
  }, [params]);

  // Auto connect
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const autoConnect = urlParams.get('autoConnect');
    const uName = urlParams.get('tiktokUsername') || tiktokUsername;
    if (autoConnect === 'true' && uName && tiktokStatus === 'disconnected') {
      const baseUrl = '/api/backend';
      setTiktokStatus('connecting');
      fetch(`${baseUrl}/live-engine/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ liveSessionId: params, tiktokUsername: uName })
      }).then(res => {
        if (!res.ok) throw new Error('Failed');
        setTiktokStatus('connected');
        // Xóa param trên URL để tránh reload connect lại
        window.history.replaceState(null, '', window.location.pathname);
      }).catch(e => {
        setTiktokStatus('error');
      });
    }
  }, [params, tiktokUsername, tiktokStatus]);

  const activeQ = questions.find(q => q.id === activeQuestion);

  function toUiQuestion(q: any) {
    return {
      id: q.id,
      code: q.code,
      content: q.content || '',
      answer: q.correctAnswer,
      timeLimit: q.timeLimit || 30,
      status: q.status,
      options: { A: '', B: '', C: '', D: '', ...(q.options || {}) },
    };
  }

  async function loadLeaderboard(questionId: string) {
    try {
      const data = await fetchApi(`/question/${questionId}/leaderboard`);
      setStats({ total: data.total, correct: data.correct.length });
      setLeaderboard(data.correct.map((a: any) => ({ name: a.username, speed: (Math.max(0.1, a.responseSpeed / 1000)).toFixed(1), text: a.answer })));
    } catch {}
  }

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ============ ENGINE TỔNG HỢP ============
  const [comments, setComments] = useState<any[]>([]);
  const [totalComments, setTotalComments] = useState(0);
  const uniqueUsersRef = useRef(new Set<string>());
  const [uniqueUsersCount, setUniqueUsersCount] = useState(0);

  // 1. Socket.IO & Timer Engine
  useEffect(() => {
    // Kết nối realtime có xác thực; vào lại phòng phiên mỗi lần kết nối (cả khi tự kết nối lại)
    socket = connectSocket();
    socket.on('connect', () => socket.emit('joinSession', params));

    // TikTok events
    socket.on('tiktokStatus', (data: any) => {
      setTiktokStatus(data.status);
      if (data.status === 'error') {
        setToastMessage("Lỗi kết nối TikTok: " + data.message);
        setTimeout(() => setToastMessage(null), 5000);
      }
    });

    socket.on('gift:new', (data: any) => {
      setToastMessage(`TikTok: ${data.uniqueId} đã gửi quà!`);
      setTimeout(() => setToastMessage(null), 3000);
    });

    const toUiComment = (dbComment: any) => ({
      id: dbComment.platformCommentId || dbComment.id,
      customerId: dbComment.customerId,
      name: dbComment.username,
      text: dbComment.content,
      time: new Date(dbComment.serverTimestamp || Date.now()).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      category: dbComment.category,
      isPhone: dbComment.category === 'LEAD',
      isHighIntent: dbComment.category === 'ADMISSION',
      isMock: dbComment.platform === 'mock'
    });

    // Mở lại trang giữa buổi live → hiện comment/lead đã có (quà tặng không tính là comment)
    fetchApi(`/live-session/${params}/history`).then((h: any) => {
      const old = (h?.comments || []).filter((c: any) => c.category !== 'GIFT');
      setComments(old.map(toUiComment).reverse().slice(0, 500));
      setTotalComments(old.length);
      old.forEach((c: any) => uniqueUsersRef.current.add(c.username));
      setUniqueUsersCount(uniqueUsersRef.current.size);
      setLeads((h?.leads || []).map((l: any) => ({
        id: l.id,
        customerId: l.customerId,
        name: l.customer?.tiktokAccount || l.customer?.fullName || '',
        phone: l.customer?.phone || 'Chưa có',
        intent: l.intent || 'WARM',
        text: l.intent,
        time: new Date(l.createdAt).toLocaleTimeString(),
        // Lead mới (NEW) = chưa ai gọi; trạng thái khác = đã có người nhận xử lý
        status: !l.status || l.status === 'NEW' ? 'Chưa gọi' : 'Đã tư vấn'
      })));
      const last = old[old.length - 1];
      if (last) setLastCommentAt(new Date(last.serverTimestamp).getTime());
    }).catch(() => {});

    // Server-side Engine Events
    socket.on('comment:new', (dbComment: any) => {
      const newComment = toUiComment(dbComment);
      setLastCommentAt(Date.now());
      setComments(prev => [newComment, ...prev].slice(0, 500));
      setTotalComments(prev => prev + 1);
      uniqueUsersRef.current.add(dbComment.username);
      setUniqueUsersCount(uniqueUsersRef.current.size);
    });

    socket.on('lead:new', (newLead: any) => {
      setNewLeadAlert(true);
      setTimeout(() => setNewLeadAlert(false), 3000);
      setLeads(prev => [{
        id: newLead.id,
        customerId: newLead.customerId,
        name: newLead.customer?.tiktokAccount || newLead.customer?.fullName || '',
        phone: newLead.customer?.phone || 'Chưa có',
        intent: newLead.intent || 'WARM',
        text: newLead.intent, // Trích xuất từ backend
        time: new Date().toLocaleTimeString(),
        status: 'Chưa gọi'
      }, ...prev]);
    });

    socket.on('lead:updated', (updatedLead: any) => {
      setLeads(prev => prev.map(l => l.id === updatedLead.id ? {
        ...l,
        intent: updatedLead.intent,
        score: updatedLead.leadScore
      } : l));
    });

    socket.on('quiz:answer', (data: any) => {
      setStats(prev => ({ total: prev.total + 1, correct: prev.correct + (data.isCorrect ? 1 : 0) }));
      if (data.isCorrect) {
        setLeaderboard(prev => {
          if (prev.find(u => u.name === data.username)) return prev;
          const speedSec = (Math.max(0.1, data.responseSpeed / 1000)).toFixed(1);
          return [...prev, { name: data.username, speed: speedSec, text: data.answer }].sort((a, b) => parseFloat(a.speed) - parseFloat(b.speed));
        });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [params]);

  // Timer Engine
  useEffect(() => {
    if (!activeQuestion) return;
    const timerInterval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerInterval);
          endGame(activeQuestion);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerInterval);
  }, [activeQuestion, params]);

  // Kịch bản: tải từ DB (chưa có → mẫu), tự lưu 1.5s sau lần gõ cuối
  useEffect(() => {
    fetchApi(`/live-session/${params}/script`)
      .then((s: any) => { setScriptContent(s?.content ?? DEFAULT_SCRIPT); setScriptState('idle'); })
      .catch(() => { setScriptContent(DEFAULT_SCRIPT); setScriptState('error'); });
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!scriptDirty.current) return;
    setScriptState('saving');
    const t = setTimeout(() => {
      fetchApi(`/live-session/${params}/script`, { method: 'PATCH', body: JSON.stringify({ content: scriptContent }) })
        .then(() => { scriptDirty.current = false; setScriptState('saved'); })
        .catch(() => setScriptState('error'));
    }, 1500);
    return () => clearTimeout(t);
  }, [scriptContent, params]);

  // Đèn extension cập nhật mỗi 15s
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const extensionAgo = lastCommentAt ? Math.floor((nowTick - lastCommentAt) / 1000) : null;
  const extensionActive = extensionAgo !== null && extensionAgo < 120;

  // AI Analytics: đếm chủ đề tuyển sinh người xem hỏi trong comment thật của phiên
  const keywordStats = useMemo(() => {
    const out: Record<string, number> = {};
    for (const c of comments) {
      const text = String(c.text || '').toLowerCase();
      for (const [label, re] of KEYWORD_TOPICS) if (re.test(text)) out[label] = (out[label] || 0) + 1;
    }
    return out;
  }, [comments]);



  // ============ DỒNG BỘ DATA CHO TRANG BÁO CÁO (THỐNG KÊ) ============
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const reportPayload = {
        totalComments: comments.length,
        totalLeads: leads.length,
        comments: comments.map(c => ({
          id: c.id,
          time: c.time,
          user: c.name,
          content: c.text,
          intent: c.isPhone ? 'Có SĐT' : c.isHighIntent ? 'Nhu cầu cao' : c.text.match(/^[0-9A-D]\./) ? 'Tham gia Minigame' : c.text.length < 10 ? 'Tương tác' : 'Bình thường'
        })),
        leads: leads.map(l => ({
          id: l.id,
          time: l.time,
          user: l.name,
          info: l.phone !== 'Chưa có' ? l.phone : 'Inbox',
          type: l.intent === 'HOT' ? 'SĐT Trực tiếp' : 'Nhu cầu cao',
          status: l.status,
          note: l.text
        })),
        winners: leaderboard.map((w, idx) => ({
          rank: w.rank,
          user: w.name,
          time: `+${w.speed}`,
          answer: w.answer,
          type: idx < 3 ? 'Chính thức' : 'Dự bị',
          gift: idx < 3 ? 'Balo FPTU' : '-'
        })),
        keywordStats: keywordStats
      };
      localStorage.setItem(`live_report_${params}`, JSON.stringify(reportPayload));
    }
  }, [comments, leads, leaderboard, keywordStats, params]);

  // ============ ACTIONS ============
  // Backend đặt câu hỏi ACTIVE → comment "A/B/C/D" từ extension mới được chấm điểm
  const startGame = async (qId: string, timeLimit: number) => {
    try {
      await fetchApi(`/question/${qId}/start`, { method: 'POST' });
    } catch (e: any) {
      return showToast(`Không mở được câu hỏi: ${e.message}`);
    }
    setQuestions(prev => prev.map(q => q.id === qId ? { ...q, status: 'ACTIVE' } : q));
    setActiveQuestion(qId);
    setTimeLeft(timeLimit);
    setLeaderboard([]);
    setStats({ total: 0, correct: 0 });
    setStartTime(Date.now());
    setActiveTabRight('WINNERS');
  };

  const endGame = async (qId: string | null) => {
    setActiveQuestion(null);
    if (!qId) return;
    setQuestions(prev => prev.map(q => q.id === qId ? { ...q, status: 'CLOSED' } : q));
    try {
      await fetchApi(`/question/${qId}/end`, { method: 'POST' });
    } catch (e: any) {
      showToast(`Không đóng được câu hỏi: ${e.message}`);
    }
  };

  const saveQuestion = async (draft: any) => {
    const body = { content: draft.content, correctAnswer: draft.answer, options: draft.options, timeLimit: draft.timeLimit };
    try {
      const saved = draft.isNew
        ? await fetchApi('/question', { method: 'POST', body: JSON.stringify({ ...body, liveSessionId: params }) })
        : await fetchApi(`/question/${draft.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      setQuestions(prev => prev.map(q => q.id === draft.id ? toUiQuestion(saved) : q));
      setEditingQuestionId(null);
      setEditDraft(null);
    } catch (e: any) {
      showToast(`Không lưu được câu hỏi: ${e.message}`);
    }
  };

  const addQuestion = () => {
    const draft = { id: `new-${Date.now()}`, isNew: true, code: `Q${questions.length + 1}`, content: '', answer: 'A', timeLimit: 30, options: { A: '', B: '', C: '', D: '' } };
    setQuestions(prev => [...prev, draft]);
    setEditingQuestionId(draft.id);
    setEditDraft(draft);
  };

  const cancelEdit = (q: any) => {
    if (q.isNew) setQuestions(prev => prev.filter(x => x.id !== q.id));
    setEditingQuestionId(null);
    setEditDraft(null);
  };

  const createSampleQuestions = async () => {
    try {
      const created = [];
      for (const q of SAMPLE_QUESTIONS) {
        created.push(await fetchApi('/question', { method: 'POST', body: JSON.stringify({ liveSessionId: params, code: q.code, content: q.content, correctAnswer: q.answer, options: q.options, timeLimit: q.timeLimit }) }));
      }
      setQuestions(created.map(toUiQuestion));
    } catch (e: any) {
      showToast(`Không tạo được câu mẫu: ${e.message}`);
    }
  };

  // Nhận xử lý lead ↔ trả về "Chưa gọi": lưu trạng thái lead trong CRM (NEW ↔ CONTACTED), CSKH thấy ngay
  const toggleLead = async (lead: any) => {
    const toContacted = lead.status === 'Chưa gọi';
    setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, status: toContacted ? 'Đã tư vấn' : 'Chưa gọi' } : l));
    try {
      await fetchApi(`/lead/${lead.id}`, { method: 'PATCH', body: JSON.stringify({ status: toContacted ? 'CONTACTED' : 'NEW' }) });
    } catch (e: any) {
      setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, status: lead.status } : l));
      showToast(`Không lưu được lead: ${e.message}`);
    }
  };

  // TikTok không cho tự gửi DM → copy danh sách người trúng để nhắn tay
  const handleSendDMs = async () => {
    if (leaderboard.length === 0) return;
    const lines = leaderboard.map((w, i) => `${i < 3 ? '🏆' : '•'} ${w.rank}. ${w.name} — đáp án ${w.answer} — ${w.speed}${i < 3 ? ' (chính thức)' : ' (dự bị)'}`);
    try {
      await navigator.clipboard.writeText(`Người trúng minigame — ${sessionData?.title || ''}\n${lines.join('\n')}`);
      showToast('Đã copy danh sách người trúng — dán vào tin nhắn TikTok để liên hệ');
    } catch {
      showToast('Không copy được, hãy bôi đen danh sách để copy');
    }
  };

  const topKeywords = Object.entries(keywordStats).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="flex h-full bg-slate-50 font-sans text-slate-800">


      {/* LEFT PANEL: KỊCH BẢN, TRIVIA & KEYWORDS */}
      <div className="w-[500px] border-r border-slate-200 bg-white flex flex-col h-full shadow-[4px_0_24px_rgba(0,0,0,0.02)] z-10 shrink-0">

        {/* HEADER: NÚT QUAY LẠI VÀ STATUS */}
        <div className="p-5 border-b border-slate-100 bg-white/50 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => router.push('/live')}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              title="Quay lại bảng điều khiển"
            >
              <ArrowLeft size={16} />
            </button>
            <h2 className="text-sm font-black text-slate-800 tracking-tight">ĐIỀU KHIỂN LIVE</h2>
          </div>

          <div className="flex items-center justify-between mb-3">

            <div className="flex items-center gap-2">
              <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black shadow-sm uppercase ${
                sessionData?.status === 'COMPLETED' ? 'bg-slate-100 text-slate-500 border border-slate-200' : 'bg-red-50 text-red-600 border border-red-100'
              }`}>
                {sessionData?.status === 'COMPLETED' ? (
                  <>ĐÃ KẾT THÚC</>
                ) : (
                  <><span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping"></span> ĐANG PHÁT LIVE</>
                )}
              </span>
              <span className="text-[11px] font-bold text-slate-400">#{sessionData?.platform || 'TIKTOK'}</span>
            </div>
            {sessionData?.liveUrl && (
              <a href={sessionData.liveUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#005691] hover:underline">
                Mở TikTok LIVE
              </a>
            )}
          </div>
          <div className="flex items-center gap-4 mb-3">
            {sessionData?.creatorAvatar && (
              <img src={sessionData.creatorAvatar} alt="avatar" className="w-12 h-12 rounded-full border border-slate-200" />
            )}
            <div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight line-clamp-2 leading-tight">
                {sessionData?.title || 'Đang tải...'}
              </h1>
              <p className="text-[12px] font-bold text-slate-500 mt-0.5">
                @{sessionData?.creatorUsername || 'creator'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-slate-500 font-medium">
            <span className="flex items-center gap-1.5"><MessageSquare size={14} className="text-blue-500" /> {totalComments.toLocaleString()} comment</span>
            <span className="flex items-center gap-1.5"><Users size={14} className="text-green-500" /> {uniqueUsersCount.toLocaleString()} người tham gia</span>
          </div>
        </div>

        {/* Left Tabs */}
        <div className="flex p-4 pb-0 gap-1 border-b border-slate-100 bg-slate-50">
          <button onClick={() => setActiveTabLeft('SCRIPT')} className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 rounded-t-xl text-[11px] font-bold transition-all ${activeTabLeft === 'SCRIPT' ? 'bg-white text-[#F58220] border-t border-l border-r border-slate-200 shadow-[0_-4px_6px_-2px_rgba(0,0,0,0.02)]' : 'text-slate-500 hover:bg-slate-200/50 border border-transparent'}`}>
            <ListTodo size={16} /> Kịch bản
          </button>
          <button onClick={() => setActiveTabLeft('TRIVIA')} className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 rounded-t-xl text-[11px] font-bold transition-all ${activeTabLeft === 'TRIVIA' ? 'bg-white text-[#F58220] border-t border-l border-r border-slate-200 shadow-[0_-4px_6px_-2px_rgba(0,0,0,0.02)]' : 'text-slate-500 hover:bg-slate-200/50 border border-transparent'}`}>
            <Target size={16} /> Minigame
          </button>
          <button onClick={() => setActiveTabLeft('KEYWORDS')} className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 rounded-t-xl text-[11px] font-bold transition-all ${activeTabLeft === 'KEYWORDS' ? 'bg-white text-[#F58220] border-t border-l border-r border-slate-200 shadow-[0_-4px_6px_-2px_rgba(0,0,0,0.02)]' : 'text-slate-500 hover:bg-slate-200/50 border border-transparent'}`}>
            <TrendingUp size={16} /> AI Analytics
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-white">

          {/* SCRIPT TAB */}
          {activeTabLeft === 'SCRIPT' && (
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Trình soạn thảo Kịch bản</label>
                <span className={`text-[11px] font-bold ${scriptState === 'error' ? 'text-red-500' : 'text-slate-400'}`}>
                  {{ loading: 'Đang tải…', idle: 'Cả ekip cùng thấy', saving: 'Đang lưu…', saved: '✓ Đã lưu', error: 'Lỗi lưu — kiểm tra mạng' }[scriptState]}
                </span>
              </div>
              <textarea
                value={scriptContent}
                disabled={scriptState === 'loading'}
                onChange={(e) => { scriptDirty.current = true; setScriptContent(e.target.value); }}
                className="flex-1 w-full p-5 bg-yellow-50/50 border border-yellow-200 rounded-2xl text-slate-800 text-[15px] font-medium leading-relaxed focus:outline-none focus:ring-2 focus:ring-yellow-400/50 resize-none custom-scrollbar shadow-inner"
              ></textarea>
            </div>
          )}

          {/* TRIVIA TAB */}
          {activeTabLeft === 'TRIVIA' && (
            <div className="flex flex-col gap-5">
              {questions.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <p className="text-sm text-slate-400">Phiên này chưa có câu hỏi minigame.</p>
                  <button onClick={createSampleQuestions} className="px-4 py-2 bg-[#F58220] text-white text-xs font-bold rounded-xl">Tạo 3 câu mẫu</button>
                </div>
              ) : 
                questions.map((q) => (
                <div key={q.id} className={`rounded-2xl border transition-all duration-300 relative overflow-hidden ${activeQuestion === q.id ? 'border-[#F58220] shadow-[0_8px_30px_rgba(245,130,32,0.12)] bg-white' : editingQuestionId === q.id ? 'border-[#005691] shadow-lg bg-white' : 'border-slate-200 bg-slate-50/50'}`}>
                  {activeQuestion === q.id && <div className="absolute top-0 left-0 h-1 bg-[#F58220] transition-all duration-1000 ease-linear" style={{ width: `${(timeLeft / q.timeLimit) * 100}%` }} />}

                  <div className="p-5 pl-6 pt-6">
                    <div className="flex justify-between items-center mb-4">
                      <span className={`text-[10px] font-black px-2.5 py-1 rounded-md ${activeQuestion === q.id ? 'bg-[#F58220] text-white' : editingQuestionId === q.id ? 'bg-[#005691] text-white' : 'bg-slate-200 text-slate-600'}`}>{q.code}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-[#00A859] bg-green-50 px-2 py-1 rounded-md border border-green-100">Đáp án: {editingQuestionId === q.id ? editDraft?.answer : q.answer}</span>
                        {editingQuestionId !== q.id && activeQuestion !== q.id && (
                          <button
                            onClick={() => { setEditingQuestionId(q.id); setEditDraft({ ...q }); }}
                            className="w-7 h-7 rounded-lg bg-slate-100 text-slate-400 hover:bg-[#005691] hover:text-white flex items-center justify-center transition-colors"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* EDIT MODE */}
                    {editingQuestionId === q.id && editDraft ? (
                      <div className="space-y-3">
                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Câu hỏi</label>
                          <textarea
                            value={editDraft.content}
                            onChange={e => setEditDraft({ ...editDraft, content: e.target.value })}
                            rows={2}
                            className="w-full text-sm font-bold text-slate-800 border border-[#005691]/30 rounded-xl px-3 py-2 bg-blue-50/30 outline-none focus:ring-2 focus:ring-[#005691]/20 resize-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {(['A', 'B', 'C', 'D'] as const).map(opt => (
                            <div key={opt} className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${editDraft.answer === opt ? 'border-[#00A859] bg-green-50' : 'border-slate-200 bg-white'}`}>
                              <button
                                onClick={() => setEditDraft({ ...editDraft, answer: opt })}
                                className={`w-5 h-5 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 border-2 transition-colors ${editDraft.answer === opt ? 'bg-[#00A859] border-[#00A859] text-white' : 'bg-white border-slate-300 text-slate-500'}`}
                              >{opt}</button>
                              <input
                                type="text"
                                value={editDraft.options?.[opt] || ''}
                                onChange={e => setEditDraft({ ...editDraft, options: { ...editDraft.options, [opt]: e.target.value } })}
                                placeholder={`Đáp án ${opt}...`}
                                className="w-full text-xs font-semibold text-slate-700 outline-none bg-transparent"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => saveQuestion(editDraft)}
                            className="flex-1 py-2 bg-[#005691] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 size={13} /> Lưu câu hỏi
                          </button>
                          <button
                            onClick={() => cancelEdit(q)}
                            className="px-4 py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl"
                          >Hủy</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-slate-800 leading-snug mb-3">{q.content}</p>

                        <div className="grid grid-cols-2 gap-2 mb-5">
                          {(['A', 'B', 'C', 'D'] as const).map(opt => (
                            <div key={opt} className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${q.answer === opt ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                              <span className={`text-[10px] font-black w-4 h-4 flex items-center justify-center rounded ${q.answer === opt ? 'bg-[#00A859] text-white' : 'bg-slate-100 text-slate-500'}`}>{opt}</span>
                              <span className="text-xs font-semibold text-slate-700">{q.options?.[opt] || `Đáp án ${opt}...`}</span>
                            </div>
                          ))}
                        </div>

                        {activeQuestion === q.id ? (
                          <button onClick={() => endGame(q.id)} className="w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-3 rounded-xl text-xs font-bold shadow-lg">
                            <Square size={14} className="fill-white" /> KẾT THÚC CÂU HỎI
                          </button>
                        ) : (
                          <button onClick={() => startGame(q.id, q.timeLimit)} disabled={activeQuestion !== null || q.isNew} className={`w-full flex items-center justify-center gap-2 border-2 py-3 rounded-xl text-xs font-bold transition-all ${activeQuestion !== null || q.isNew ? 'bg-slate-50 border-slate-200 text-slate-400' : 'bg-white border-slate-200 hover:border-[#F58220] hover:text-[#F58220]'}`}>
                            <Play size={14} /> BẮT ĐẦU ({q.timeLimit}s)
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {activeQuestion === q.id && (
                    <div className="bg-orange-50 text-[#F58220] border-t border-orange-100 text-[10px] font-black p-2.5 flex justify-between px-5 uppercase">
                      <span className="flex items-center gap-2"><Zap size={12} className="animate-pulse fill-[#F58220]" /> CHẤM ĐIỂM TỰ ĐỘNG...</span>
                      <span className="flex items-center gap-1.5"><Timer size={12} /> {timeLeft}s</span>
                    </div>
                  )}
                </div>
              ))}
              {questions.length > 0 && !editingQuestionId && (
                <button onClick={addQuestion} disabled={activeQuestion !== null} className="w-full py-3 border-2 border-dashed border-slate-200 rounded-2xl text-xs font-bold text-slate-500 hover:border-[#F58220] hover:text-[#F58220] disabled:opacity-50">+ Thêm câu hỏi</button>
              )}
            </div>
          )}

          {/* KEYWORDS TAB */}
          {activeTabLeft === 'KEYWORDS' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <TrendingUp size={14} /> Từ khóa người xem đang hỏi nhiều nhất
                </h3>
                <div className="space-y-3">
                  {topKeywords.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-5">AI đang thu thập dữ liệu...</p>
                  ) : (
                    topKeywords.map(([kw, count], idx) => (
                      <div key={kw} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50">
                        <div className="flex items-center gap-3">
                          <span className="text-lg font-black text-[#005691]">#{idx + 1}</span>
                          <span className="font-bold text-slate-800 capitalize">{kw}</span>
                        </div>
                        <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">{count} lượt hỏi</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: COMMENTS, LEADS & WINNERS */}
      <div className="flex-1 flex flex-col h-full bg-slate-50/50 relative">
        <div className="h-[72px] bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button onClick={() => setActiveTabRight('COMMENTS')} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTabRight === 'COMMENTS' ? 'bg-white text-[#F58220] shadow-sm' : 'text-slate-500 hover:bg-slate-200/50'}`}>
              <MessageSquare size={16} /> Luồng Comment
            </button>
            <button onClick={() => setActiveTabRight('LEADS')} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all relative ${activeTabRight === 'LEADS' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-500 hover:bg-slate-200/50'}`}>
              <Phone size={16} /> Bắt Leads (AI)
              {leads.filter(l => l.status === 'Chưa gọi').length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 text-white text-[9px] font-black items-center justify-center">{leads.filter(l => l.status === 'Chưa gọi').length}</span></span>
              )}
            </button>
            <button onClick={() => setActiveTabRight('WINNERS')} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTabRight === 'WINNERS' ? 'bg-white text-[#00A859] shadow-sm' : 'text-slate-500 hover:bg-slate-200/50'}`}>
              <Trophy size={16} /> Bảng Người Trúng
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden relative p-8">

          {/* TAB: COMMENTS */}
          {activeTabRight === 'COMMENTS' && (
            <div className="absolute inset-0 p-8 flex flex-col">
              {/* BẢNG DASHBOARD WIDGETS THEO YÊU CẦU CỦA USER */}
              <div className="grid grid-cols-4 gap-4 mb-6 shrink-0">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">TỔNG BÌNH LUẬN</p>
                    <h4 className="text-3xl font-black text-slate-800">{totalComments.toLocaleString()}</h4>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center">
                    <MessageSquare size={20} className="text-blue-500" />
                  </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">LEAD THU ĐƯỢC</p>
                    <h4 className="text-3xl font-black text-orange-600">{leads.length}</h4>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-orange-50 flex items-center justify-center">
                    <Phone size={20} className="text-orange-500" />
                  </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">NGƯỜI THAM GIA</p>
                    <h4 className="text-3xl font-black text-green-600">{uniqueUsersCount.toLocaleString()}</h4>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
                    <Users size={20} className="text-green-500" />
                  </div>
                </div>
                <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-5 rounded-2xl shadow-lg border border-slate-700 flex flex-col justify-center relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500 rounded-full blur-[40px] opacity-30 -translate-y-1/2 translate-x-1/2"></div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 relative z-10">EXTENSION SYNC</p>
                  <div className="flex items-center gap-2 mt-1 relative z-10">
                    <div className={`w-3 h-3 rounded-full ${extensionActive ? 'bg-green-500 animate-pulse shadow-[0_0_12px_rgba(34,197,94,0.8)]' : 'bg-slate-500'}`}></div>
                    <span className="text-[15px] font-black text-white tracking-wide">{extensionActive ? 'Đang nhận comment' : 'Chưa có comment mới'}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 relative z-10">
                    {extensionAgo === null ? 'Chưa nhận comment nào' : extensionAgo < 60 ? 'Comment cuối vừa xong' : `Comment cuối ${Math.floor(extensionAgo / 60)} phút trước`}
                  </p>
                </div>
              </div>

              <div className="flex justify-between items-center mb-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-2"><MessageSquare size={14} className="text-[#005691]" /> Comment trực tiếp</h3>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      {tiktokStatus === 'connected' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>}
                      <span className={`relative inline-flex rounded-full h-3 w-3 ${tiktokStatus === 'connected' ? 'bg-green-500' : tiktokStatus === 'connecting' ? 'bg-yellow-500 animate-pulse' : 'bg-slate-300'}`}></span>
                    </span>
                    <span className="text-[10px] font-black uppercase text-slate-500">
                      {tiktokStatus === 'connected' ? 'AI ĐANG LẮNG NGHE' : tiktokStatus === 'connecting' ? 'ĐANG KẾT NỐI' : 'NGẮT KẾT NỐI'}
                    </span>
                  </div>

                  {tiktokStatus === 'connected' && (
                    <button onClick={async () => {
                      setTiktokStatus('disconnected');
                      const baseUrl = '/api/backend';
                      await fetch(`${baseUrl}/live-engine/disconnect`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ liveSessionId: params })
                      });
                    }} className="text-xs font-bold text-red-500 hover:text-red-700 underline transition-colors">
                      Dừng
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 bg-slate-900 rounded-3xl shadow-xl p-6 flex flex-col overflow-hidden relative border border-slate-800">
                <div className="absolute top-0 left-0 w-full h-12 bg-gradient-to-b from-slate-900 to-transparent z-10 pointer-events-none"></div>
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-4 custom-scrollbar">
                  {comments.map((cmt) => (
                    <div key={cmt.id} className={`flex flex-col gap-2 p-4 rounded-2xl border backdrop-blur-sm group ${cmt.isPhone || cmt.isHighIntent ? 'bg-red-900/30 border-red-700/50' : 'bg-slate-800/60 border-slate-700/50 hover:border-slate-600'}`}>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold text-xs ${cmt.isPhone || cmt.isHighIntent ? 'text-red-400' : 'text-blue-300'}`}>{cmt.name}</span>
                          {cmt.isMock && <span className="bg-purple-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase">MOCK</span>}
                          {cmt.isPhone && <span className="bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase">CÓ SĐT</span>}
                          {cmt.isHighIntent && <span className="bg-orange-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase">Nhu cầu cao</span>}
                        </div>
                        <span className="text-[10px] font-medium text-slate-500">{cmt.time}</span>
                      </div>
                      <div className="flex items-end justify-between gap-4">
                        <span className="text-slate-200 font-semibold text-[15px] leading-snug">{cmt.text}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-slate-900 to-transparent z-10 pointer-events-none"></div>
              </div>
            </div>
          )}

          {/* TAB: LEADS (CSKH) */}
          {activeTabRight === 'LEADS' && (
            <div className="absolute inset-0 p-8 flex flex-col">
              <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-2 mb-4"><AlertTriangle size={14} className="text-red-500" /> AI Nhận Diện Học Sinh Tiềm Năng (Leads)</h3>
              <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm p-4 overflow-y-auto custom-scrollbar flex flex-col gap-3">
                {leads.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 opacity-50"><Phone size={48} className="text-slate-300 mb-4" /><p className="font-bold text-slate-500">Hệ thống AI đang quét comment...</p></div>
                ) : (
                  leads.map((lead, idx) => {
                    // Comment của chính người này trong phiên: ưu tiên comment tuyển sinh, mới nhất trước
                    const own = comments.filter((c: any) => lead.customerId && c.customerId === lead.customerId);
                    const key = own.filter((c: any) => ['LEAD', 'ADMISSION', 'QUESTION'].includes(c.category));
                    const shown = (key.length ? key : own).slice(0, 3);
                    const who = lead.name || own[0]?.name || 'Khách LIVE';
                    return (
                    <div key={lead.id} className={`flex items-start justify-between gap-4 p-5 rounded-2xl border ${lead.status === 'Chưa gọi' ? 'bg-red-50/50 border-red-200' : 'bg-slate-50 border-slate-200 opacity-70'}`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black ${lead.status === 'Chưa gọi' ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-500'}`}>{idx + 1}</div>
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <p className="text-lg font-black tracking-wide text-slate-900">{lead.phone}</p>
                            {lead.intent === 'HOT' ? (
                              <span className="bg-red-100 text-red-700 text-[9px] px-1.5 py-0.5 rounded font-black border border-red-200">SĐT TRỰC TIẾP</span>
                            ) : (
                              <span className="bg-orange-100 text-orange-700 text-[9px] px-1.5 py-0.5 rounded font-black border border-orange-200">AI DETECT: CẦN TƯ VẤN</span>
                            )}
                          </div>
                          <p className="text-[11px] font-bold text-slate-500 flex flex-wrap items-center gap-1.5">
                            Tài khoản: <span className="text-blue-600">{who}</span>
                            <span className="bg-blue-50 text-[#005691] border border-blue-100 rounded px-1.5 py-0.5 text-[10px]">{intentLabel(lead.text)}</span>
                            {own.length > 0 && <span className="text-slate-400">· {own.length} comment</span>}
                            <TikTokChatButton handle={who} size="xs" label="Nhắn" />
                          </p>
                          {shown.length > 0 ? (
                            <ul className="mt-1.5 space-y-1">
                              {shown.map((c: any) => (
                                <li key={c.id} className="text-[13px] text-slate-800 leading-snug">
                                  <span className="text-[10px] font-bold text-slate-400 mr-1.5">{c.time}</span>“{c.text}”
                                </li>
                              ))}
                              {(key.length || own.length) > 3 && <li className="text-[10px] font-bold text-slate-400">+ {(key.length || own.length) - 3} comment khác</li>}
                            </ul>
                          ) : (
                            <p className="mt-1 text-[11px] text-slate-400 italic">Comment cũ chưa tải — xem đầy đủ ở trang CSKH</p>
                          )}
                        </div>
                      </div>
                      <button onClick={() => toggleLead(lead)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 ${lead.status === 'Chưa gọi' ? 'bg-[#F58220] hover:bg-[#e07010] text-white' : 'bg-slate-200 text-slate-600'}`}>
                        <CheckCircle2 size={16} />{lead.status === 'Chưa gọi' ? 'Chốt đơn / Nhận xử lý' : 'Đã xử lý xong'}
                      </button>
                    </div>
                  ); })
                )}
              </div>
            </div>
          )}

          {/* TAB: WINNERS (MINIGAME) */}
          {activeTabRight === 'WINNERS' && (
            <div className="absolute inset-0 p-8 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Trophy size={14} className="text-[#00A859]" /> Người Thắng Cược & Dự Bị (Auto-Ranking)
                </h3>
                {activeQuestion && (
                  <div className="flex items-center gap-4 bg-white px-4 py-1.5 rounded-full shadow-sm border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Cmt thu được: <span className="text-slate-900 font-black text-xs">{stats.total}</span></p>
                    <div className="w-[1px] h-4 bg-slate-200"></div>
                    <p className="text-[10px] font-bold text-[#00A859] uppercase">Đáp án đúng: <span className="font-black text-xs">{stats.correct}</span></p>
                  </div>
                )}
              </div>
              <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm p-4 overflow-y-auto custom-scrollbar flex flex-col gap-3">
                {leaderboard.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full py-20 opacity-50">
                    <Trophy size={48} className="text-slate-300 mb-4" />
                    <p className="font-bold text-slate-500">Chưa có ai trả lời đúng.</p>
                  </div>
                ) : (
                  <>
                    <div className="mb-2 text-xs font-black text-slate-400 uppercase tracking-widest pl-2">🏆 TOP 3 - TRÚNG QUÀ CHÍNH THỨC</div>
                    {leaderboard.slice(0, 3).map((user, idx) => (
                      <div key={user.name} className="flex items-center justify-between p-4 rounded-2xl border bg-orange-50 border-orange-200">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black bg-[#F58220] text-white shadow-sm">{user.rank}</div>
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-2">
                              {user.name}
                              {user.winCount > 0 && <span className="bg-purple-100 text-purple-700 border border-purple-200 text-[9px] px-1.5 py-0.5 rounded flex items-center gap-1"><Gift size={10}/> Trúng lần {user.winCount + 1}</span>}
                            </p>
                            <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Clock size={12}/> Tốc độ: {user.speed}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-slate-800 mb-0.5">Đáp án: {user.answer}</p>
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-[9px] font-black text-[#00A859] bg-green-50 px-2 py-0.5 rounded border border-green-100">Hợp Lệ</span>
                            <TikTokChatButton handle={user.name} size="xs" label="Nhắn" />
                          </div>
                        </div>
                      </div>
                    ))}

                    {leaderboard.length > 3 && (
                      <div className="mt-4 mb-2 text-xs font-black text-slate-400 uppercase tracking-widest pl-2">⚠️ TOP DỰ BỊ (PHÒNG HỜ BOM HÀNG)</div>
                    )}
                    {leaderboard.slice(3).map((user, idx) => (
                      <div key={user.name} className="flex items-center justify-between p-3 rounded-xl border bg-slate-50 border-slate-200 opacity-80">
                        <div className="flex items-center gap-4">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold bg-slate-200 text-slate-600">{user.rank}</div>
                          <div>
                            <p className="font-bold text-slate-700 text-sm">{user.name}</p>
                            <p className="text-[10px] font-bold text-slate-400">Tốc độ: {user.speed}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-500">{user.answer}</span>
                          <TikTokChatButton handle={user.name} size="xs" label="Nhắn" />
                        </div>
                      </div>
                    ))}

                    {!activeQuestion && (
                      <button
                        onClick={handleSendDMs}
                        disabled={sendingDMs}
                        className="mt-4 w-full py-4 rounded-2xl font-bold bg-[#005691] hover:bg-[#004a7c] text-white shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2"
                      >
                        <MessageSquare size={18} /> Copy danh sách người trúng (để nhắn tin TikTok)
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Real-time Alert Overlay */}
      {newLeadAlert && (
        <div className="fixed bottom-8 right-8 bg-gradient-to-r from-red-500 to-orange-500 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-10 fade-in z-50 border border-red-400">
          <BellRing size={24} className="animate-bounce" />
          <div>
            <p className="font-black text-sm uppercase tracking-wide">🚨 AI Detect: Có Lead Tiềm Năng Mới!</p>
            <p className="text-xs font-medium opacity-90 mt-0.5">Hệ thống vừa bắt được học sinh có nhu cầu tư vấn.</p>
          </div>
        </div>
      )}

      {/* Action Toast Notification */}
      {toastMessage && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-10 fade-in z-50 border border-slate-700">
          <CheckCircle2 size={18} className="text-[#00A859]" />
          <p className="font-bold text-sm">{toastMessage}</p>
        </div>
      )}

    </div>
  );
}
