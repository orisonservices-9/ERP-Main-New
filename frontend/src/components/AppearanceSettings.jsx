import React from 'react';
import { Check, Pipette, RotateCcw } from 'lucide-react';
import { Card } from './Shared';
import { ACCENTS, GRADIENTS, UI_STYLES, readableAccent, resetCustom, setCustom, setUiStyle, useUiStyle } from '../uiStyle';

// Small picture of each look so people can choose without trying them all.
const LOOKS = {
  minimal: { frame: '#E7E7EA', side: '#F3F3F5', line: '#D9D9DE', pill: '#FFFFFF', panel: '#FFFFFF', banner: '#ECEAFD', bannerText: '#15151A', button: '#15151A', tiles: ['#ECEAFD', '#FDF0DC', '#E1F5E8'] },
  classic: { frame: '#F8FAFF', side: 'linear-gradient(180deg,#081126,#241A57)', line: 'rgba(255,255,255,0.25)', pill: 'linear-gradient(90deg,#4F46E5,#8B5CF6)', panel: '#F8FAFF', banner: 'linear-gradient(120deg,#0F1736,#1E1B4B 55%,#4338CA)', bannerText: '#FFFFFF', button: 'linear-gradient(90deg,#4F46E5,#8B5CF6)', tiles: ['#EEF2FF', '#ECFDF5', '#FFF7ED'] },
};

const customLook = (custom) => {
  const accent = readableAccent(custom.accent);
  const gradient = custom.gradient === 'accent' ? `linear-gradient(120deg, #111 0%, ${accent} 100%)` : custom.gradient;
  const light = GRADIENTS.find((g) => g.value === custom.gradient)?.light;
  const soft = `color-mix(in srgb, ${accent} 12%, white)`;
  return { frame: '#E7E7EA', side: '#F3F3F5', line: '#D9D9DE', pill: accent, panel: '#FFFFFF', banner: gradient, bannerText: light ? '#15151A' : '#FFFFFF', button: accent, tiles: custom.tiles === 'accent' ? [soft, soft, soft] : ['#ECEAFD', '#FDF0DC', '#E1F5E8'] };
};

const Preview = ({ look }) => (
  <div className="flex h-[118px] gap-1.5 rounded-[14px] p-1.5" style={{ background: look.frame }} aria-hidden="true">
    <div className="flex w-[30%] flex-col gap-1 rounded-[10px] p-1.5" style={{ background: look.side }}>
      <span className="mb-1 h-1.5 w-8 rounded-full" style={{ background: look.line }} />
      <span className="h-3 rounded-full" style={{ background: look.pill }} />
      {[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 w-[80%] rounded-full" style={{ background: look.line }} />)}
    </div>
    <div className="flex flex-1 flex-col gap-1.5 rounded-[10px] p-1.5" style={{ background: look.panel }}>
      <div className="flex h-9 flex-col justify-center gap-1 rounded-[8px] px-2" style={{ background: look.banner }}>
        <span className="h-1.5 w-14 rounded-full opacity-90" style={{ background: look.bannerText }} />
        <span className="h-1 w-20 rounded-full opacity-50" style={{ background: look.bannerText }} />
      </div>
      <div className="grid flex-1 grid-cols-3 gap-1">{look.tiles.map((c, i) => <span key={i} className="rounded-[6px]" style={{ background: c }} />)}</div>
      <span className="h-3 w-12 self-end rounded-full" style={{ background: look.button }} />
    </div>
  </div>
);

const Swatch = ({ selected, onClick, label, style, className = '' }) => (
  <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={selected}
    className={`relative flex items-center justify-center rounded-full ring-offset-2 transition ${selected ? 'ring-2 ring-[#15151A]' : 'ring-1 ring-black/10 hover:ring-black/30'} ${className}`} style={style}>
    {selected && <Check className="h-4 w-4 text-white drop-shadow" strokeWidth={3} />}
  </button>
);

const AppearanceSettings = () => {
  const { style, custom } = useUiStyle();
  const customOk = /^#[0-9a-f]{6}$/i.test(custom.accent);
  const darkened = customOk && readableAccent(custom.accent).toLowerCase() !== custom.accent.toLowerCase();

  return (
    <div className="space-y-6">
      <Card title="Look of your workspace" subtitle="Choose how Orison looks for you. Changes apply straight away on this computer.">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-4" role="radiogroup" aria-label="Workspace look">
          {UI_STYLES.map((s) => {
            const on = style === s.key;
            return (
              <button key={s.key} type="button" role="radio" aria-checked={on} onClick={() => setUiStyle(s.key)}
                className={`rounded-[20px] border p-3 text-left transition ${on ? 'border-[#15151A] ring-1 ring-[#15151A]' : 'border-[#E6E6EA] hover:border-[#BDBDC6]'}`}>
                <Preview look={s.key === 'custom' ? customLook(custom) : LOOKS[s.key]} />
                <div className="mt-3 flex items-start gap-2 px-1">
                  <span className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${on ? 'border-[#15151A] bg-[#15151A]' : 'border-[#CFCFD6] bg-white'}`}>{on && <Check className="h-3 w-3 text-white" strokeWidth={3} />}</span>
                  <span className="min-w-0"><b className="block text-[14px] font-semibold text-[#15151A]">{s.label}</b><span className="mt-0.5 block text-[12.5px] leading-5 text-[#6B6B75]">{s.note}</span></span>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {style === 'custom' && (
        <Card title="Custom colours" subtitle="Your colour is used for buttons, the selected menu item and progress bars. The gradient fills the page banners."
          action={<button type="button" onClick={resetCustom} className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E8] px-3 py-1.5 text-[12.5px] font-medium text-[#3A3A44] hover:bg-[#F5F5F7]"><RotateCcw className="h-3.5 w-3.5" />Reset</button>}>
          <div className="space-y-7">
            <section>
              <h4 className="text-[13px] font-semibold text-[#15151A]">School colour</h4>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {ACCENTS.map((a) => <Swatch key={a.value} label={a.name} selected={custom.accent.toLowerCase() === a.value.toLowerCase()} onClick={() => setCustom({ accent: a.value })} className="h-9 w-9" style={{ background: a.value }} />)}
                <label className="ml-1 inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#E4E4E8] pl-1 pr-3 text-[12.5px] font-medium text-[#3A3A44] hover:bg-[#F5F5F7]">
                  <span className="relative h-7 w-7 overflow-hidden rounded-full ring-1 ring-black/10" style={{ background: customOk ? custom.accent : '#15151A' }}>
                    <input type="color" value={customOk ? custom.accent : '#15151A'} onChange={(e) => setCustom({ accent: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Pick any colour" />
                  </span>
                  <Pipette className="h-3.5 w-3.5" />Any colour
                </label>
                <code className="rounded-full bg-[#F3F3F5] px-2.5 py-1 text-[12px] text-[#55555F]">{custom.accent.toUpperCase()}</code>
              </div>
              {darkened && <p className="mt-2 text-[12px] text-[#8E8E98]">This colour is light, so it is shown a little darker to keep white button text readable.</p>}
            </section>

            <section>
              <h4 className="text-[13px] font-semibold text-[#15151A]">Banner gradient</h4>
              <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-3">
                {GRADIENTS.map((g) => {
                  const on = custom.gradient === g.value;
                  const bg = g.value === 'accent' ? `linear-gradient(120deg, #111 0%, ${readableAccent(customOk ? custom.accent : '#15151A')} 100%)` : g.value;
                  return (
                    <button key={g.name} type="button" onClick={() => setCustom({ gradient: g.value })} aria-pressed={on} className="text-left">
                      <span className={`flex h-14 items-center justify-center rounded-[14px] ring-offset-2 transition ${on ? 'ring-2 ring-[#15151A]' : 'ring-1 ring-black/10 hover:ring-black/30'}`} style={{ background: bg }}>
                        {on && <Check className={`h-4 w-4 ${g.light ? 'text-[#15151A]' : 'text-white'}`} strokeWidth={3} />}
                      </span>
                      <span className="mt-1.5 block truncate text-[12px] text-[#55555F]">{g.value === 'accent' ? 'From my colour' : g.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h4 className="text-[13px] font-semibold text-[#15151A]">Number tiles</h4>
              <div className="mt-3 inline-flex rounded-full bg-[#F3F3F5] p-1">
                {[['pastel', 'Pastel mix'], ['accent', 'My colour']].map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setCustom({ tiles: k })} aria-pressed={custom.tiles === k}
                    className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition ${custom.tiles === k ? 'bg-white text-[#15151A] shadow-[0_1px_2px_rgba(16,16,24,0.08)]' : 'text-[#6B6B75] hover:text-[#15151A]'}`}>{label}</button>
                ))}
              </div>
            </section>
          </div>
        </Card>
      )}
    </div>
  );
};

export default AppearanceSettings;
