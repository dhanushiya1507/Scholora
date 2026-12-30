import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils.ts';

/**
 * Aceternity-inspired ambient emerald dot-grid + radial spotlight layer
 * tuned gently for a warm cream editorial canvas (zero harsh neon gradients).
 */
export function SpotlightGridBackdrop({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dot-emerald opacity-60 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_50%,transparent_100%)]"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
        className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[520px] rounded-full bg-[#38A581]/10 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.3, delay: 0.15 }}
        className="pointer-events-none absolute top-1/3 -left-24 h-[320px] w-[380px] rounded-full bg-[#D6B66A]/14 blur-3xl"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Aceternity-inspired crisp word-by-word masked reveal for hero display headlines.
 */
export function MaskedHeadingReveal({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const words = text.split(' ');
  return (
    <h1 className={cn('font-display text-balance', className)}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden mr-[0.26em] align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{
              duration: 0.48,
              delay: 0.06 + idx * 0.065,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}

/**
 * Aceternity-inspired pointer-aware subtle emerald card highlight.
 */
export function SpotlightCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-[#E3DCCD] bg-white p-6 transition-all duration-200 hover:border-[#145C45]/45 hover:shadow-[0_12px_32px_-16px_rgba(20,92,69,0.2)]',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${pos.x}px ${pos.y}px, rgba(56, 165, 129, 0.09), transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Subtle Aceternity-style beam divider for step progression.
 */
export function AnimatedEmeraldRule({ className }: { className?: string }) {
  return (
    <div className={cn('relative h-[2px] w-full overflow-hidden rounded-full bg-[#E3DCCD]', className)}>
      <motion.div
        initial={{ x: '-100%' }}
        whileInView={{ x: '0%' }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="h-full w-full bg-gradient-to-r from-[#145C45] via-[#38A581] to-[#D6B66A]"
      />
    </div>
  );
}
