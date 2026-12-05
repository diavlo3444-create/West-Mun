import React from 'react';
import { usePublicTable, type SponsorRow } from '../lib/content';
import { safeUrl } from '../lib/safe';

const SponsorLogo: React.FC<{ src: string; name: string }> = ({ src, name }) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return <span className="text-sm font-serif text-[#EDEAE2]">{name}</span>;
  }

  return (
    <img
      src={src}
      alt={name}
      loading="eager"
      decoding="async"
      onError={() => setFailed(true)}
      className="block max-h-16 max-w-full w-auto object-contain"
    />
  );
};

/** Hidden until the first sponsor is added in the admin panel. */
export const SponsorsSection: React.FC = React.memo(() => {
  const sponsors = usePublicTable<SponsorRow>('sponsors', []);
  if (sponsors.length === 0) return null;

  return (
    <section
      id="sponsors"
      className="relative z-20 py-20 sm:py-24 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-[#092229]/72 backdrop-blur-sm"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 md:px-12">
        <div className="flex items-center gap-3 mb-3">
          <span className="w-8 h-px bg-[#C6A66B]/75" />
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#75A9A1]">
            Institutional Allies
          </span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-serif text-[#EDEAE2] tracking-tight mb-10"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          Sponsors &amp; <span className="gold-gradient-text">Partners</span>
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {sponsors.map((sp) => {
            const logo = safeUrl(sp.logo_url);
            const href = safeUrl(sp.website_url);
            const inner = (
              <div className="h-full p-5 bg-[#0B2A33]/82 border border-[#C6A66B]/25 hover:border-[#C6A66B]/65 rounded-sm transition-colors flex flex-col items-center justify-center text-center gap-2 min-h-[120px]">
                {logo ? (
                  <SponsorLogo src={logo} name={sp.name} />
                ) : (
                  <span className="text-sm font-serif text-[#EDEAE2]">{sp.name}</span>
                )}
                {sp.tier && (
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                    {sp.tier}
                  </span>
                )}
                {sp.description && (
                  <p className="text-[11px] text-[#EDEAE2]/75 mt-1 line-clamp-2 leading-relaxed font-light">
                    {sp.description}
                  </p>
                )}
              </div>
            );
            return href ? (
              <a key={sp.id} href={href} target="_blank" rel="noopener noreferrer" aria-label={sp.name}>
                {inner}
              </a>
            ) : (
              <div key={sp.id}>{inner}</div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
SponsorsSection.displayName = 'SponsorsSection';
