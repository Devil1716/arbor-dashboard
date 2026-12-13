import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { m } from 'motion/react';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { cn } from '@/lib/utils';

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32 };

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = usePrefersReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING, delay }}
    >
      {children}
    </m.div>
  );
}

export function SlidePill({ id, className }: { id: string; className?: string }) {
  const reduce = usePrefersReducedMotion();
  if (reduce) return <span className={cn('absolute inset-0', className)} />;
  return <m.span layoutId={id} className={cn('absolute inset-0', className)} transition={SPRING} />;
}

type PressProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'>;

export function Press({ className, children, ...props }: PressProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <m.button
      whileTap={reduce ? undefined : { scale: 0.94 }}
      transition={SPRING}
      className={className}
      {...props}
    >
      {children}
    </m.button>
  );
}
