'use client';

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
// Eases a 0–1 value so movements start and end softly.
export const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Calls onProgress with how far the page has scrolled through `ref`'s element, from 0 (its top reaches the top of
// the screen) to 1 (its bottom reaches the bottom). Runs once per animation frame, outside React rendering, so
// the caller can write styles straight to elements without re-rendering on every scroll event.
export function useScrollProgress<T extends HTMLElement>(onProgress: (progress: number, element: T) => void) {
  const ref = useRef<T>(null);
  const callback = useRef(onProgress);

  useEffect(() => {
    callback.current = onProgress;
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      callback.current(distance > 0 ? clamp(-rect.top / distance) : rect.top <= 0 ? 1 : 0, element);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}

// True once the element has scrolled into view; stays true so the entrance plays only once.
export function useInView<T extends Element>(threshold = 0.18) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -8% 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, inView] as const;
}

// Fades and lifts its children into place when they scroll into view. `delay` staggers items in a group.
export function Reveal({
  children,
  delay = 0,
  as: Tag = 'div',
  className = '',
  from = 'up',
}: {
  children: ReactNode;
  delay?: number;
  as?: ElementType;
  className?: string;
  from?: 'up' | 'left' | 'right' | 'scale';
}) {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <Tag
      ref={ref}
      data-visible={inView || undefined}
      data-from={from}
      className={`home-reveal ${className}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

// Counts from zero up to `value` once it scrolls into view.
export function CountUp({
  value,
  suffix = '',
  decimals = 0,
  duration = 1600,
}: {
  value: number;
  suffix?: string;
  // Digits after the decimal point, e.g. 1 to count up to 2.4.
  decimals?: number;
  duration?: number;
}) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.5);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) {
      const frame = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(frame);
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = clamp((now - start) / duration);
      const factor = 10 ** decimals;
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3)) * factor) / factor);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration, decimals]);

  return (
    <span ref={ref} aria-label={`${value.toFixed(decimals)}${suffix}`}>
      <span aria-hidden="true">
        {shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
        {suffix}
      </span>
    </span>
  );
}
