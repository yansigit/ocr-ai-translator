interface CtaButtonProps {
  href: string;
  variant?: 'primary' | 'secondary';
  children: React.ReactNode;
  className?: string;
}

export default function CtaButton({
  href,
  variant = 'primary',
  children,
  className = '',
}: CtaButtonProps) {
  const base =
    'inline-flex items-center justify-center rounded-lg px-6 py-3 font-semibold transition-all duration-200 text-base';
  const variants = {
    primary:
      'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 shadow-lg shadow-amber-500/25 hover:shadow-amber-600/30',
    secondary:
      'bg-white text-amber-700 border-2 border-amber-200 hover:border-amber-300 hover:bg-amber-50',
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${base} ${variants[variant]} ${className}`}
    >
      {children}
    </a>
  );
}
