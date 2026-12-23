import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, UserRound, X } from 'lucide-react';

const VISITOR_NAME_STORAGE_KEY = 'vovinam_visitor_name';
const VISITOR_NAME_DECISION_KEY = 'vovinam_visitor_name_prompted';

const hasCompletedPrompt = () => {
  try {
    const storedName = window.localStorage.getItem(VISITOR_NAME_STORAGE_KEY);
    const persistentDecision = window.localStorage.getItem(VISITOR_NAME_DECISION_KEY);
    if (persistentDecision === 'skipped') {
      window.localStorage.removeItem(VISITOR_NAME_DECISION_KEY);
    }
    return Boolean(storedName || persistentDecision === 'named' || window.sessionStorage.getItem(VISITOR_NAME_DECISION_KEY));
  } catch {
    return false;
  }
};

export default function VisitorNamePrompt() {
  const [visible, setVisible] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hasCompletedPrompt() || window.location.hash.startsWith('#admin')) return;
    const showTimer = window.setTimeout(() => {
      if (!document.querySelector('[role="dialog"][aria-modal="true"]')) setVisible(true);
    }, 180);
    return () => window.clearTimeout(showTimer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 220);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skipPrompt();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [visible]);

  const skipPrompt = () => {
    void import('../utils/visitorAnalytics').then(({ identifyVisitor }) => identifyVisitor('')).catch(() => {
      // Analytics remains best-effort when a browser blocks this optional request.
    });
    setVisible(false);
  };

  const submitName = (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedName = visitorName.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!normalizedName) {
      inputRef.current?.focus();
      return;
    }
    void import('../utils/visitorAnalytics').then(({ identifyVisitor }) => identifyVisitor(normalizedName)).catch(() => {
      // The public website remains usable if analytics cannot be loaded.
    });
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visitor-name-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) skipPrompt();
      }}
    >
      <div className="relative w-full max-w-[27rem] overflow-hidden rounded-[2rem] border border-white/70 bg-gradient-to-br from-[#0054A6] via-[#075fb5] to-[#00366e] p-1 shadow-[0_28px_80px_rgba(0,24,68,.5)]">
        <div className="relative overflow-hidden rounded-[1.8rem] bg-white">
          <div className="relative overflow-hidden px-6 pb-16 pt-7 text-slate-900 sm:px-7">
            <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full border-[24px] border-[#FFF200]/15" />
            <div className="pointer-events-none absolute -bottom-14 -left-10 h-32 w-32 rounded-full bg-cyan-300/15 blur-2xl" />
            <button
              type="button"
              onClick={skipPrompt}
              aria-label="Đóng form"
              className="absolute right-5 top-5 z-10 flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#0054A6] transition hover:rotate-90 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-[#0054A6]"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="relative flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF200] text-[#004488] shadow-[0_10px_24px_rgba(255,242,0,.28)]">
                <UserRound className="h-6 w-6" strokeWidth={2.4} />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-[#0054A6]">
                <Sparkles className="h-3 w-3 text-[#0054A6]" /> CLB Vovinam Xóm Chiếu
              </span>
            </div>
            <h2 id="visitor-name-title" className="relative mt-5 pr-10 text-[1.75rem] font-black leading-none tracking-tight sm:text-3xl">
              Chào bạn!
            </h2>
            <p className="relative mt-2 text-sm font-medium leading-relaxed text-slate-700">
              Cho chúng mình biết tên để chào bạn thân thiện hơn nhé.
            </p>
          </div>

          <form onSubmit={submitName} className="relative -mt-8 mx-3 mb-3 rounded-[1.5rem] border border-slate-100 bg-white p-5 shadow-[0_12px_30px_rgba(0,50,105,.12)] sm:mx-4 sm:mb-4 sm:p-6">
            <label className="block text-[11px] font-black uppercase tracking-[0.12em] text-[#0054A6]">
              Tên của bạn
              <span className="relative mt-2.5 block">
                <UserRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#0054A6]/60" />
                <input
                  ref={inputRef}
                  value={visitorName}
                  onChange={event => setVisitorName(event.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Ví dụ: Nguyễn Văn An"
                  className="h-14 w-full rounded-2xl border border-blue-100 bg-blue-50/70 pl-12 pr-4 text-base font-bold normal-case text-slate-800 outline-none transition placeholder:font-medium placeholder:text-slate-400 hover:border-blue-200 focus:border-[#0054A6] focus:bg-white focus:ring-4 focus:ring-blue-100"
                />
              </span>
            </label>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={skipPrompt}
                className="rounded-xl px-3 py-3 text-sm font-black text-slate-500 transition hover:bg-slate-100 hover:text-[#0054A6] focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                Bỏ qua
              </button>
              <button
                type="submit"
                className="group inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-[#087ddd] to-[#0054A6] px-5 text-sm font-black text-white shadow-[0_8px_18px_rgba(0,77,160,.28)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(0,77,160,.36)] focus:outline-none focus:ring-4 focus:ring-blue-200 active:translate-y-0"
              >
                Tiếp tục <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
