import { clsx } from 'clsx';

const variants = {
  primary: 'bg-accent text-bg hover:bg-accent/90 font-medium',
  ghost: 'bg-transparent text-foreground-dim hover:text-foreground hover:bg-white/5',
  outline: 'bg-transparent border border-border text-foreground-dim hover:border-accent/50 hover:text-foreground',
  danger: 'bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20',
};

export default function Button({ children, variant = 'primary', size = 'md', className, loading, ...props }) {
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-6 py-2.5 text-sm' };

  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={clsx(
        'inline-flex items-center gap-2 rounded-lg transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {loading && <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  );
}
