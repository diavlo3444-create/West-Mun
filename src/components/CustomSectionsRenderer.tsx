import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useInView } from '../hooks/useInView';
import type { CmsCustomSection } from '../lib/cmsRegistry';

interface CustomSectionsRendererProps {
  sections: CmsCustomSection[];
}

export const CustomSectionsRenderer: React.FC<CustomSectionsRendererProps> = ({ sections }) => {
  if (!sections || sections.length === 0) return null;

  return (
    <>
      {sections.map((section) => (
        <CustomSectionBlock key={section.id} section={section} />
      ))}
    </>
  );
};

const CustomSectionBlock: React.FC<{ section: CmsCustomSection }> = ({ section }) => {
  const { ref, isInView } = useInView<HTMLElement>();

  return (
    <section
      id={section.id}
      ref={ref}
      className="section-content-visibility relative z-20 py-20 sm:py-28 bg-[#092229]/75 backdrop-blur-sm text-[#EDEAE2] border-t border-[#C6A66B]/18"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mb-12 sm:mb-16"
        >
          {section.eyebrow && (
            <div className="flex items-center gap-3 mb-3">
              <span className="w-8 h-px bg-[#C6A66B]/75" />
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A66B] font-semibold">
                {section.eyebrow}
              </span>
            </div>
          )}
          <h2
            className="text-3xl sm:text-5xl font-serif font-normal text-[#EDEAE2] tracking-tight leading-tight mb-4"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="text-[#EDEAE2]/80 text-base sm:text-lg leading-relaxed font-light">
              {section.subtitle}
            </p>
          )}
        </motion.div>

        {/* Layout Render */}
        {section.layout === 'banner' ? (
          <div className="p-8 sm:p-10 bg-gradient-to-r from-[#123C46]/85 via-[#0B2A33]/85 to-[#092229]/85 border border-[#C6A66B]/30 rounded-sm shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#75A9A1]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center relative z-10">
              {section.items.map((item) => (
                <div key={item.id} className="space-y-3">
                  {item.badge && (
                    <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                      {item.badge}
                    </span>
                  )}
                  <h3
                    className="text-xl font-serif text-[#EDEAE2]"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {item.title}
                  </h3>
                  <p className="text-[#EDEAE2]/78 text-sm leading-relaxed font-light">
                    {item.description}
                  </p>
                  {item.linkUrl && (
                    <a
                      href={item.linkUrl}
                      className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-[#C6A66B] hover:text-[#EDEAE2] uppercase tracking-[0.16em] transition-colors pt-2"
                    >
                      <span>{item.linkLabel || 'Learn more'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : section.layout === 'split' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-10">
            {section.items.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="p-8 bg-[#0B2A33]/82 border border-[#C6A66B]/25 rounded-sm hover:border-[#C6A66B]/60 transition-colors shadow-lg"
              >
                {item.badge && (
                  <span className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#C6A66B] block mb-3">
                    {item.badge}
                  </span>
                )}
                <h3
                  className="text-xl sm:text-2xl font-serif text-[#EDEAE2] mb-3"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {item.title}
                </h3>
                <p className="text-[#EDEAE2]/78 text-sm leading-relaxed mb-6 font-light">
                  {item.description}
                </p>
                {item.linkUrl && (
                  <a
                    href={item.linkUrl}
                    className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.16em] text-[#C6A66B] hover:text-[#EDEAE2] transition-colors"
                  >
                    <span>{item.linkLabel || 'Explore'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </motion.article>
            ))}
          </div>
        ) : (
          /* Default: Cards Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {section.items.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="p-7 bg-[#0B2A33]/82 border border-[#C6A66B]/25 rounded-sm hover:border-[#C6A66B]/60 transition-all duration-300 flex flex-col justify-between group shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-8 h-8 rounded-sm bg-[#123C46]/90 border border-[#C6A66B]/30 flex items-center justify-center text-[#C6A66B] group-hover:scale-105 transition-transform">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    {item.badge && (
                      <span className="text-[10px] font-mono tracking-[0.18em] uppercase text-[#75A9A1]">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <h3
                    className="text-lg font-serif text-[#EDEAE2] mb-2.5 group-hover:text-[#E0C99B] transition-colors"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {item.title}
                  </h3>
                  <p className="text-[#EDEAE2]/78 text-xs sm:text-sm leading-relaxed font-light">
                    {item.description}
                  </p>
                </div>
                {item.linkUrl && (
                  <div className="pt-6 mt-6 border-t border-[#C6A66B]/20">
                    <a
                      href={item.linkUrl}
                      className="inline-flex items-center gap-2 text-xs font-mono font-medium text-[#C6A66B] hover:text-[#EDEAE2] uppercase tracking-[0.16em] transition-colors"
                    >
                      <span>{item.linkLabel || 'Read more'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
