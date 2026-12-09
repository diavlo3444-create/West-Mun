import React from 'react';
import { ArrowUpRight } from 'lucide-react';

const JOURNEY = [
  {
    number: '01',
    title: 'Before the debate',
    description: 'Research the committee, understand the agenda, and arrive ready to defend a position.',
    action: 'Explore committees',
    href: '#committees',
  },
  {
    number: '02',
    title: 'In the room',
    description: 'Question, negotiate, build alliances, and work towards a resolution with other delegates.',
    action: 'View the schedule',
    href: '#schedule',
  },
  {
    number: '03',
    title: 'What stays with you',
    description: 'New perspectives, sharper arguments, and connections that extend beyond the conference.',
    action: 'About WEST MUN',
    href: '#about',
  },
];

export const ExperienceSection: React.FC = React.memo(() => (
  <section
    id="experience"
    className="relative z-20 border-t border-[#C6A66B]/18 bg-gradient-to-b from-[#082027]/74 via-[#092229]/52 to-[#0A2730]/82 py-24 sm:py-32 text-[#EDEAE2]"
  >
    <div className="mx-auto max-w-6xl px-5 sm:px-8 md:px-12">
      <div className="mb-16 grid gap-8 border-b border-[#C6A66B]/25 pb-10 md:grid-cols-[1.1fr_0.9fr] md:items-end">
        <div>
          <p className="mb-5 flex items-center gap-3 text-[11px] font-mono uppercase tracking-[0.24em] wm-glow-teal">
            <span className="font-mono wm-glow-gold">06</span>
            <span className="h-px w-8 bg-[#C6A66B]/70 shadow-[0_0_8px_rgba(198,166,107,0.45)]" />
            Oceania · The WEST MUN experience
          </p>
          <h2
            className="max-w-2xl text-4xl font-normal leading-[1.12] tracking-tight sm:text-6xl wm-site-gradient-text"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            It doesn&apos;t end when the committee does.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-7 text-[#EDEAE2]/80 font-light md:justify-self-end">
          A conference is built from the people in the room: the questions they ask, the positions they challenge, and the work they do together.
        </p>
      </div>

      <div className="bg-[#0B2A33]/55 backdrop-blur-sm border-t border-[#C6A66B]/20 px-4 sm:px-8">
        {JOURNEY.map((item) => (
          <article
            key={item.number}
            className="group grid gap-5 border-b border-[#C6A66B]/22 py-8 transition-colors hover:border-[#C6A66B]/65 md:grid-cols-[90px_1fr_1fr_190px] md:items-center"
          >
            <span className="font-mono text-xs text-[#C6A66B]">{item.number}</span>
            <h3
              className="text-2xl font-normal tracking-tight sm:text-3xl text-[#EDEAE2]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {item.title}
            </h3>
            <p className="max-w-md text-sm leading-6 text-[#EDEAE2]/78 font-light">
              {item.description}
            </p>
            <a
              href={item.href}
              className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#C6A66B] transition-colors hover:text-[#EDEAE2] md:justify-self-end"
            >
              {item.action}
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </article>
        ))}
      </div>

      <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg text-[#EDEAE2]/90" style={{ fontFamily: 'var(--font-serif)' }}>
          Applications and conference information
        </p>
        <a
          href="#register"
          className="inline-flex w-fit items-center gap-3 border border-[#C6A66B] bg-[#0B2A33]/70 px-6 py-3 text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#EDEAE2] transition-colors hover:bg-[#C6A66B] hover:text-[#082027]"
        >
          Registration details <ArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </div>
  </section>
));

ExperienceSection.displayName = 'ExperienceSection';
