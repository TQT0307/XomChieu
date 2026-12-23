import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const languages = [
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'en', name: 'English' },
] as const;
export type PublicLanguage = (typeof languages)[number]['code'];

function LanguageFlag({ code }: { code: PublicLanguage }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 30 20" className="h-4 w-6 shrink-0 rounded-[3px] shadow-sm ring-1 ring-black/10">
      {code === 'vi' ? (
        <>
          <rect width="30" height="20" fill="#da251d" />
          <path fill="#ff0" d="M15 4 16.35 8.15 20.71 8.15 17.18 10.71 18.53 14.85 15 12.29 11.47 14.85 12.82 10.71 9.29 8.15 13.65 8.15Z" />
        </>
      ) : (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path stroke="white" strokeWidth="4" d="M0 0 30 20M0 20 30 0" />
          <path fill="#c8102e" d="M0 0 15 10 13 10 0 1.33ZM30 20 15 10 17 10 30 18.67ZM0 20 15 10 13 10 0 18.67ZM30 0 15 10 17 10 30 1.33Z" />
          <path stroke="white" strokeWidth="6" d="M15 0V20M0 10H30" />
          <path stroke="#c8102e" strokeWidth="3.6" d="M15 0V20M0 10H30" />
        </>
      )}
    </svg>
  );
}

interface LanguagePickerProps {
  language: PublicLanguage;
  disabled: boolean;
  onChange: (code: PublicLanguage) => void;
  onOpen: () => void;
}

export default function LanguagePicker({ language, disabled, onChange, onOpen }: LanguagePickerProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const label = language === 'vi' ? 'Chọn ngôn ngữ' : 'Select language';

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

  const options = languages.map(({ code, name }) => (
    <button
      key={code}
      type="button"
      lang={code}
      aria-label={name}
      aria-pressed={language === code}
      disabled={disabled}
      onClick={() => {
        setOpen(false);
        trigger.current?.focus();
        if (language !== code) onChange(code);
      }}
      className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-bold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-400 aria-pressed:bg-blue-50 aria-pressed:text-[#0054A6]"
    >
      <LanguageFlag code={code} />
      {name}
      {language === code && <Check aria-hidden="true" className="ml-auto size-4" />}
    </button>
  ));

  return (
    <div
      ref={root}
      translate="no"
      className="notranslate relative shrink-0"
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        disabled={disabled}
        aria-label={`${label} (${language.toUpperCase()})`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (!open) onOpen();
          setOpen(value => !value);
        }}
        className="flex h-10 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/30 bg-white/10 px-1.5 text-xs font-black text-white shadow-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#FFF200] aria-expanded:border-[#FFF200] sm:h-9 sm:gap-1.5 sm:px-2"
      >
        <LanguageFlag code={language} />
        <span className="max-[350px]:hidden">{language.toUpperCase()}</span>
        <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform max-[390px]:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        id={id}
        hidden={!open}
        role="group"
        aria-label={label}
        className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
      >
        {options}
      </div>
    </div>
  );
}
