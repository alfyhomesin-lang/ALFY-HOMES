import { useEffect, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver scroll-reveal hook.
 * Content remains readable even before animation completes and respects prefers-reduced-motion.
 */
export function useScrollReveal<T extends HTMLElement = HTMLElement>(
  threshold = 0.14
) {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionMq.matches || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, revealed };
}

/**
 * Restrained compositor-only scroll parallax progress (-1 to +1 around viewport center).
 * Clamped smoothly via requestAnimationFrame and disabled under prefers-reduced-motion or narrow viewports.
 */
export function useDepthParallax<T extends HTMLElement = HTMLElement>(
  rangePx = 18
) {
  const ref = useRef<T | null>(null);
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopMq = window.matchMedia('(min-width: 1024px)');
    if (motionMq.matches || !desktopMq.matches) {
      setOffsetY(0);
      return;
    }

    let rafId = 0;
    let ticking = false;

    const update = () => {
      ticking = false;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const center = rect.top + rect.height * 0.5;
      const normalized = Math.min(
        Math.max((vh * 0.5 - center) / (vh * 0.8), -1),
        1
      );
      setOffsetY(Math.round(normalized * rangePx * 10) / 10);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      rafId = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [rangePx]);

  return { ref, offsetY };
}
