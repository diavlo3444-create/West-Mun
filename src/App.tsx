import { useState, useCallback, useEffect } from 'react';
import { OpeningIntro } from './components/OpeningIntro';
import { PublicMotionLayer } from './components/PublicMotionLayer';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { DiplomaticGlobeStage } from './components/DiplomaticGlobeStage';
import { ConferenceIntro } from './components/ConferenceIntro';
import { ConferenceHighlights } from './components/ConferenceHighlights';
import { AboutSection } from './components/AboutSection';
import { CommitteesSection } from './components/CommitteesSection';
import { ScheduleSection } from './components/ScheduleSection';
import { SecretariatSection } from './components/SecretariatSection';
import { RegistrationSection } from './components/RegistrationSection';
import { ExperienceSection } from './components/ExperienceSection';
import { Footer } from './components/Footer';
import { AnnouncementsSection } from './components/AnnouncementsSection';
import { DocumentsSection } from './components/DocumentsSection';
import { SponsorsSection } from './components/SponsorsSection';
import { CustomSectionsRenderer } from './components/CustomSectionsRenderer';
import { useCmsContent } from './lib/cmsContent';

function isPreviewContext(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const search = window.location.search || '';
    if (search.includes('preview=') || window.location.pathname === '/preview') return true;
    if (window.self !== window.top) return true;
  } catch {}
  return false;
}

export default function App() {
  const { customSections } = useCmsContent();
  const [menuOpen, setMenuOpen] = useState(false);

  const [introFinished, setIntroFinished] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (isPreviewContext()) return true;
      return sessionStorage.getItem('westmun_intro_seen') === 'true';
    } catch {
      return false;
    }
  });

  const [introFlying, setIntroFlying] = useState(() => isPreviewContext());
  const [introKey, setIntroKey] = useState(1);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'WESTMUN_CMS_PREVIEW_SCROLL' && e.data.sectionId) {
        const secId = String(e.data.sectionId).replace(/^section:/, '');
        const targetMap: Record<string, string> = {
          hero: 'hero',
          intro: 'intro',
          highlights: 'highlights',
          about: 'about',
          committees: 'committees',
          schedule: 'schedule',
          secretariat: 'secretariat',
          registration: 'register',
          announcements: 'announcements',
          sponsors: 'sponsors',
          documents: 'documents',
        };
        const domId = targetMap[secId] || secId;
        const targetEl = document.getElementById(domId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleIntroComplete = useCallback(() => {
    try {
      sessionStorage.setItem('westmun_intro_seen', 'true');
    } catch {}
    setIntroFlying(true);
    setIntroFinished(true);
  }, []);

  const handleFlightStart = useCallback(() => {
    setIntroFlying(true);
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    try {
      sessionStorage.removeItem('westmun_intro_seen');
    } catch {}

    setIntroFlying(false);
    setIntroFinished(false);
    setIntroKey((prev) => prev + 1);
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#092229] text-[#EDEAE2]">
      {/* Persistent Scroll-Choreographed 3D Earth Globe */}
      <DiplomaticGlobeStage />

      {/* Opening Intro Animation */}
      {!introFinished && (
        <OpeningIntro
          key={introKey}
          onComplete={handleIntroComplete}
          onFlightStart={handleFlightStart}
        />
      )}

      {/* A. Fixed Navigation Bar */}
      <Navbar
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        logoVisible={introFinished}
        navVisible={introFinished || introFlying}
      />

      {/* 01 / 07 · Africa · Home / Introduction */}
      <Hero />

      {/* Announcements (hidden until the first one is published) */}
      <AnnouncementsSection />

      <ConferenceIntro />

      {/* 02 / 07 · Europe · About WEST MUN */}
      <AboutSection />

      {/* 03 / 07 · Asia · Conference Information (Highlights & Schedule) */}
      <ConferenceHighlights />

      <ScheduleSection />

      {/* 04 / 07 · North America · Committees & Dossiers */}
      <CommitteesSection />

      {/* 05 / 07 · South America · Secretariat & Organizing Team */}
      <SecretariatSection />

      {/* 06 / 07 · Oceania · Delegate Experience */}
      <ExperienceSection />

      {/* Documents (hidden until the first one is added) */}
      <DocumentsSection />

      {/* 07 / 07 · Africa · Registration Portal */}
      <RegistrationSection />

      {/* Sponsors (hidden until the first one is added) */}
      <SponsorsSection />

      {/* User-Defined Custom CMS Sections */}
      <CustomSectionsRenderer sections={customSections} />

      {/* Conference Footer */}
      <Footer onReplayIntro={handleReplayIntro} />

      {/* Geographical Destination Progress Rail & Editorial Scroll Reveals */}
      <PublicMotionLayer />
    </div>
  );
}
