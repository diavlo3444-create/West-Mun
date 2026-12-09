import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useCmsContent } from '../lib/cmsContent';

interface NavbarProps {
  scrolled?: boolean;
  menuOpen: boolean;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  logoVisible?: boolean;
  navVisible?: boolean;
}

export const Navbar: React.FC<NavbarProps> = React.memo(({
  scrolled: externalScrolled,
  menuOpen,
  setMenuOpen,
  logoVisible = true,
  navVisible = true,
}) => {
  const { t, navLinks } = useCmsContent();
  const visibleNavLinks = navLinks.filter((link) => !['#faq', '#contact'].includes(link.href.toLowerCase()));
  const regLabel = t('nav_cta_label', 'Registration: TBA');
  const regHref = t('nav_cta_href', '#register');
  const brandTitle = t('nav_brand_title', 'WEST MUN');
  const brandSubtitle = t('nav_brand_subtitle', 'Model United Nations');

  const [internalScrolled, setInternalScrolled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.scrollY > 40;
  });

  const isScrolled = externalScrolled !== undefined ? externalScrolled : internalScrolled;
  const isScrolledRef = useRef(internalScrolled);
  isScrolledRef.current = isScrolled;

  useEffect(() => {
    if (externalScrolled !== undefined) return;

    let rafId: number | null = null;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const isNowScrolled = window.scrollY > 40;
        if (isNowScrolled !== isScrolledRef.current) {
          isScrolledRef.current = isNowScrolled;
          setInternalScrolled(isNowScrolled);
        }
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [externalScrolled]);

  const titleParts = brandTitle.trim().split(/\s+/);
  const firstWord = titleParts[0] || 'WEST';
  const restWords = titleParts.slice(1).join(' ') || 'MUN';

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 w-full py-3.5 sm:py-4 transition-[background-color,border-color,opacity,backdrop-filter] duration-500 ease-out ${
          navVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        } ${
          isScrolled || menuOpen
            ? 'bg-[#123C46]/92 backdrop-blur-md border-b border-[#C6A66B]/25 shadow-[0_12px_36px_rgba(6,24,29,0.42)]'
            : 'bg-gradient-to-b from-[#082027]/88 via-[#082027]/35 to-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          {/* Brand Zone */}
          <a
            href="#hero"
            className="flex items-center gap-3 text-[#EDEAE2] no-underline group shrink-0"
            aria-label="WEST MUN Home"
          >
            <div
              id="navbar-logo-target"
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-[#C6A66B]/60 flex items-center justify-center bg-[#0D2E37] group-hover:scale-105 group-hover:border-[#EDEAE2] transition-transform ${
                logoVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              style={{ transition: logoVisible ? 'transform 200ms ease' : 'opacity 200ms ease-out' }}
            >
              <img
                src="/westmun-logo.jpg"
                alt="WEST MUN Official Logo"
                className="w-full h-full object-contain p-0.5 object-center"
              />
            </div>
            <div className="flex flex-col">
              <span
                className="text-lg sm:text-xl font-bold tracking-wider leading-tight font-serif select-none whitespace-nowrap"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                <span className="wm-glow-ivory">{firstWord}</span>{' '}
                <span className="gold-gradient-text shimmer-gold">{restWords}</span>
              </span>
              <span className="text-[10px] tracking-[0.2em] uppercase wm-glow-teal font-sans hidden sm:block whitespace-nowrap">
                {brandSubtitle}
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-[13px] font-medium tracking-wide text-[#EDEAE2]/85"
            aria-label="Desktop Navigation"
          >
            {visibleNavLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="whitespace-nowrap hover:text-[#C6A66B] transition-colors relative py-1 after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[1px] after:bg-[#C6A66B] hover:after:w-full after:transition-all after:duration-300"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Desktop Primary Action */}
          <div className="hidden lg:flex items-center gap-4 shrink-0">
            <motion.a
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              href={regHref}
              className="inline-flex items-center justify-center px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#EDEAE2] transition-colors whitespace-nowrap"
            >
              {regLabel}
            </motion.a>
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="lg:hidden flex flex-col justify-center items-center gap-[5px] w-10 h-10 z-50 cursor-pointer focus:outline-none p-2 hover:bg-[#EDEAE2]/10 transition-colors"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            <span
              className={`w-6 h-[1.5px] bg-[#C6A66B] transition-[transform,opacity] duration-300 ease-in-out ${
                menuOpen ? 'rotate-45 translate-y-[6.5px]' : ''
              }`}
            />
            <span
              className={`w-6 h-[1.5px] bg-[#C6A66B] transition-[transform,opacity] duration-300 ease-in-out ${
                menuOpen ? 'opacity-0' : 'opacity-100'
              }`}
            />
            <span
              className={`w-6 h-[1.5px] bg-[#C6A66B] transition-[transform,opacity] duration-300 ease-in-out ${
                menuOpen ? '-rotate-45 -translate-y-[6.5px]' : ''
              }`}
            />
          </button>
        </div>
      </header>

      {/* Mobile Navigation Overlay */}
      <div
        className={`fixed inset-0 z-30 bg-[#0A2730]/98 backdrop-blur-md flex flex-col justify-center items-start px-8 sm:px-12 gap-6 lg:hidden transition-opacity duration-300 ease-in-out ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!menuOpen}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-[#C6A66B]/60 flex items-center justify-center bg-[#123C46]">
            <img
              src="/westmun-logo.jpg"
              alt="WEST MUN Logo"
              className="w-full h-full object-contain p-0.5 object-center"
            />
          </div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#C6A66B] font-mono">
            WEST MUN · Riyadh
          </div>
        </div>
        {visibleNavLinks.map((link) => (
          <motion.a
            key={link.label}
            href={link.href}
            whileHover={{ x: 6 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setMenuOpen(false)}
            className="text-2xl sm:text-3xl font-serif text-[#EDEAE2] hover:text-[#C6A66B] transition-colors"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            {link.label}
          </motion.a>
        ))}
        <div className="pt-5 w-full max-w-xs border-t border-[#C6A66B]/25">
          <motion.a
            href={regHref}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setMenuOpen(false)}
            className="w-full inline-flex items-center justify-center py-3.5 text-xs uppercase tracking-[0.2em] font-semibold text-[#082027] bg-[#C6A66B] hover:bg-[#EDEAE2] transition-colors text-center"
          >
            {regLabel}
          </motion.a>
        </div>
      </div>
    </>
  );
});

Navbar.displayName = 'Navbar';
