import React, { useRef, useState, useEffect, useCallback, memo } from 'react';
import { ArrowRight, Compass, ChevronDown } from 'lucide-react';
import { useCmsContent } from '../lib/cmsContent';

interface HeroProps {
  displayedText?: string;
  isDoneTyping?: boolean;
}

const FULL_DISPATCH_TEXT =
  'The floor is open for debate. Good diplomacy unites divided nations. What global crisis will your delegation solve?';

const TypewriterDispatch = memo(({
  fallbackText,
  fallbackDone,
  dispatchText = FULL_DISPATCH_TEXT,
}: {
  fallbackText?: string;
  fallbackDone?: boolean;
  dispatchText?: string;
}) => {
  const targetText = dispatchText || FULL_DISPATCH_TEXT;
  const [text, setText] = useState(() => fallbackText || '');
  const [done, setDone] = useState(() => fallbackDone || false);

  useEffect(() => {
    if (fallbackText !== undefined) {
      setText(fallbackText);
      setDone(fallbackDone || false);
      return;
    }

    let index = 0;
    let timer: number | null = null;
    let interval: number | null = null;

    timer = window.setTimeout(() => {
      interval = window.setInterval(() => {
        index++;
        if (index <= targetText.length) {
          setText(targetText.slice(0, index));
        }
        if (index >= targetText.length) {
          if (interval !== null) clearInterval(interval);
          setDone(true);
        }
      }, 34);
    }, 400);

    return () => {
      if (timer !== null) clearTimeout(timer);
      if (interval !== null) clearInterval(interval);
    };
  }, [fallbackText, fallbackDone, targetText]);

  return (
    <p className="text-sm sm:text-base text-[#EDEAE2] font-light leading-relaxed">
      <span className="text-[#C6A66B] font-mono text-xs uppercase tracking-[0.2em] mr-3">
        Delegate Dispatch —
      </span>
      {text}
      {!done && (
        <span
          className="inline-block w-[2px] h-[1.1em] bg-[#C6A66B] align-middle ml-1 animate-blink"
          aria-hidden="true"
        />
      )}
    </p>
  );
});
TypewriterDispatch.displayName = 'TypewriterDispatch';

export const Hero: React.FC<HeroProps> = memo(({ displayedText, isDoneTyping }) => {
  const { t } = useCmsContent();
  const stage1Eyebrow = t('hero_stage1_eyebrow', 'Western Model United Nations · Riyadh 2027');
  const stage1Title = t('hero_stage1_title', 'A World United Through Diplomacy.');
  const stage1Subtitle = t(
    'hero_stage1_subtitle',
    'Western Model United Nations (WEST MUN Riyadh) — a premier student diplomacy conference convening youth delegations across continents to debate global crises, draft treaties, and advance multilateral consensus.',
  );
  const stage1ScrollHint = t('hero_stage1_scroll_hint', 'Explore the World');
  const stage2Badge = t('hero_stage2_badge', 'Plenary Session Dispatch');
  const stage2Title = t('hero_stage2_title', 'Diplomatic Engagement Across Continents');
  const stage2Dispatch = t('hero_stage2_dispatch', FULL_DISPATCH_TEXT);
  const stage2Pill1 = t('hero_stage2_pill1', 'Parliamentary Procedure').replace(/^✓\s*/, '');
  const stage2Pill2 = t('hero_stage2_pill2', 'Consensus Building').replace(/^✓\s*/, '');
  const stage2Pill3 = t('hero_stage2_pill3', 'Working Resolutions').replace(/^✓\s*/, '');
  const stage3Eyebrow = t('hero_stage3_eyebrow', 'Registration: TBA');
  const stage3Title = t('hero_stage3_title', 'Take Your Seat on the World Stage');
  const stage3Desc = t(
    'hero_stage3_description',
    'Whether representing a permanent member of the Security Council or leading an assembly coalition, WEST MUN provides the substantive arena for your diplomatic ambitions.',
  );
  const ctaPrimaryLabel = t('hero_cta_primary_label', 'Registration: TBA');
  const ctaPrimaryHref = t('hero_cta_primary_href', '#register');
  const ctaSecondaryLabel = t('hero_cta_secondary_label', 'Explore the Conference');
  const ctaSecondaryHref = t('hero_cta_secondary_href', '#intro');

  const heroTrackRef = useRef<HTMLDivElement>(null);
  const stage1Ref = useRef<HTMLDivElement>(null);
  const stage2Ref = useRef<HTMLDivElement>(null);
  const stage3Ref = useRef<HTMLDivElement>(null);
  const scrollIndicatorRef = useRef<HTMLDivElement>(null);

  const trackHeightRef = useRef<number>(0);
  const viewportHeightRef = useRef<number>(0);
  const trackTopRef = useRef<number>(0);
  const isHeroVisibleRef = useRef<boolean>(true);
  const scrollRafIdRef = useRef<number | null>(null);
  const resizeRafIdRef = useRef<number | null>(null);
  const prefersReducedMotionRef = useRef<boolean>(
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  const lastDomStateRef = useRef({
    s1Opacity: -1,
    s1Y: -999,
    s1Vis: '',
    s1Pointer: '',
    s2Opacity: -1,
    s2Y: -999,
    s2Vis: '',
    s2Pointer: '',
    s3Opacity: -1,
    s3Y: -999,
    s3Vis: '',
    s3Pointer: '',
    indOpacity: -1,
    indPointer: '',
  });

  const applyVisuals = useCallback((p: number) => {
    const last = lastDomStateRef.current;
    const isReduced = prefersReducedMotionRef.current;

    const stage1Opacity = p <= 0.24 ? 1 : Math.max(0, 1 - (p - 0.24) / 0.16);
    const stage1Y = isReduced ? 0 : p * -36;
    const stage1Vis = stage1Opacity > 0.005 ? 'visible' : 'hidden';
    const stage1Pointer = stage1Opacity > 0.02 ? 'auto' : 'none';

    if (stage1Ref.current) {
      if (Math.abs(stage1Opacity - last.s1Opacity) >= 0.003) {
        stage1Ref.current.style.opacity = stage1Opacity.toFixed(3);
        last.s1Opacity = stage1Opacity;
      }
      if (Math.abs(stage1Y - last.s1Y) >= 0.1) {
        stage1Ref.current.style.transform = `translate3d(0, ${stage1Y.toFixed(1)}px, 0)`;
        last.s1Y = stage1Y;
      }
      if (stage1Vis !== last.s1Vis) {
        stage1Ref.current.style.visibility = stage1Vis;
        last.s1Vis = stage1Vis;
      }
      if (stage1Pointer !== last.s1Pointer) {
        stage1Ref.current.style.pointerEvents = stage1Pointer;
        last.s1Pointer = stage1Pointer;
      }
    }

    let stage2Opacity = 0;
    if (p >= 0.22 && p < 0.36) stage2Opacity = (p - 0.22) / 0.14;
    else if (p >= 0.36 && p <= 0.58) stage2Opacity = 1;
    else if (p > 0.58 && p <= 0.72) stage2Opacity = Math.max(0, 1 - (p - 0.58) / 0.14);

    const stage2Y = isReduced ? 0 : (1 - stage2Opacity) * 18;
    const stage2Vis = stage2Opacity > 0.005 ? 'visible' : 'hidden';
    const stage2Pointer = stage2Opacity > 0.02 ? 'auto' : 'none';

    if (stage2Ref.current) {
      if (Math.abs(stage2Opacity - last.s2Opacity) >= 0.003) {
        stage2Ref.current.style.opacity = stage2Opacity.toFixed(3);
        last.s2Opacity = stage2Opacity;
      }
      if (Math.abs(stage2Y - last.s2Y) >= 0.1) {
        stage2Ref.current.style.transform = `translate3d(0, ${stage2Y.toFixed(1)}px, 0)`;
        last.s2Y = stage2Y;
      }
      if (stage2Vis !== last.s2Vis) {
        stage2Ref.current.style.visibility = stage2Vis;
        last.s2Vis = stage2Vis;
      }
      if (stage2Pointer !== last.s2Pointer) {
        stage2Ref.current.style.pointerEvents = stage2Pointer;
        last.s2Pointer = stage2Pointer;
      }
    }

    let stage3Opacity = 0;
    if (p >= 0.55 && p < 0.68) stage3Opacity = (p - 0.55) / 0.13;
    else if (p >= 0.68 && p <= 0.9) stage3Opacity = 1;
    else if (p > 0.9 && p <= 1.0) stage3Opacity = Math.max(0, 1 - (p - 0.9) / 0.1);

    const stage3Y = isReduced ? 0 : (1 - stage3Opacity) * 18;
    const stage3Vis = stage3Opacity > 0.005 ? 'visible' : 'hidden';
    const stage3Pointer = stage3Opacity > 0.02 ? 'auto' : 'none';

    if (stage3Ref.current) {
      if (Math.abs(stage3Opacity - last.s3Opacity) >= 0.003) {
        stage3Ref.current.style.opacity = stage3Opacity.toFixed(3);
        last.s3Opacity = stage3Opacity;
      }
      if (Math.abs(stage3Y - last.s3Y) >= 0.1) {
        stage3Ref.current.style.transform = `translate3d(0, ${stage3Y.toFixed(1)}px, 0)`;
        last.s3Y = stage3Y;
      }
      if (stage3Vis !== last.s3Vis) {
        stage3Ref.current.style.visibility = stage3Vis;
        last.s3Vis = stage3Vis;
      }
      if (stage3Pointer !== last.s3Pointer) {
        stage3Ref.current.style.pointerEvents = stage3Pointer;
        last.s3Pointer = stage3Pointer;
      }
    }

    const indicatorOpacity = p <= 0.02 ? 1 : Math.max(0, 1 - p / 0.12);
    const indicatorPointer = indicatorOpacity > 0.05 ? 'auto' : 'none';
    if (scrollIndicatorRef.current) {
      if (Math.abs(indicatorOpacity - last.indOpacity) >= 0.005) {
        scrollIndicatorRef.current.style.opacity = indicatorOpacity.toFixed(3);
        last.indOpacity = indicatorOpacity;
      }
      if (indicatorPointer !== last.indPointer) {
        scrollIndicatorRef.current.style.pointerEvents = indicatorPointer;
        last.indPointer = indicatorPointer;
      }
    }
  }, []);

  const updateOnScroll = useCallback(() => {
    const scrollableDistance = trackHeightRef.current - viewportHeightRef.current;
    if (scrollableDistance <= 0) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const currentScroll = scrollY - trackTopRef.current;
    const rawProgress = currentScroll / scrollableDistance;
    const clamped = currentScroll <= 0 ? 0 : currentScroll >= scrollableDistance ? 1 : rawProgress;
    applyVisuals(clamped);
  }, [applyVisuals]);

  const handleScroll = useCallback(() => {
    if (scrollRafIdRef.current !== null) return;
    scrollRafIdRef.current = requestAnimationFrame(() => {
      scrollRafIdRef.current = null;
      if (isHeroVisibleRef.current) updateOnScroll();
    });
  }, [updateOnScroll]);

  const updateLayoutMetrics = useCallback(() => {
    const track = heroTrackRef.current;
    const h = window.innerHeight;
    if (track) {
      trackHeightRef.current = track.offsetHeight;
      trackTopRef.current = track.offsetTop;
    } else {
      trackHeightRef.current = h * 2.4;
      trackTopRef.current = 0;
    }
    viewportHeightRef.current = h;
    updateOnScroll();
  }, [updateOnScroll]);

  const handleResize = useCallback(() => {
    if (resizeRafIdRef.current !== null) return;
    resizeRafIdRef.current = requestAnimationFrame(() => {
      resizeRafIdRef.current = null;
      updateLayoutMetrics();
    });
  }, [updateLayoutMetrics]);

  useEffect(() => {
    updateLayoutMetrics();
    const track = heroTrackRef.current;
    let observer: IntersectionObserver | null = null;
    if (track && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          isHeroVisibleRef.current = entries[0].isIntersecting;
          if (entries[0].isIntersecting) updateOnScroll();
        },
        { rootMargin: '120px 0px 120px 0px' },
      );
      observer.observe(track);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    applyVisuals(0);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
      if (scrollRafIdRef.current !== null) cancelAnimationFrame(scrollRafIdRef.current);
      if (resizeRafIdRef.current !== null) cancelAnimationFrame(resizeRafIdRef.current);
    };
  }, [applyVisuals, handleResize, handleScroll, updateLayoutMetrics, updateOnScroll]);

  return (
    <section
      id="hero"
      ref={heroTrackRef}
      className="relative z-20 w-full h-[230vh]"
    >
      {/* Sticky Fullscreen Editorial Overlay over the Persistent 3D Globe */}
      <div className="sticky top-0 h-screen w-full overflow-hidden isolate">
        {/* Soft Left-Side Editorial Readability Gradient (keeps the Earth unobstructed on desktop) */}
        <div
          className="absolute inset-0 pointer-events-none hidden lg:block"
          style={{
            background:
              'linear-gradient(90deg, rgba(7, 26, 32, 0.84) 0%, rgba(12, 42, 50, 0.56) 44%, rgba(12, 42, 50, 0.06) 72%, transparent 100%)',
          }}
        />
        {/* Mobile bottom readability gradient */}
        <div
          className="absolute inset-0 pointer-events-none lg:hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(7, 26, 32, 0.42) 0%, rgba(7, 26, 32, 0.62) 48%, rgba(7, 26, 32, 0.9) 100%)',
          }}
        />

        <div className="relative z-10 h-full w-full max-w-7xl mx-auto px-5 sm:px-8 md:px-12 flex flex-col justify-end pb-20 sm:pb-24 lg:justify-center lg:pb-0 pt-20">
          <div className="w-full max-w-2xl relative grid grid-cols-1 grid-rows-1 items-center">
            {/* STAGE 1: Opening Identity & Manifesto */}
            <div
              ref={stage1Ref}
              className="col-start-1 row-start-1 flex flex-col items-start text-left will-change-[opacity,transform]"
              style={{ opacity: 1, transform: 'translate3d(0,0,0)', visibility: 'visible' }}
            >
              <div className="flex items-center gap-3 mb-5">
                <span className="h-[1px] w-10 bg-[#C6A66B] shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.26em] wm-glow-gold">
                  {stage1Eyebrow}
                </span>
              </div>

              <h1
                className="text-4xl sm:text-6xl md:text-7xl font-normal tracking-tight wm-site-gradient-text mb-6 leading-[1.03]"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {stage1Title}
              </h1>

              <p className="text-sm sm:text-lg text-[#EDEAE2]/85 font-light leading-relaxed mb-8 max-w-xl">
                {stage1Subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#intro"
                  className="inline-flex items-center gap-3 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#082027] bg-[#C6A66B] hover:bg-[#EDEAE2] transition-colors"
                >
                  <span>{stage1ScrollHint}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href={ctaPrimaryHref}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#EDEAE2] border border-[#C6A66B]/45 bg-[#123C46]/55 hover:border-[#EDEAE2] hover:bg-[#123C46]/85 transition-colors"
                >
                  <span>{ctaPrimaryLabel}</span>
                </a>
              </div>
            </div>

            {/* STAGE 2: Plenary Session Dispatch */}
            <div
              ref={stage2Ref}
              className="col-start-1 row-start-1 flex flex-col items-start text-left will-change-[opacity,transform]"
              style={{ opacity: 0, transform: 'translate3d(0, 18px, 0)', visibility: 'hidden' }}
            >
              <div className="flex items-center gap-3 mb-4">
                <Compass className="w-4 h-4 text-[#C6A66B] drop-shadow-[0_0_8px_rgba(198,166,107,0.5)]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.26em] wm-glow-gold">
                  {stage2Badge}
                </span>
              </div>

              <h2
                className="text-3xl sm:text-5xl font-normal wm-site-gradient-text mb-6 leading-[1.06]"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {stage2Title}
              </h2>

              <div className="mb-7 py-5 px-6 bg-[#0B2A33]/85 backdrop-blur-md border-t border-b border-[#C6A66B]/35 w-full max-w-xl">
                <TypewriterDispatch
                  fallbackText={displayedText}
                  fallbackDone={isDoneTyping}
                  dispatchText={stage2Dispatch}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#75A9A1]">
                <span>{stage2Pill1}</span>
                <span className="text-[#C6A66B]/50">·</span>
                <span>{stage2Pill2}</span>
                <span className="text-[#C6A66B]/50">·</span>
                <span>{stage2Pill3}</span>
              </div>
            </div>

            {/* STAGE 3: World Stage Call to Action */}
            <div
              ref={stage3Ref}
              className="col-start-1 row-start-1 flex flex-col items-start text-left will-change-[opacity,transform]"
              style={{ opacity: 0, transform: 'translate3d(0, 18px, 0)', visibility: 'hidden' }}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="h-[1px] w-10 bg-[#C6A66B] shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.26em] wm-glow-gold">
                  {stage3Eyebrow}
                </span>
              </div>

              <h2
                className="text-3xl sm:text-5xl font-normal wm-site-gradient-text mb-5 leading-[1.06]"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {stage3Title}
              </h2>

              <p className="text-[#EDEAE2]/85 text-sm sm:text-base mb-8 max-w-xl font-light leading-relaxed">
                {stage3Desc}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={ctaPrimaryHref}
                  className="inline-flex items-center gap-3 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#082027] bg-[#C6A66B] hover:bg-[#EDEAE2] transition-colors"
                >
                  <span>{ctaPrimaryLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href={ctaSecondaryHref}
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#EDEAE2] border border-[#75A9A1]/45 bg-[#123C46]/60 hover:border-[#C6A66B] hover:text-[#C6A66B] transition-colors"
                >
                  <span>{ctaSecondaryLabel}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div
          ref={scrollIndicatorRef}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2"
          style={{ opacity: 1 }}
        >
          <a
            href="#intro"
            className="flex flex-col items-center gap-1.5 text-[10px] font-mono tracking-[0.24em] text-[#EDEAE2]/80 hover:text-[#C6A66B] uppercase transition-colors"
            aria-label="Scroll down to explore the globe"
          >
            <span>Scroll</span>
            <ChevronDown className="w-4 h-4 text-[#C6A66B] animate-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
});
Hero.displayName = 'Hero';
