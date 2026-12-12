import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

let registered = false;

/** Registers plugins once, on the client only. */
export function registerGsap() {
  if (registered || typeof window === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, ScrambleTextPlugin);
  // The house curves: a long, decisive deceleration, and a symmetric cinematic in-out.
  CustomEase.create('aurevia.out', 'M0,0 C0.16,1 0.3,1 1,1');
  CustomEase.create('aurevia.inOut', 'M0,0 C0.76,0 0.24,1 1,1');
  gsap.defaults({ ease: 'aurevia.out', duration: 1.2 });
  ScrollTrigger.config({ ignoreMobileResize: true });
  registered = true;
}

export { gsap, ScrollTrigger, SplitText };
