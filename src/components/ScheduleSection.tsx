import React, { useState } from 'react';
import { Clock, MapPin, Calendar, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { usePublicTable, DEFAULT_DAYS, DEFAULT_SESSIONS, type ScheduleDayRow, type ScheduleSessionRow } from '../lib/content';

interface ScheduleSession {
  time: string;
  title: string;
  location: string;
  description: string;
}

export const ScheduleSection: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const [activeDay, setActiveDay] = useState<number>(1);

  const dayRows = usePublicTable<ScheduleDayRow>('schedule_days', DEFAULT_DAYS);
  const sessionRows = usePublicTable<ScheduleSessionRow>('schedule_sessions', DEFAULT_SESSIONS);
  const daysData = dayRows.map((d, i) => ({
    dayNumber: i + 1,
    dayTitle: d.title,
    date: d.date_text,
    sessions: sessionRows
      .filter((x) => x.day_id === d.id)
      .map((x) => ({ time: x.time_text, title: x.title, location: x.location, description: x.description })),
  }));
  const activeData = daysData[activeDay - 1] ?? daysData[0];
  if (!activeData) return null;

  return (
    <section
      id="schedule"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#092229]/72 via-[#092229]/58 to-[#092229]/72"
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
              <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">03</span>
              <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
              <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
                Asia · Agenda of Proceedings
              </span>
            </div>
            <h2
              className="text-3xl sm:text-5xl font-serif font-normal text-[#EDEAE2] tracking-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Conference{' '}
              <span className="gold-gradient-text shimmer-gold shimmer-stagger-4">
                Schedule
              </span>
            </h2>
          </div>
          <div className="p-3.5 bg-[#0B2A33]/75 backdrop-blur-md border border-[#C6A66B]/30 rounded-sm flex items-center gap-2.5 text-xs text-[#EDEAE2]/85 max-w-md">
            <AlertCircle className="w-4 h-4 text-[#C6A66B] shrink-0" />
            <span className="font-light">Dates, times, and venue rooms are subject to change; check back for updates.</span>
          </div>
        </motion.div>

        {/* Underlined Day Selector Tabs */}
        <div className="flex items-center gap-6 mb-10 border-b border-[#C6A66B]/20 pb-3 overflow-x-auto scrollbar-none">
          {daysData.map((d) => {
            const active = activeDay === d.dayNumber;
            return (
              <button
                key={d.dayNumber}
                type="button"
                onClick={() => setActiveDay(d.dayNumber)}
                className={`relative flex items-center gap-2 pb-1 text-xs font-mono uppercase tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#C6A66B] font-semibold'
                    : 'text-[#EDEAE2]/65 hover:text-[#EDEAE2]'
                }`}
              >
                <span>Day {d.dayNumber}</span>
                <span className="text-[10px] text-[#75A9A1]">({d.date})</span>
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-[#C6A66B]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Day Title & Overview */}
        <motion.div
          key={activeData.dayNumber}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 bg-[#123C46]/72 backdrop-blur-md border border-[#C6A66B]/25 rounded-sm"
        >
          <h3
            className="text-lg font-serif text-[#EDEAE2]"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {activeData.dayTitle}
          </h3>
          <div className="flex items-center gap-2 text-xs text-[#C6A66B] font-mono">
            <Calendar className="w-4 h-4" />
            <span>Date: {activeData.date}</span>
          </div>
        </motion.div>

        {/* Editorial Timeline Layout */}
        <div className="relative ml-3 sm:ml-6 pl-7 sm:pl-10 space-y-6">
          <div
            aria-hidden="true"
            className="absolute left-0 top-2 bottom-2 w-px bg-gradient-to-b from-[#C6A66B]/60 via-[#75A9A1]/35 to-transparent"
          />
          {activeData.sessions.map((session: ScheduleSession, index: number) => (
            <motion.article
              key={session.title + activeData.dayNumber}
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              transition={{
                duration: 0.45,
                delay: index * 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative group"
            >
              {/* Timeline Diamond Marker */}
              <div
                aria-hidden="true"
                className="absolute -left-[33px] sm:-left-[45px] top-6 w-2.5 h-2.5 rotate-45 bg-[#092229] border border-[#C6A66B] group-hover:bg-[#C6A66B] transition-colors"
              />

              <motion.div
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
                className="p-6 sm:p-7 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 hover:border-[#C6A66B]/55 rounded-sm transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                  <h4
                    className="text-lg font-serif text-[#EDEAE2] group-hover:text-[#E0C99B] transition-colors"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {session.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                    <span className="flex items-center gap-1.5 text-[#C6A66B]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{session.time}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[#75A9A1]">
                      <MapPin className="w-3.5 h-3.5 text-[#C6A66B]/80" />
                      <span>Location: {session.location}</span>
                    </span>
                  </div>
                </div>

                <p className="text-[#EDEAE2]/75 text-sm leading-relaxed font-light">
                  {session.description}
                </p>
              </motion.div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
});
ScheduleSection.displayName = 'ScheduleSection';
