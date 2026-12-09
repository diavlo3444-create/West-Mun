import React, { useState } from 'react';
import { Shield, FileText, UserCheck, X, ExternalLink, Info } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { usePublicTable, DEFAULT_COMMITTEES, type CommitteeRow } from '../lib/content';
import { TiltCard3D } from './TiltCard3D';

interface CommitteeData {
  id: string;
  trackNumber: string;
  name: string;
  type: string;
  topic: string;
  chair: string;
  description: string;
  level: string;
}

export const CommitteesSection: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const [selectedCommittee, setSelectedCommittee] = useState<CommitteeData | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  const rows = usePublicTable<CommitteeRow>('committees', DEFAULT_COMMITTEES);
  const committees: CommitteeData[] = rows.map((r, i) => ({
    id: r.id,
    trackNumber: String(i + 1).padStart(2, '0'),
    name: r.name,
    type: r.type,
    topic: r.topic,
    chair: r.chair,
    description: r.description,
    level: r.level,
  }));
  const filterTypes = ['all', ...Array.from(new Set(committees.map((c) => c.type)))];

  const filteredCommittees =
    filterType === 'all'
      ? committees
      : committees.filter((c) => c.type === filterType);

  return (
    <section
      id="committees"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#0A252D]/74 via-[#092229]/60 to-[#0A252D]/74"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6"
        >
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">04</span>
              <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
              <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
                North America · Simulated Organs
              </span>
            </div>
            <h2
              className="text-3xl sm:text-5xl font-serif font-normal text-[#EDEAE2] tracking-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Conference{' '}
              <span className="gold-gradient-text shimmer-gold shimmer-stagger-2">
                Committees
              </span>
            </h2>
          </div>
          <p className="text-[#EDEAE2]/80 text-sm max-w-md font-light leading-relaxed">
            Each organ challenges delegates to navigate distinct mandates, voting thresholds, and procedural rules. Official names and agendas are pending announcement (TBA).
          </p>
        </motion.div>

        {/* Underlined Architectural Filter Tabs */}
        <div className="flex items-center gap-6 overflow-x-auto border-b border-[#C6A66B]/20 pb-3 mb-10 text-xs scrollbar-none">
          <span className="text-[#75A9A1] uppercase tracking-[0.2em] text-[10px] font-mono shrink-0">
            Filter Organs:
          </span>
          {filterTypes.map((type) => {
            const active = filterType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                className={`relative pb-1 font-mono uppercase tracking-[0.16em] text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#C6A66B] font-semibold'
                    : 'text-[#EDEAE2]/65 hover:text-[#EDEAE2]'
                }`}
              >
                <span>{type === 'all' ? 'All Organs' : type}</span>
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-[#C6A66B]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Committees Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCommittees.map((item, index) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 24 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
              transition={{
                duration: 0.55,
                delay: Math.min(index * 0.08, 0.48),
                ease: [0.16, 1, 0.3, 1],
              }}
              className="h-full"
            >
              <TiltCard3D className="group p-7 bg-[#0B2A33]/80 backdrop-blur-md border border-[#C6A66B]/25 hover:border-[#C6A66B]/65 transition-colors duration-300 rounded-sm flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#C6A66B]/18 tilt-depth-badge">
                    <span className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#C6A66B]">
                      {item.type}
                    </span>
                    <span className="text-[11px] font-mono text-[#75A9A1]">
                      Track {item.trackNumber}
                    </span>
                  </div>

                  <h3
                    className="text-xl font-serif text-[#EDEAE2] mb-2.5 group-hover:text-[#E0C99B] transition-colors tilt-depth-text"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Committee: <span className="text-[#C6A66B] font-semibold">{item.name}</span>
                  </h3>

                  <p className="text-[#EDEAE2]/75 text-xs leading-relaxed mb-6 font-light tilt-depth-text">
                    {item.description}
                  </p>

                  {/* Structured Fields */}
                  <div className="space-y-2.5 pt-4 border-t border-[#C6A66B]/20 text-xs mb-6 tilt-depth-text">
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-[#75A9A1] flex items-center gap-1.5 shrink-0">
                        <FileText className="w-3.5 h-3.5 text-[#C6A66B]" /> Agenda / Topic
                      </span>
                      <span className="font-mono text-[#EDEAE2] font-medium text-right">{item.topic}</span>
                    </div>
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-[#75A9A1] flex items-center gap-1.5 shrink-0">
                        <UserCheck className="w-3.5 h-3.5 text-[#C6A66B]" /> Chairperson
                      </span>
                      <span className="font-mono text-[#EDEAE2] font-medium text-right">{item.chair}</span>
                    </div>
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-[#75A9A1] flex items-center gap-1.5 shrink-0">
                        <Shield className="w-3.5 h-3.5 text-[#C6A66B]" /> Delegate Level
                      </span>
                      <span className="text-[#EDEAE2]/90 text-right">{item.level}</span>
                    </div>
                  </div>
                </div>

                {/* View Committee Details CTA Button */}
                <button
                  type="button"
                  onClick={() => setSelectedCommittee(item)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-[11px] font-mono uppercase tracking-[0.18em] font-semibold text-[#EDEAE2] bg-[#123C46]/75 hover:bg-[#C6A66B] hover:text-[#082027] border border-[#C6A66B]/35 hover:border-[#C6A66B] rounded-sm transition-all cursor-pointer tilt-depth-badge"
                >
                  <span>View Committee Dossier</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </TiltCard3D>
            </motion.article>
          ))}
        </div>

        {/* Modal for Committee Details (Preserves strict TBA / non-fabrication rules) */}
        {selectedCommittee && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071A20]/88 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="relative w-full max-w-lg bg-[#0B2A33] border border-[#C6A66B]/45 rounded-sm p-6 sm:p-8 shadow-2xl">
              <button
                type="button"
                onClick={() => setSelectedCommittee(null)}
                className="absolute top-4 right-4 text-[#75A9A1] hover:text-[#EDEAE2] p-1 rounded-sm focus:outline-none cursor-pointer"
                aria-label="Close committee details dialog"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-3">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                  {selectedCommittee.type}
                </span>
                <span className="text-[#C6A66B]/40">·</span>
                <span className="text-xs font-mono text-[#75A9A1]">
                  Track {selectedCommittee.trackNumber}
                </span>
              </div>

              <h3
                id="modal-title"
                className="text-2xl font-serif text-[#EDEAE2] mb-3"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Committee Dossier: <span className="text-[#C6A66B]">{selectedCommittee.name}</span>
              </h3>

              {selectedCommittee.name === 'TBA' && (
                <div className="p-3.5 bg-[#123C46]/70 border border-[#C6A66B]/25 rounded-sm mb-6 flex items-start gap-2.5 text-xs text-[#EDEAE2]/85">
                  <Info className="w-4 h-4 text-[#C6A66B] shrink-0 mt-0.5" />
                  <span className="font-light leading-relaxed">
                    Official committee title, background study guides, and chair appointments are pending final ratification by the Secretariat (TBA).
                  </span>
                </div>
              )}

              <div className="space-y-3.5 text-sm mb-8 divide-y divide-[#C6A66B]/18">
                <div className="pt-2.5 flex justify-between gap-4">
                  <span className="text-[#75A9A1]">Committee Name</span>
                  <span className="font-mono text-[#C6A66B]">{selectedCommittee.name}</span>
                </div>
                <div className="pt-2.5 flex justify-between gap-4">
                  <span className="text-[#75A9A1]">Primary Agenda</span>
                  <span className="font-mono text-[#C6A66B] text-right">{selectedCommittee.topic}</span>
                </div>
                <div className="pt-2.5 flex justify-between gap-4">
                  <span className="text-[#75A9A1]">Chairperson / Director</span>
                  <span className="font-mono text-[#C6A66B]">{selectedCommittee.chair}</span>
                </div>
                <div className="pt-2.5 flex justify-between gap-4">
                  <span className="text-[#75A9A1]">Experience Tier</span>
                  <span className="text-[#EDEAE2]">{selectedCommittee.level}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCommittee(null)}
                  className="px-5 py-2.5 text-xs font-mono uppercase tracking-[0.18em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#D3B67E] rounded-sm transition-colors cursor-pointer"
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
CommitteesSection.displayName = 'CommitteesSection';
