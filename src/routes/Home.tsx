import { sections } from '../content/site';
import { ScrollTrigger } from '../motion/gsap';
import { useIsoLayoutEffect } from '../motion/reveal';
import { sectionStore } from '../motion/store';
import { Hero } from '../sections/Hero';
import { Work } from '../sections/Work';
import { Capabilities } from '../sections/Capabilities';
import { Why } from '../sections/Why';
import { Process } from '../sections/Process';
import { Technology } from '../sections/Technology';
import { Contact } from '../sections/Contact';

/**
 * Keeps the navigation's live index in step with the section under the
 * reading line. Created after the sections' own triggers (parent effects run
 * last), so pinned spacing above is already accounted for.
 */
function useSectionTracking() {
  useIsoLayoutEffect(() => {
    const triggers = sections.map((s) => {
      const el = document.getElementById(s.id);
      if (!el) return null;
      return ScrollTrigger.create({
        trigger: el,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => self.isActive && sectionStore.set({ index: s.index, label: s.label }),
      });
    });
    sectionStore.set({ index: sections[0].index, label: sections[0].label });
    return () => triggers.forEach((t) => t?.kill());
  }, []);
}

export function Home() {
  useSectionTracking();
  return (
    <>
      <Hero />
      <Work />
      <Capabilities />
      <Why />
      <Process />
      <Technology />
      <Contact />
    </>
  );
}
