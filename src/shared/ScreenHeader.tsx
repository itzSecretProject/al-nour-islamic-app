import React from 'react';
import { ChevronLeft } from 'lucide-react';

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}

// Standard screen header: back button, centered title, optional action.
// Sticky on the canvas so long screens keep their title and back button.
export function ScreenHeader({ title, subtitle, onBack, right }: Props) {
  return (
    <header className="sticky top-0 z-20 bg-canvas/90 backdrop-blur-md pt-safe">
      <div className="flex items-center gap-2 h-14 px-3">
        <div className="w-11 flex justify-start">
          {onBack && (
            <button
              onClick={onBack}
              aria-label="Back"
              className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 active:scale-95 transition"
            >
              <ChevronLeft size={24} className="rtl:rotate-180" />
            </button>
          )}
        </div>
        <div className="flex-1 min-w-0 text-center">
          <h1 className="text-[17px] font-semibold text-fg truncate">{title}</h1>
          {subtitle && <p className="text-[12px] text-sage truncate">{subtitle}</p>}
        </div>
        <div className="w-11 flex justify-end">{right}</div>
      </div>
    </header>
  );
}

// Shared surface classes so every screen uses the same cards.
export const ui = {
  card: 'rounded-3xl bg-surface shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]',
  hero: 'rounded-3xl text-white bg-gradient-to-br from-accent-bright via-accent to-accent-deep shadow-[0_16px_32px_-14px_rgba(127,37,132,0.6)]',
  chip: 'rounded-full bg-gold/10 text-gold',
  overlay: 'fixed inset-0 z-40 bg-canvas text-fg overflow-y-auto',
};
