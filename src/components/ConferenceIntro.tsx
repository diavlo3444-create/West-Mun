import React from 'react';
import { Compass, BookOpen, Handshake, Globe } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { useCmsContent } from '../lib/cmsContent';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Compass,
  BookOpen,
  Handshake,
  Globe,
};

export const ConferenceIntro: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const { t, introPillars } = useCmsContent();

  const eyebrow = t('intro_eyebrow', 'Africa · Diplomatic Foundation');
  const title = t('intro_title', 'Diplomacy. Dialogue. Impact.');
  const description = t(
    'intro_description',
    'Western Model United Nations (WEST MUN) is an academic conference and student diplomacy summit in Riyadh, Saudi Arabia. Simulating the UN General Assembly, Security Council, and multilateral agencies, WEST MUN convenes high school and university delegates to represent sovereign nations, draft binding resolutions, and master international negotiation.',
  );
  const themeBadge = t('intro_theme_badge', 'Official Conference Theme');
  const themeText = t(
    'intro_theme_text',
    'To Be Announced (TBA) by the Secretariat prior to registration opening.',
  );

  return (
    <section
      id="intro"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#092229]/72 via-[#092229]/58 to-[#092229]/72"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        {/* Chapter Header (positioned harmoniously while North America rotates into focus on the right) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl mb-16"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">01</span>
            <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
            <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
              {eyebrow}
            </span>
          </div>
          <h2
            className="text-3xl sm:text-5xl font-serif font-normal wm-site-gradient-text tracking-tight leading-[1.1] mb-6"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {title}
          </h2>
          <p className="text-[#EDEAE2]/85 text-base sm:text-lg leading-relaxed font-light">
            {description}
          </p>
        </motion.div>

        {/* 3 Pillars of Diplomatic Engagement */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-14">
          {introPillars.map((pillar, index) => {
            const Icon = (pillar.icon && ICON_MAP[pillar.icon]) || Compass;
            return (
              <motion.article
                key={pillar.id || pillar.title}
                initial={{ opacity: 0, y: 24 }}
                animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
                transition={{
                  duration: 0.55,
                  delay: index * 0.1,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className="p-8 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 hover:border-[#C6A66B]/60 transition-colors duration-300 rounded-sm"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-10 h-10 rounded-sm bg-[#123C46]/90 border border-[#C6A66B]/30 flex items-center justify-center text-[#C6A66B]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#75A9A1]">
                    PILLAR 0{index + 1}
                  </span>
                </div>
                <h3
                  className="text-xl font-serif text-[#EDEAE2] mb-3"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {pillar.title}
                </h3>
                <p className="text-[#EDEAE2]/75 text-sm leading-relaxed font-light">
                  {pillar.description}
                </p>
              </motion.article>
            );
          })}
        </div>

        {/* Conference Theme Notice (Clean hairline dispatch, enforcing TBA policy) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="p-6 bg-[#123C46]/70 backdrop-blur-md border border-[#C6A66B]/30 rounded-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <Globe className="w-5 h-5 text-[#C6A66B] shrink-0" />
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B] block mb-0.5">
                {themeBadge}
              </span>
              <span className="text-sm text-[#EDEAE2]/90 font-light">
                {themeText}
              </span>
            </div>
          </div>
          <span className="text-[11px] uppercase tracking-[0.2em] font-mono text-[#75A9A1] border-b border-[#C6A66B]/35 pb-1 shrink-0">
            Status: Pending Announcement
          </span>
        </motion.div>
      </div>
    </section>
  );
});
ConferenceIntro.displayName = 'ConferenceIntro';
