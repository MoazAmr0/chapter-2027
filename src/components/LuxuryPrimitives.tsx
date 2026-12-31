import { type ButtonHTMLAttributes, type ReactNode } from 'react';

export function OrnamentDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mx-auto flex items-center justify-center gap-3 ${className}`}
    >
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#C6A66B]/75 sm:w-16" />
      <span className="h-1.5 w-1.5 rotate-45 border border-[#C6A66B]/85 bg-[#0B0B0D]/60" />
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#C6A66B]/75 sm:w-16" />
    </div>
  );
}

interface PalaceButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: ReactNode;
}

export function PalaceButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: PalaceButtonProps) {
  const base =
    'group relative inline-flex min-h-[46px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-6 py-2.5 text-sm font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D] disabled:pointer-events-none disabled:opacity-50 sm:px-8 sm:text-[15px]';

  const variants = {
    primary:
      'border border-[#C6A66B]/85 bg-[#0B0B0D]/74 text-[#F1E9DA] backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(241,233,218,0.12)] hover:border-[#DFC79A] hover:bg-[#171719]/88 hover:text-[#DFC79A] active:scale-[0.985]',
    secondary:
      'border border-[#806747]/70 bg-[#171719]/64 text-[#F1E9DA]/92 backdrop-blur-md hover:border-[#C6A66B] hover:bg-[#171719]/88 hover:text-[#F1E9DA] active:scale-[0.985]',
    ghost:
      'border border-transparent bg-transparent text-[#C6A66B] hover:bg-[#C6A66B]/10 hover:text-[#F1E9DA] active:scale-[0.985]',
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
