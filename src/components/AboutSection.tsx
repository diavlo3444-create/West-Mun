import React from 'react';
import { Target, Award, Users2, Calendar, MapPin, Building, Globe } from 'lucide-react';
import { motion } from 'motion/react';
import { useInView } from '../hooks/useInView';
import { useCmsContent } from '../lib/cmsContent';

export const AboutSection: React.FC = React.memo(() => {
  const { ref, isInView } = useInView<HTMLElement>();
  const { t } = useCmsContent();

  const eyebrow = t('about_eyebrow', 'Europe · Institutional Profile');
  const title = t('about_title', 'About Western Model United Nations');
  const description = t(
    'about_description',
    'Western Model United Nations (WEST MUN) is a student diplomacy conference hosted in Riyadh, Saudi Arabia. Established to offer an uncompromising, academically rigorous platform for high school and collegiate delegates, WEST MUN convenes future diplomats to debate international policy, author multilateral draft resolutions, and master consensus-driven diplomacy.',
  );
  const missionTitle = t('about_mission_title', 'Educational Purpose & Mission');
  const missionText = t(
    'about_mission_text',
    'Our educational mission is to foster analytical critical thinking, cross-cultural empathy, and diplomatic leadership. WEST MUN empowers emerging student delegates to deconstruct complex geopolitical deadlocks, defend sovereign policy mandates, and build durable coalitions through respectful parliamentary debate.',
  );
  const themeTitle = t('about_theme_notice_title', 'Official Conference Theme');
  const themeText = t(
    'about_theme_notice_text',
    'TBA — The Secretariat will release the annual conference theme and comprehensive delegate handbook ahead of the registration deadline.',
  );
  const whyTitle = t('about_why_title', 'Who Participates & Why Attend?');
  const whyBullet1 = t(
    'about_why_bullet1',
    'High school and university students develop fluency in international law, foreign policy, and treaty resolution drafting.',
  );
  const whyBullet2 = t(
    'about_why_bullet2',
    'Master official parliamentary procedure, unmoderated caucus strategy, and high-stakes diplomatic rhetoric under pressure.',
  );
  const whyBullet3 = t(
    'about_why_bullet3',
    'Connect with driven student delegates, faculty advisors, and institutional leaders from Riyadh and international delegations.',
  );
  const expectationsTitle = t('about_expectations_title', 'Conference Format & Academic Simulation');
  const expectationsText = t(
    'about_expectations_text',
    'Across multi-day committee proceedings led by experienced Secretariat dais officers, delegates engage in authentic simulations of the UN General Assembly, Security Council, and specialized regional committees. Expect deep background research, fast-paced crisis scenarios, and rigorous resolution voting.',
  );
  const factsDates = t('conference_dates') || t('about_facts_dates', 'TBA');
  const factsVenue = t('conference_venue') || t('about_facts_venue', 'TBA (Riyadh, Saudi Arabia)');
  const factsDelegations = t('about_facts_delegations', 'High School & University (Individual & Delegations)');
  const factsLanguage = t(
    'about_facts_language',
    'English (Official UN Parliamentary Procedure)',
  );

  return (
    <section
      id="about"
      ref={ref}
      className="section-content-visibility relative z-20 py-24 sm:py-32 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#092229]/72 via-[#092229]/56 to-[#092229]/72"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mb-16"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-[10px] tracking-[0.24em] wm-glow-gold">02</span>
            <span className="w-8 h-px bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
            <span className="text-[11px] uppercase tracking-[0.22em] wm-glow-teal font-mono">
              {eyebrow}
            </span>
          </div>
          <h2
            className="text-3xl sm:text-5xl font-serif font-normal wm-site-gradient-text tracking-tight leading-tight mb-6"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {title}
          </h2>
          <p className="text-[#EDEAE2]/85 text-base sm:text-lg leading-relaxed font-light">
            {description}
          </p>
        </motion.div>

        {/* 2-Column Split: Mission & Vision / Expectations & Fact Sheet */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 mb-12">
          {/* Mission & Why Attend */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-8"
          >
            <article className="p-8 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 rounded-sm hover:border-[#C6A66B]/55 transition-colors">
              <div className="flex items-center gap-3 mb-4 text-[#C6A66B]">
                <Target className="w-5 h-5" />
                <h3
                  className="text-xl font-serif text-[#EDEAE2]"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {missionTitle}
                </h3>
              </div>
              <p className="text-[#EDEAE2]/80 text-sm leading-relaxed mb-6 font-light">
                {missionText}
              </p>
              <div className="pt-4 border-t border-[#C6A66B]/25 text-xs text-[#EDEAE2]/85">
                <span className="text-[#C6A66B] font-mono uppercase tracking-[0.16em] text-[10px] block mb-1.5">
                  {themeTitle}
                </span>
                <p className="font-light leading-relaxed">{themeText}</p>
              </div>
            </article>

            <article className="p-8 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 rounded-sm hover:border-[#C6A66B]/55 transition-colors">
              <div className="flex items-center gap-3 mb-4 text-[#C6A66B]">
                <Award className="w-5 h-5" />
                <h3
                  className="text-xl font-serif text-[#EDEAE2]"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {whyTitle}
                </h3>
              </div>
              <ul className="space-y-3.5 text-sm text-[#EDEAE2]/80 font-light">
                <li className="flex items-start gap-3">
                  <span className="text-[#C6A66B] font-serif text-base leading-none mt-0.5">✦</span>
                  <span>{whyBullet1}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-[#C6A66B] font-serif text-base leading-none mt-0.5">✦</span>
                  <span>{whyBullet2}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-[#C6A66B] font-serif text-base leading-none mt-0.5">✦</span>
                  <span>{whyBullet3}</span>
                </li>
              </ul>
            </article>
          </motion.div>

          {/* Format + Facts Sheet */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-8"
          >
            <article className="p-8 bg-[#0B2A33]/78 backdrop-blur-md border border-[#C6A66B]/25 rounded-sm hover:border-[#C6A66B]/55 transition-colors h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4 text-[#C6A66B]">
                  <Users2 className="w-5 h-5" />
                  <h3
                    className="text-xl font-serif text-[#EDEAE2]"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {expectationsTitle}
                  </h3>
                </div>
                <p className="text-[#EDEAE2]/80 text-sm leading-relaxed mb-8 font-light">
                  {expectationsText}
                </p>
              </div>

              {/* Conference Fact Sheet Table with Mandatory TBA Policy */}
              <div className="border border-[#C6A66B]/30 rounded-sm overflow-hidden">
                <div className="bg-[#123C46]/90 px-4 py-3 border-b border-[#C6A66B]/25 text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A66B]">
                  Conference Fact Sheet
                </div>
                <dl className="divide-y divide-[#C6A66B]/18 text-xs">
                  <div className="px-4 py-3.5 flex justify-between items-center gap-4 bg-[#082027]/75">
                    <dt className="text-[#75A9A1] flex items-center gap-2 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-[#C6A66B]" />
                      <span>Dates</span>
                    </dt>
                    <dd className="font-mono text-[#EDEAE2] font-medium text-right">{factsDates}</dd>
                  </div>
                  <div className="px-4 py-3.5 flex justify-between items-center gap-4 bg-[#0B2A33]/75">
                    <dt className="text-[#75A9A1] flex items-center gap-2 shrink-0">
                      <MapPin className="w-3.5 h-3.5 text-[#C6A66B]" />
                      <span>Venue / Host City</span>
                    </dt>
                    <dd className="font-mono text-[#EDEAE2] font-medium text-right">{factsVenue}</dd>
                  </div>
                  <div className="px-4 py-3.5 flex justify-between items-center gap-4 bg-[#082027]/75">
                    <dt className="text-[#75A9A1] flex items-center gap-2 shrink-0">
                      <Building className="w-3.5 h-3.5 text-[#C6A66B]" />
                      <span>Delegations</span>
                    </dt>
                    <dd className="font-mono text-[#EDEAE2] font-medium text-right">{factsDelegations}</dd>
                  </div>
                  <div className="px-4 py-3.5 flex justify-between items-center gap-4 bg-[#0B2A33]/75">
                    <dt className="text-[#75A9A1] flex items-center gap-2 shrink-0">
                      <Globe className="w-3.5 h-3.5 text-[#C6A66B]" />
                      <span>Language</span>
                    </dt>
                    <dd className="font-mono text-[#EDEAE2] font-medium text-right">{factsLanguage}</dd>
                  </div>
                </dl>
              </div>
            </article>
          </motion.div>
        </div>
      </div>
    </section>
  );
});
AboutSection.displayName = 'AboutSection';
