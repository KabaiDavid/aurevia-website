import { useEffect, type ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { Cursor } from './components/Cursor';
import { Menu } from './components/Menu';
import { Nav } from './components/Nav';
import { Footer } from './sections/Footer';
import { startSmoothScroll, stopSmoothScroll } from './motion/scroll';
import { ScrollTrigger } from './motion/gsap';
import { TransitionProvider, TransitionRoutes, useInitialEnter } from './transition/Transition';
import { useDocumentHead } from './seo/head';
import { Home } from './routes/Home';
import { CaseStudy } from './routes/CaseStudy';
import { Privacy } from './routes/Privacy';
import { NotFound } from './routes/NotFound';

function Shell() {
  useEffect(() => {
    startSmoothScroll();
    // Web fonts change line lengths: measure every trigger again once they are in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => stopSmoothScroll();
  }, []);
  useInitialEnter();

  return (
    <>
      <Nav />
      <Menu />
      <TransitionRoutes>
        {(location) => (
          <Page key={location.pathname} pathname={location.pathname}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/work/:slug" element={<CaseStudy />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Page>
        )}
      </TransitionRoutes>
      <Cursor />
      <div className="grain" aria-hidden="true" />
    </>
  );
}

function Page({ pathname, children }: { pathname: string; children: ReactNode }) {
  useDocumentHead(pathname);
  return (
    <>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </>
  );
}

export function App() {
  return (
    <TransitionProvider>
      <Shell />
    </TransitionProvider>
  );
}
