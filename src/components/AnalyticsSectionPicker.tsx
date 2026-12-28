import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { sectionLabels, type SectionCounts } from '../../shared/sectionViews';

const choices = Object.entries({ '': 'Toàn website', ...sectionLabels });
const number = new Intl.NumberFormat('vi-VN');

function NewViews({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
      <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
      {number.format(count)}<span className="sr-only"> lượt xem mới</span>
    </span>
  );
}

export default function AnalyticsSectionPicker({ value, counts, seen, onSelect }: {
  value: string;
  counts: SectionCounts;
  seen: SectionCounts;
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const unread = (path: string) => Math.max(0, (counts[path] || 0) - (seen[path] || 0));

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [open]);

  return (
    <div ref={root} className="relative w-full sm:w-72" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!open) setOpen(true);
        const buttons = Array.from<HTMLButtonElement>(menu.current?.querySelectorAll('button') || []);
        const index = buttons.findIndex(button => button === document.activeElement);
        const next = index < 0 ? choices.findIndex(([path]) => path === value)
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        requestAnimationFrame(() => buttons[next]?.focus());
      }
    }}>
      <button
        type="button" ref={trigger} aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-left text-sm font-bold text-[#0054A6] focus-visible:ring-2 focus-visible:ring-blue-400"
      >
        <span className="sr-only">Chọn mục để xem thống kê, </span>
        <span className="flex-1">{sectionLabels[value] || 'Toàn website'}</span>
        <NewViews count={unread(value)} />
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        id={id} ref={menu} hidden={!open} role="group" aria-label="Lượt xem theo mục"
        className="absolute right-0 top-full z-30 mt-1.5 max-h-[min(29rem,50dvh)] w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
      >
        {choices.map(([path, label]) => (
          <button
            type="button" key={path} aria-pressed={value === path}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 aria-pressed:bg-blue-50 aria-pressed:font-bold aria-pressed:text-[#0054A6]"
            onClick={() => {
              onSelect(path);
              setOpen(false);
              trigger.current?.focus({ preventScroll: true });
            }}
          >
            {label}
            <NewViews count={unread(path)} />
          </button>
        ))}
      </div>
    </div>
  );
}
