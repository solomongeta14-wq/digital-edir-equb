import type { SupportedLocale } from '@equb-edir/shared';
import { getMessages } from '@/lib/i18n';

interface FooterProps {
  locale: SupportedLocale;
}

export function Footer({ locale }: FooterProps) {
  const t = getMessages(locale);

  return (
    <footer className="border-t border-slate-200 bg-white py-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
        <p>{t.footerCopyright}</p>
        <p>v0.1.0</p>
      </div>
    </footer>
  );
}
