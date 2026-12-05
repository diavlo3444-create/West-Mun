import { createRoot } from 'react-dom/client';
const Analytics = () => null;
// Fonts are bundled with the site (no requests to Google Fonts or other third parties).
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-800.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import '@fontsource/plus-jakarta-sans/latin-300.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import './index.css';

async function importWithRetry<T>(loader: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await loader();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

// Tiny path router. Each area is its own code chunk, so visitors of the public
// site never download the admin panel.
async function boot() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  let Page: React.ComponentType;
  if (path === '/admin/eb-invites') {
    Page = (await importWithRetry(() => import('./admin/EbInviteAdminPage'))).default;
  } else if (path === '/eb-signup') {
    Page = (await importWithRetry(() => import('./pages/EbSignupPage'))).default;
  } else if (path === '/eb') {
    Page = (await importWithRetry(() => import('./pages/EbPortal'))).default;
  } else if (path === '/admin' || path.startsWith('/admin/')) {
    Page = (await importWithRetry(() => import('./admin/AdminApp'))).default;
  } else if (path === '/head' || path.startsWith('/head/')) {
    Page = (await importWithRetry(() => import('./head/HeadPortal'))).default;
  } else if (path === '/signup') {
    Page = (await importWithRetry(() => import('./pages/SignupPage'))).default;
  } else if (path === '/login') {
    Page = (await importWithRetry(() => import('./pages/LoginPage'))).default;
  } else if (path === '/team-members' || path === '/volunteer' || path === '/media' || path === '/security') {
    Page = (await importWithRetry(() => import('./team/TeamMemberPortal'))).default;
  } else if (path === '/pass') {
    Page = (await importWithRetry(() => import('./pages/PassPage'))).default;
  } else if (path === '/scanner' || path.startsWith('/scanner/')) {
    Page = (await importWithRetry(() => import('./pages/ScannerPage'))).default;
  } else if (path === '/terms') {
    const { LegalPage } = await importWithRetry(() => import('./pages/LegalPage'));
    Page = () => <LegalPage kind="terms" />;
  } else if (path === '/privacy') {
    const { LegalPage } = await importWithRetry(() => import('./pages/LegalPage'));
    Page = () => <LegalPage kind="privacy" />;
  } else if (path === '/copyright') {
    const { LegalPage } = await importWithRetry(() => import('./pages/LegalPage'));
    Page = () => <LegalPage kind="copyright" />;
  } else if (path === '/media-consent') {
    const { LegalPage } = await importWithRetry(() => import('./pages/LegalPage'));
    Page = () => <LegalPage kind="media-consent" />;
  } else if (path === '/code-of-conduct') {
    const { LegalPage } = await importWithRetry(() => import('./pages/LegalPage'));
    Page = () => <LegalPage kind="code-of-conduct" />;
  } else if (path === '/preview' || path.startsWith('/preview/')) {
    Page = (await importWithRetry(() => import('./App'))).default;
  } else {
    Page = (await importWithRetry(() => import('./App'))).default;
  }
  createRoot(document.getElementById('root')!).render(
    <>
      <Page />
      <Analytics />
    </>,
  );
}

boot();
