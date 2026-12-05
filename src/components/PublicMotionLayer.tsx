import { useEffect, useState } from 'react';
import { GLOBE_DESTINATIONS } from './globe/globeChoreography';

const CHAPTERS = GLOBE_DESTINATIONS.map((dest) => ({
  id: dest.primarySectionId,
  sectionIds: dest.sectionIds,
  number: dest.stepNumber,
  region: dest.continentLabel,
  label: dest.sectionLabel,
}));

const SECTION_TO_CHAPTER = new Map<string, string>();
for (const chapter of CHAPTERS) {
  for (const secId of chapter.sectionIds) {
    SECTION_TO_CHAPTER.set(secId, chapter.id);
  }
}

/**
 * Geographical Destination Progress Rail & scroll-reveal observer.
 * Clicking a chapter smoothly scrolls to that section and rotates the 3D globe.
 */
export function PublicMotionLayer() {
  const [activeChapter, setActiveChapter] = useState(CHAPTERS[0]?.id ?? 'hero');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const observedElements = CHAPTERS.flatMap((chapter) =>
      chapter.sectionIds
        .map((id) => document.getElementById(id))
        .filter((section): section is HTMLElement => Boolean(section)),
    );

    if (!observedElements.length || !('IntersectionObserver' in window)) return;

    const activeObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const mappedChapter = SECTION_TO_CHAPTER.get(visible.target.id);
          if (mappedChapter) setActiveChapter(mappedChapter);
        }
      },
      { threshold: [0.1, 0.3, 0.55], rootMargin: '-18% 0px -42% 0px' },
    );

    observedElements.forEach((section) => activeObserver.observe(section));

    const cardSelector =
      '#highlights article, #committees article, #schedule article, #secretariat article';
    const motionTargets = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#intro h2, #highlights h2, #about h2, #committees h2, #schedule h2, #secretariat h2, #register h2, #experience h2, ' +
          cardSelector,
      ),
    );
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      return () => activeObserver.disconnect();
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).classList.add('wm-scroll-reveal--visible');
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
    );

    motionTargets.forEach((element, index) => {
      element.classList.add('wm-scroll-reveal');
      if (element.matches(cardSelector)) {
        element.style.setProperty('--wm-reveal-delay', `${Math.min(index % 6, 4) * 60}ms`);
      }
      revealObserver.observe(element);
    });

    return () => {
      activeObserver.disconnect();
      revealObserver.disconnect();
    };
  }, []);

  return (
    <nav className="wm-chapter-nav" aria-label="Geographical chapters">
      <span className="wm-chapter-nav__rail" aria-hidden="true" />
      {CHAPTERS.map((chapter) => (
        <a
          key={chapter.id}
          href={`#${chapter.id}`}
          aria-label={`${chapter.region} — ${chapter.label}`}
          aria-current={activeChapter === chapter.id ? 'location' : undefined}
          className={`wm-chapter-nav__link ${activeChapter === chapter.id ? 'is-active' : ''}`}
        >
          <span className="wm-chapter-nav__meta">
            <span className="wm-chapter-nav__number">{chapter.number}</span>
            <span className="wm-chapter-nav__region">{chapter.region}</span>
            <span className="wm-chapter-nav__label">{chapter.label}</span>
          </span>
          <span className="wm-chapter-nav__dot" aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
