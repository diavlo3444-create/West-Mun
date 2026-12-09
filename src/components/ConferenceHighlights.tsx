import React from 'react';
import { Mic2, ScrollText, Users, Scale } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { useCmsContent } from '../lib/cmsContent';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Scale,
  ScrollText,
  Mic2,
  Users,
};

export const ConferenceHighlights: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const { t, highlightItems } = useCmsContent();

  const eyebrow = t('highlights_eyebrow', 'Asia · Core Disciplines');
  const title = t('highlights_title', 'Conference Highlights');
  const description = t(
    'highlights_description',
    'Model United Nations provides hands-on mastery of diplomacy, speechwriting, geopolitical strategy, and international dispute resolution.',
  );

  return (
    <section
      id="highlights"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#0A252D]/74 via-[#092229]/60 to-[#0A252D]/74"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">03</span>
              <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
              <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
                {eyebrow}
              </span>
            </div>
            <h2
              className="text-3xl sm:text-5xl font-serif font-normal wm-site-gradient-text tracking-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {title}
            </h2>
          </div>
          <p className="text-[#EDEAE2]/80 text-sm max-w-md font-light leading-relaxed">
            {description}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {highlightItems.map((item, idx) => {
            const Icon = (item.icon && ICON_MAP[item.icon]) || Scale;
            return (
              <motion.article
                key={item.id || item.title}
                initial={{ opacity: 0, y: 18 }}
                animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                transition={{ duration: 0.55, delay: idx * 0.1, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -4 }}
                className="group p-8 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 hover:border-[#C6A66B]/60 transition-colors duration-300 rounded-sm relative overflow-hidden"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="w-12 h-12 rounded-sm bg-[#123C46]/90 border border-[#C6A66B]/30 flex items-center justify-center text-[#C6A66B] group-hover:scale-105 group-hover:border-[#C6A66B]/70 transition-all">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-mono tracking-[0.2em] text-[#75A9A1]">
                    0{idx + 1}
                  </span>
                </div>

                <h3
                  className="text-xl font-serif text-[#EDEAE2] mb-3 group-hover:text-[#E0C99B] transition-colors"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {item.title}
                </h3>
                <p className="text-[#EDEAE2]/75 text-sm leading-relaxed mb-6 font-light">
                  {item.description}
                </p>

                <div className="pt-4 border-t border-[#C6A66B]/20 text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A66B]">
                  {item.metrics}
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
});
ConferenceHighlights.displayName = 'ConferenceHighlights';
