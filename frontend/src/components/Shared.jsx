import React from 'react';
import { Search, ChevronDown } from 'lucide-react';
import * as Classic from './SharedClassic';
import { useUiStyle } from '../uiStyle';

// Soft pastel pills (same family as the reference activity chips).
const badgeColors = {
  green: 'bg-[#DDF3E5] text-[#1E6B3E]',
  red: 'bg-[#FBE0DF] text-[#A2312B]',
  blue: 'bg-[#DCEBFB] text-[#1F5A96]',
  amber: 'bg-[#FCEBCF] text-[#8A5A0B]',
  gray: 'bg-[#EFEFF2] text-[#4B4B55]',
  purple: 'bg-[#E6E3FB] text-[#4A3FA8]',
};

const SoftBadge = ({ children, color = 'gray', className = '' }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[12px] font-semibold ${badgeColors[color] || badgeColors.gray} ${className}`}>
    {children}
  </span>
);

const SoftBtn = ({ children, icon: Icon, variant = 'primary', onClick, className = '', type = 'button', disabled = false }) => {
  const styles = {
    primary: 'bg-[var(--ui-accent)] text-white hover:bg-[var(--ui-accent-hover)] shadow-[0_6px_14px_-6px_rgba(16,16,24,0.45)]',
    outline: 'border border-[#E4E4E8] bg-white text-[#1C1C22] hover:bg-[#F5F5F7]',
    dark: 'bg-[#15151A] text-white hover:bg-black',
    ghost: 'text-[#1C1C22] hover:bg-[#F3F3F5]',
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-[13px] font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant] || styles.primary} ${className}`}>
      {Icon && <Icon className="w-4 h-4" />} {children}
    </button>
  );
};

// Page header used by most module screens: a plain title row with actions on the right.
const SoftPageTitle = ({ title, subtitle, actions, eyebrow = 'School operations' }) => (
  <div className="mb-6 flex flex-col items-start justify-between gap-4 border-b border-[#EFEFF2] pb-5 lg:flex-row lg:items-end">
    <div className="min-w-0">
      {eyebrow && <p className="mb-1 flex items-center gap-1.5 text-[12.5px] font-medium text-[#8E8E98]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--ui-accent)]" />{eyebrow}</p>}
      <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#15151A] sm:text-[24px]">{title}</h2>
      {subtitle && <p className="mt-1.5 max-w-3xl text-[13.5px] leading-6 text-[#6B6B75]">{subtitle}</p>}
    </div>
    {actions && <div className="orison-hero-actions flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const SoftCard = ({ title, subtitle, action, children, className = '', pad = 'p-6' }) => {
  const flush = /(^|\s)p-0(\s|$)/.test(pad);
  return (
  <div className={`relative overflow-hidden rounded-[20px] border border-[#ECECEF] bg-white ${pad} ${className}`}>
    {(title || action) && (
      <div className={`flex flex-wrap items-center justify-between gap-3 ${flush ? 'border-b border-[#EFEFF2] px-6 py-4' : 'mb-4'}`}>
        <div>
          {title && <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[#15151A]">{title}</h3>}
          {subtitle && <p className="mt-0.5 text-[13px] leading-5 text-[#8E8E98]">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </div>
  );
};

// Pastel stat tiles: lavender, peach, mint and sky in turn (the reference's chip colours).
const STAT_TONES = ['bg-[#ECEAFD]', 'bg-[#FDF0DC]', 'bg-[#E1F5E8]', 'bg-[#E0EFFB]', 'bg-[#FBE4E3]'];
const SoftStatCards = ({ items }) => (
  <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {items.map((s, index) => {
      const Icon = s.icon;
      const iconText = 'text-[#15151A]';
      return (
        <div key={s.label} className={`ui-stat-tile relative rounded-[20px] p-5 ${STAT_TONES[index % STAT_TONES.length]}`}>
          <div className="flex items-center justify-between">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-white ${iconText}`}>
              <Icon className="h-5 w-5" />
            </span>
            {s.delta && <span className="rounded-full bg-white/70 px-2 py-0.5 text-[12px] font-semibold text-[#1E6B3E]">{s.delta}</span>}
          </div>
          <p className="mt-4 text-[26px] font-semibold tracking-[-0.03em] text-[#15151A] tabular-nums">{s.value}</p>
          <p className="text-[13px] font-medium text-[#55555F]">{s.label}</p>
        </div>
      );
    })}
  </div>
);

const SoftSearchBar = ({ placeholder = 'Search...', className = '', value, onChange }) => (
  <div className={`relative ${className}`}>
    <Search className="w-4 h-4 text-[#b0b0b0] absolute left-3 top-1/2 -translate-y-1/2" />
    <input value={value} onChange={onChange} placeholder={placeholder} className="w-full h-10 rounded-full bg-[#F7F7F9] border border-[#E6E6EA] pl-9 pr-3 text-[13px] text-[#15151A] placeholder:text-[#9A9AA3] focus:outline-none focus:bg-white focus:ring-4 focus:ring-black/5 transition" />
  </div>
);

const SoftField = ({ label, placeholder, value, select, type = 'text', options = [], onChange, name }) => {
  // Link the visible label to its field so screen readers announce it (and clicking the label focuses the field).
  const fieldId = React.useId();
  return (
  <div>
    {label && <label htmlFor={fieldId} className="block text-[13px] font-medium text-[#55555F] mb-1.5">{label}</label>}
    <div className="relative">
      {select ? (
        <select id={fieldId} value={onChange ? value : undefined} defaultValue={onChange ? undefined : value} name={name} onChange={onChange} className="appearance-none w-full h-11 rounded-xl bg-white border border-slate-200 px-3.5 pr-9 text-[13px] font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-[#CFCFD6] transition">
          {value && <option>{value}</option>}
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input id={fieldId} type={type} placeholder={placeholder} value={onChange ? (value || '') : undefined} defaultValue={onChange ? undefined : value} name={name} onChange={onChange} className="w-full h-11 rounded-xl bg-white border border-slate-200 px-3.5 text-[13px] font-medium text-slate-700 shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-[#CFCFD6] transition" />
      )}
      {select && <ChevronDown aria-hidden="true" className="w-4 h-4 text-[#aaa] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
    </div>
  </div>
  );
};

const SoftTable = ({ columns, children }) => (
  <table className="w-full text-left">
    <thead>
      <tr className="text-[12.5px] text-[#8E8E98] border-b border-[#EFEFF2]">
        {columns.map((c, i) => (
          <th key={i} className={`py-3 font-medium ${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}`}>{c.label}</th>
        ))}
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
);

const SoftAvatar = ({ src, alt, size = 9 }) => (
  <img src={src} alt={alt} className={`w-${size} h-${size} rounded-full object-cover`} />
);

const SoftProgressBar = ({ value, color = 'bg-[var(--ui-accent)]' }) => (
  <div className="h-2 rounded-full bg-[#EFEFF2] overflow-hidden w-full">
    <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
  </div>
);

const SoftToolbar = ({ children }) => (
  <div className="flex flex-wrap items-center gap-3 mb-5 rounded-[18px] border border-[#ECECEF] bg-white p-3">{children}</div>
);

// Step-by-step form: shows one group of fields at a time with a progress header.
// The browser checks each step's required fields before moving on.
const SoftStepForm = ({ steps, onSubmit, submitLabel = 'Save', submitIcon: SubmitIcon, saving = false, resetSignal, className = '' }) => {
  const [step, setStep] = React.useState(0);
  React.useEffect(() => { setStep(0); }, [resetSignal]);
  const last = step === steps.length - 1;
  const current = steps[step];
  const handle = (event) => {
    event.preventDefault();
    const problem = current.validate ? current.validate() : null;
    if (problem) { window.alert(problem); return; }
    if (!last) { setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    onSubmit(event);
  };
  return (
    <form onSubmit={handle} className={`overflow-hidden rounded-[20px] border border-[#ECECEF] bg-white ${className}`}>
      <ol className="flex items-stretch gap-0 border-b border-[#EFEFF2] bg-[#F7F7F9] px-3 sm:px-5">
        {steps.map((item, index) => {
          const state = index < step ? 'done' : index === step ? 'current' : 'todo';
          return (
            <li key={item.title} className="flex min-w-0 flex-1 items-center">
              <button type="button" disabled={index > step} onClick={() => setStep(index)} className={`flex min-w-0 flex-1 items-center gap-2.5 border-b-2 px-2 py-4 text-left transition sm:px-3 ${state === 'current' ? 'border-[#15151A]' : 'border-transparent'} ${index > step ? 'cursor-default' : 'hover:bg-white/60'}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${state === 'done' ? 'bg-[#DDF3E5] text-[#1E6B3E]' : state === 'current' ? 'bg-[var(--ui-accent)] text-white shadow-[0_0_0_4px_rgba(16,16,24,0.08)]' : 'bg-white text-[#8E8E98] ring-1 ring-[#E4E4E8]'}`}>{state === 'done' ? '✓' : index + 1}</span>
                <span className="hidden min-w-0 sm:block"><b className={`block truncate text-[13px] ${state === 'todo' ? 'text-slate-400' : 'text-slate-800'}`}>{item.title}</b>{item.note && <span className="block truncate text-[12px] text-slate-400">{item.note}</span>}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="p-5 sm:p-6">
        <p className="mb-4 text-[12px] font-semibold text-slate-400 sm:hidden">Step {step + 1} of {steps.length} · <span className="text-slate-700">{current.title}</span></p>
        {current.content}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-[#EFEFF2] bg-[#FAFAFB] px-5 py-4 sm:px-6">
        <button type="button" onClick={() => setStep(Math.max(0, step - 1))} className={`h-10 rounded-full px-4 text-[13px] font-semibold text-[#3A3A44] transition hover:bg-[#F3F3F5] ${step === 0 ? 'invisible' : ''}`}>← Back</button>
        <span className="hidden text-[12px] text-slate-400 sm:block">Step {step + 1} of {steps.length}</span>
        <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--ui-accent)] px-5 text-[13px] font-semibold text-white transition hover:bg-[var(--ui-accent-hover)] disabled:opacity-60">
          {last ? <>{SubmitIcon && <SubmitIcon className="h-4 w-4" />}{saving ? 'Saving…' : submitLabel}</> : <>Next: {steps[step + 1].title} →</>}
        </button>
      </div>
    </form>
  );
};

// Read-only summary used on the last step of a StepForm.
const SoftReviewList = ({ items }) => (
  <dl className="grid gap-x-6 gap-y-3 rounded-2xl bg-[#F7F7F9] p-4 sm:grid-cols-2">
    {items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] font-semibold text-slate-400">{label}</dt><dd className="truncate text-[13.5px] font-semibold text-slate-800">{value || '—'}</dd></div>)}
  </dl>
);

// Each shared piece follows Settings > Appearance: Classic uses the earlier colourful version.
const pick = (Soft, Old) => { const Picked = (props) => (useUiStyle().style === 'classic' ? <Old {...props} /> : <Soft {...props} />); return Picked; };
export const Badge = pick(SoftBadge, Classic.Badge);
export const Btn = pick(SoftBtn, Classic.Btn);
export const PageTitle = pick(SoftPageTitle, Classic.PageTitle);
export const Card = pick(SoftCard, Classic.Card);
export const StatCards = pick(SoftStatCards, Classic.StatCards);
export const SearchBar = pick(SoftSearchBar, Classic.SearchBar);
export const Field = pick(SoftField, Classic.Field);
export const Table = pick(SoftTable, Classic.Table);
export const Avatar = pick(SoftAvatar, Classic.Avatar);
export const ProgressBar = pick(SoftProgressBar, Classic.ProgressBar);
export const Toolbar = pick(SoftToolbar, Classic.Toolbar);
export const StepForm = pick(SoftStepForm, Classic.StepForm);
export const ReviewList = pick(SoftReviewList, Classic.ReviewList);
