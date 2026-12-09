import React from 'react';
import { User, Shield, CheckCircle2, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { usePublicTable, DEFAULT_SECRETARIAT, type SecretariatRow } from '../lib/content';
import { safeUrl } from '../lib/safe';
import { TiltCard3D } from './TiltCard3D';

interface TeamMember {
  role: string;
  name: string;
  department: string;
  bio: string;
  image?: string;
  fallbackImage?: string;
  isConfirmed: boolean;
  appointmentNumber: string;
  imagePosition?: string;
  objectPosition?: string;
}

const SecretariatAvatar: React.FC<{
  src?: string;
  fallbackSrc?: string;
  name: string;
  positionClass?: string;
  objectPosition?: string;
}> = ({ src, fallbackSrc, name, positionClass, objectPosition }) => {
  const [currentSrc, setCurrentSrc] = React.useState<string | undefined>(src || fallbackSrc);
  const [hasFailed, setHasFailed] = React.useState(false);

  React.useEffect(() => {
    setCurrentSrc(src || fallbackSrc);
    setHasFailed(false);
  }, [src, fallbackSrc]);

  const handleError = () => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    } else {
      setHasFailed(true);
    }
  };

  if (hasFailed || !currentSrc) {
    return (
      <div className="flex flex-col items-center justify-center text-[#75A9A1] group-hover:text-[#C6A66B] transition-colors">
        <User className="w-10 h-10 mb-1 opacity-60" />
        <span className="text-[9px] sm:text-[10px] font-mono tracking-widest uppercase text-[#C6A66B]/85">
          PORTRAIT TBA
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={name}
      onError={handleError}
      width={128}
      height={128}
      decoding="async"
      className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${positionClass || 'object-center'}`}
      style={objectPosition ? { objectPosition } : undefined}
      referrerPolicy="no-referrer"
    />
  );
};

export const SecretariatSection: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();

  const rows = usePublicTable<SecretariatRow>('secretariat', DEFAULT_SECRETARIAT);
  const positionClass = { center: 'object-center', top: 'object-top', bottom: 'object-bottom' } as const;

  // Database is the source of truth; keep Ibrahim Khan default guard and preserve roster policy.
  const secretariat: TeamMember[] = rows
    .filter((r) => (r as SecretariatRow & { published?: boolean }).published !== false)
    .filter((r) => !/zain\s+firas|muaz\s+el\s*amir/i.test(r.name))
    .map((r, i) => {
      const isIbrahim = /ibrahim\s+khan/i.test(r.name);
      const image = safeUrl(r.image_url) || (isIbrahim ? '/ibrahim-khan.jpg' : undefined);
      return {
        role: r.role,
        name: r.name,
        department: r.department,
        bio: r.bio,
        image,
        fallbackImage: isIbrahim ? '/ibrahim-khan.jpg' : undefined,
        imagePosition: positionClass[r.image_position] ?? 'object-center',
        isConfirmed: r.confirmed,
        appointmentNumber: String(i + 1).padStart(2, '0'),
      };
    });

  const ibrahimDefault = DEFAULT_SECRETARIAT.find((r) => /ibrahim\s+khan/i.test(r.name));
  if (ibrahimDefault && !secretariat.some((r) => /ibrahim\s+khan/i.test(r.name))) {
    secretariat.push({
      role: ibrahimDefault.role,
      name: ibrahimDefault.name,
      department: ibrahimDefault.department,
      bio: ibrahimDefault.bio,
      image: ibrahimDefault.image_url,
      fallbackImage: '/ibrahim-khan.jpg',
      imagePosition: positionClass[ibrahimDefault.image_position] ?? 'object-top',
      isConfirmed: ibrahimDefault.confirmed,
      appointmentNumber: String(secretariat.length + 1).padStart(2, '0'),
    });
  }

  return (
    <section
      id="secretariat"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#0A252D]/74 via-[#092229]/60 to-[#0A252D]/74"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6"
        >
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">05</span>
              <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
              <span className="text-[11px] uppercase tracking-[0.22em] font-mono wm-glow-teal">
                South America · Executive Leadership
              </span>
            </div>
            <h2
              className="text-3xl sm:text-5xl font-serif font-normal text-[#EDEAE2] tracking-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              The{' '}
              <span className="gold-gradient-text shimmer-gold shimmer-stagger-1">
                Secretariat
              </span>
            </h2>
          </div>
          <p className="text-[#EDEAE2]/80 text-sm max-w-md font-light leading-relaxed">
            The executive leadership body governing WEST MUN, ensuring academic excellence, parliamentary decorum, and an unforgettable delegate experience.
          </p>
        </motion.div>

        {/* Secretariat Profiles Grid — Adaptive responsive layout filling available cards with zero blank gaps */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          {secretariat.map((member, index) => {
            const total = secretariat.length;
            let spanClass = 'col-span-12';
            if (total <= 1) {
              spanClass = 'col-span-12 max-w-lg mx-auto w-full';
            } else {
              const smSpan =
                total % 2 === 1 && index === total - 1 ? 'sm:col-span-12' : 'sm:col-span-6';
              let lgSpan = 'lg:col-span-3';
              if (total === 2) {
                lgSpan = 'lg:col-span-6';
              } else if (total % 4 === 0) {
                lgSpan = 'lg:col-span-3';
              } else if (total % 3 === 0) {
                lgSpan = 'lg:col-span-4';
              } else if (total % 4 === 1) {
                if (index >= total - 2) lgSpan = 'lg:col-span-6';
                else if (index >= total - 5) lgSpan = 'lg:col-span-4';
                else lgSpan = 'lg:col-span-3';
              } else if (total % 4 === 2) {
                lgSpan = index >= total - 2 ? 'lg:col-span-6' : 'lg:col-span-3';
              } else {
                lgSpan = index >= total - 3 ? 'lg:col-span-4' : 'lg:col-span-3';
              }
              spanClass = `col-span-12 ${smSpan} ${lgSpan}`;
            }

            return (
              <motion.article
                key={member.role + index}
                initial={{ opacity: 0, y: 24 }}
                animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
                transition={{
                  duration: 0.55,
                  delay: index * 0.1,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`${spanClass} h-full`}
              >
                <TiltCard3D
                className={`group p-6 sm:p-7 bg-[#0B2A33]/82 backdrop-blur-md border rounded-sm transition-colors duration-300 flex flex-col items-center text-center relative overflow-hidden h-full ${
                  member.isConfirmed
                    ? 'border-[#C6A66B]/45 hover:border-[#C6A66B] shadow-[0_0_28px_rgba(198,166,107,0.08)]'
                    : 'border-[#C6A66B]/22 hover:border-[#C6A66B]/55'
                }`}
              >
                {/* Top Department Label */}
                <div className="h-5 flex items-center justify-center mb-4 tilt-depth-badge">
                  <span className="text-[10px] sm:text-[11px] font-mono tracking-[0.2em] uppercase wm-glow-teal">
                    {member.department}
                  </span>
                </div>

                {/* Portrait (Preserves circular portrait aesthetic + exact fallback logic) */}
                <div className="tilt-depth-avatar w-28 h-28 sm:w-32 sm:h-32 rounded-full mb-5 relative overflow-hidden flex items-center justify-center shrink-0 bg-gradient-to-b from-[#123C46] to-[#082027] border-2 border-[#C6A66B]/55 group-hover:border-[#C6A66B] transition-all shadow-[0_0_24px_rgba(117,169,161,0.22)]">
                  <SecretariatAvatar
                    src={member.image}
                    fallbackSrc={member.fallbackImage}
                    name={member.name}
                    positionClass={member.imagePosition}
                    objectPosition={member.objectPosition}
                  />
                </div>

                {/* Role Title */}
                <div className="tilt-depth-text min-h-[2.85rem] flex items-center justify-center mb-2">
                  <h3
                    className="text-lg sm:text-xl font-serif wm-glow-ivory group-hover:text-[#E8CFA0] transition-colors leading-snug"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {member.role}
                  </h3>
                </div>

                {/* Name Lockup (Hairline Architectural Tag) */}
                <div className="tilt-depth-badge inline-flex items-center gap-1.5 px-3 py-1 bg-[#123C46]/75 border border-[#C6A66B]/35 rounded-sm mb-4 shrink-0 shadow-[0_0_16px_rgba(198,166,107,0.12)]">
                  <Shield className="w-3 h-3 text-[#C6A66B] drop-shadow-[0_0_6px_rgba(198,166,107,0.5)]" />
                  <span className="text-xs font-mono font-semibold tracking-wider gold-gradient-text shimmer-gold">
                    {member.name}
                  </span>
                </div>

                {/* Bio */}
                <div className="tilt-depth-text flex-1 flex items-start justify-center">
                  <p className="text-[#EDEAE2]/88 text-xs sm:text-[13px] leading-relaxed font-light">
                    {member.bio}
                  </p>
                </div>

                {/* Card Footer */}
                <div className="tilt-depth-text mt-6 pt-3.5 w-full border-t border-[#C6A66B]/20 flex items-center justify-between text-[10px] uppercase tracking-widest font-mono wm-glow-teal">
                  <span>Appointment {member.appointmentNumber}</span>
                  <span className={`inline-flex items-center gap-1 ${member.isConfirmed ? 'wm-glow-gold' : 'text-[#EDEAE2]/65'}`}>
                    {member.isConfirmed ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-[#C6A66B] drop-shadow-[0_0_6px_rgba(198,166,107,0.5)]" />
                        <span>Confirmed</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3 text-[#C6A66B]/75" />
                        <span>Pending TBA</span>
                      </>
                    )}
                  </span>
                </div>
                </TiltCard3D>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
});
SecretariatSection.displayName = 'SecretariatSection';
