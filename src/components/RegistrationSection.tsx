import React, { useState } from 'react';
import { ShieldCheck, Calendar, Clock, MapPin, Users, LogIn, ArrowRight, GraduationCap } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { useSettings, orTba } from '../lib/content';
import { TeamRegistrationModal } from './TeamRegistrationModal';
import { ChairApplicationModal } from './ChairApplicationModal';

export const RegistrationSection: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const settings = useSettings();
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [chairModalOpen, setChairModalOpen] = useState(false);
  const chairApplicationsOpen = (settings.chair_applications_open ?? 'false').toLowerCase() === 'true';

  return (
    <section
      id="register"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#092229]/72 via-[#092229]/56 to-[#092229]/72"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mb-16"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">07</span>
            <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
            <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
              Africa · Registration Portal
            </span>
          </div>
          <h2
            className="text-3xl sm:text-5xl font-serif font-normal text-[#EDEAE2] tracking-tight leading-tight mb-6"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Registration for{' '}
            <span className="gold-gradient-text shimmer-gold shimmer-stagger-2">WEST MUN</span>
          </h2>
          <p className="text-[#EDEAE2]/85 text-base sm:text-lg leading-relaxed font-light">
            {settings.registration_intro ||
              'Secure your delegation’s place at the Western Model United Nations Conference. All official fee structures, registration schedules, and country allocation matrices are To Be Announced (TBA).'}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 max-w-6xl mx-auto">
          <motion.article
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            className="min-w-0 p-8 bg-[#0B2A33]/80 backdrop-blur-md border border-[#C6A66B]/25 rounded-sm relative flex flex-col justify-between hover:border-[#C6A66B]/60 transition-[transform,border-color,box-shadow] duration-300"
          >
            <div>
              <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 mb-5 pb-3 border-b border-[#C6A66B]/18">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                  Tier 01
                </span>
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#75A9A1]">
                  Status: TBA
                </span>
              </div>
              <h3
                className="text-xl font-serif text-[#EDEAE2] mb-2.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Early Bird Delegate
              </h3>
              <p className="text-xs text-[#EDEAE2]/75 mb-6 font-light leading-relaxed">
                Preferred country matrix allocation for individual delegates and faculty-led groups.
              </p>
              <div className="space-y-2.5 py-4 border-t border-[#C6A66B]/20 text-xs">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Registration Fee</span>
                  <span className="font-mono text-[#C6A66B] font-bold">TBA</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Application Deadline</span>
                  <span className="font-mono text-[#EDEAE2]">TBA</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Registration Window</span>
                  <span className="font-mono text-[#EDEAE2]/80">To Be Announced</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-[#C6A66B]/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#75A9A1]">
              <span>Eligibility: High School &amp; Collegiate</span>
              <span className="font-mono text-[#C6A66B]">TBA</span>
            </div>
          </motion.article>

          <motion.article
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.55, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            className="min-w-0 p-8 bg-[#123C46]/78 backdrop-blur-md border border-[#C6A66B]/50 rounded-sm relative flex flex-col justify-between shadow-[0_0_32px_rgba(198,166,107,0.08)] hover:border-[#C6A66B] transition-[transform,border-color,box-shadow] duration-300"
          >
            <div>
              <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 mb-5 pb-3 border-b border-[#C6A66B]/25">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                  Tier 02 · Standard Delegate
                </span>
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#75A9A1]">
                  Status: TBA
                </span>
              </div>
              <h3
                className="text-xl font-serif text-[#EDEAE2] mb-2.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Regular Registration
              </h3>
              <p className="text-xs text-[#EDEAE2]/80 mb-6 font-light leading-relaxed">
                General registration window for single delegates, school delegations, and independent youth diplomats.
              </p>
              <div className="space-y-2.5 py-4 border-t border-[#C6A66B]/25 text-xs">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Registration Fee</span>
                  <span className="font-mono text-[#C6A66B] font-bold">TBA</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Application Deadline</span>
                  <span className="font-mono text-[#EDEAE2]">TBA</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
                  <span className="text-[#75A9A1]">Registration Window</span>
                  <span className="font-mono text-[#EDEAE2]/85">To Be Announced</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-[#C6A66B]/25 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#EDEAE2]/80">
              <span>Eligibility: All Registered Delegates</span>
              <span className="font-mono text-[#C6A66B]">TBA</span>
            </div>
          </motion.article>

          <motion.article
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.55, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            className="min-w-0 p-8 bg-gradient-to-b from-[#123C46]/85 to-[#0B2A33]/85 backdrop-blur-md border border-[#C6A66B]/35 rounded-sm relative flex flex-col justify-between hover:border-[#C6A66B]/75 transition-[transform,border-color,box-shadow] duration-300"
          >
            <div>
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-[#C6A66B]/20">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                  Team Portal
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#75A9A1]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C6A66B]" />
                  <span>Secure Access</span>
                </span>
              </div>
              <div className="w-12 h-12 mb-5 flex items-center justify-center rounded-sm border border-[#C6A66B]/35 bg-[#075B5B]/35 text-[#C6A66B]">
                <LogIn className="w-5 h-5" />
              </div>
              <h3
                className="text-xl font-serif text-[#EDEAE2] mb-3"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Sign in as Team Member
              </h3>
              <p className="text-xs text-[#EDEAE2]/78 mb-6 font-light leading-relaxed">
                Already accepted into Security, Media, or Volunteers? Sign in to access your assigned WEST MUN team workspace.
              </p>
            </div>
            <a
              href="/login"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-xs font-mono uppercase tracking-[0.18em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#D3B67E] rounded-sm transition-all shadow-[0_2px_14px_rgba(198,166,107,0.18)]"
            >
              Sign in <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </motion.article>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 grid gap-6 lg:grid-cols-2"
        >
          <div className="p-7 sm:p-8 bg-[#0B2A33]/80 backdrop-blur-md border border-[#C6A66B]/30 rounded-sm text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 mb-3 text-[11px] font-mono text-[#C6A66B] uppercase tracking-[0.18em]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C6A66B]" />
                <span>Registration Status: To Be Announced</span>
              </div>
              <h3
                className="text-lg sm:text-xl font-serif text-[#EDEAE2] mb-2.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {settings.registration_notice_title || 'Official Delegate Registration Opening Soon (TBA)'}
              </h3>
              <p className="text-xs sm:text-sm text-[#EDEAE2]/78 font-light leading-relaxed max-w-xl mx-auto mb-6">
                {settings.registration_notice_text ||
                  'Official conference registration dates, delegate and delegation fee schedules, and committee allocation matrices will be published once conference dates and host venue agreements are ratified by the Secretariat.'}
              </p>
              <button
                type="button"
                onClick={() => setTeamModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 text-xs font-mono uppercase tracking-[0.16em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#D3B67E] rounded-sm transition-all cursor-pointer shadow-md"
              >
                <Users className="w-3.5 h-3.5 text-[#082027]" />
                <span>Apply for Conference Teams (Security, Media, Volunteers)</span>
              </button>
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-6 text-xs text-[#75A9A1] pt-4 border-t border-[#C6A66B]/20">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Calendar className="w-3.5 h-3.5 text-[#C6A66B]" />
                Dates: <strong className="text-[#EDEAE2]">{orTba(settings.conference_dates)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <MapPin className="w-3.5 h-3.5 text-[#C6A66B]" />
                Venue: <strong className="text-[#EDEAE2]">{orTba(settings.conference_venue)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Clock className="w-3.5 h-3.5 text-[#C6A66B]" />
                Portal Access: <strong className="text-[#C6A66B]">TBA</strong>
              </span>
            </div>
          </div>

          <div className="p-7 sm:p-8 bg-gradient-to-b from-[#123C46]/80 to-[#0B2A33]/82 backdrop-blur-md border border-[#C6A66B]/30 rounded-sm text-center flex flex-col items-center justify-center">
            <span
              className={`mb-4 text-[10px] font-mono uppercase tracking-[0.2em] border-b pb-1 ${
                chairApplicationsOpen
                  ? 'border-[#C6A66B] text-[#C6A66B]'
                  : 'border-[#75A9A1]/40 text-[#75A9A1]'
              }`}
            >
              Chair Applications {chairApplicationsOpen ? 'Open' : 'Closed'}
            </span>
            <GraduationCap className="mb-4 h-10 w-10 text-[#C6A66B]" />
            <h3
              className="font-serif text-xl text-[#EDEAE2]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Apply to Chair a Committee
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#EDEAE2]/78 font-light">
              {chairApplicationsOpen
                ? 'Join the Dais and help lead structured, impartial committee debate at WEST MUN 2027.'
                : 'Chair applications are not accepting submissions at the moment. Check back when the application window opens.'}
            </p>
            <button
              type="button"
              disabled={!chairApplicationsOpen}
              onClick={() => setChairModalOpen(true)}
              className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-mono uppercase tracking-[0.18em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#D3B67E] disabled:cursor-not-allowed disabled:opacity-40 rounded-sm transition-all cursor-pointer"
            >
              <GraduationCap className="h-4 w-4" />
              {chairApplicationsOpen ? 'Start chair application' : 'Applications closed'}
            </button>
          </div>
        </motion.div>
      </div>
      {teamModalOpen && <TeamRegistrationModal settings={settings} onClose={() => setTeamModalOpen(false)} />}
      {chairModalOpen && <ChairApplicationModal onClose={() => setChairModalOpen(false)} />}
    </section>
  );
});

RegistrationSection.displayName = 'RegistrationSection';
