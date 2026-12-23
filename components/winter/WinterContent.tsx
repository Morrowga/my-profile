'use client';
import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setActiveSection, type SectionId } from '@/store/slices/navigationSlice';
import { MENU } from '@/lib/planets';
import { useSectionHash } from '@/lib/useSectionHash';
import BackButton from '@/components/ui/BackButton';
import Cursor from '@/components/ui/Cursor';
import AboutViewToggle from '@/components/sections/about/AboutViewToggle';
import About from '@/components/sections/About';
import Work from '@/components/sections/Work';
import Apps from '@/components/sections/Apps';
import Certificates from '@/components/sections/Certificates';
import Contact from '@/components/sections/Contact';
import Life from '@/components/sections/Life';
import { LabListSkeleton } from '@/components/sections/lab/LabSkeleton';
import SnowTouch from './SnowTouch';
import styles from './WinterContent.module.css';

const Lab = dynamic(() => import('@/components/sections/Lab'), { loading: () => <LabListSkeleton /> });

const PAGES: Record<Exclude<SectionId, 'hero'>, React.ComponentType> = {
  about: About, work: Work, lab: Lab, apps: Apps, certs: Certificates, contact: Contact, life: Life,
};

const EASE = { duration: 0.25, ease: 'easeOut' } as const;

/** What sits on top of the blurred road: the home menu, or the page that was chosen from it. */
export default function WinterContent() {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(s => s.navigation.activeSection);
  const scrollRef = useRef<HTMLDivElement>(null);
  useSectionHash();

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' }); }, [activeSection]);

  const Page = activeSection === 'hero' ? null : PAGES[activeSection];

  return (
    <>
      <Cursor />
      <SnowTouch />
      <motion.div
        ref={scrollRef}
        key={activeSection}
        className={styles.scroll}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 1.4 } }}
      >
        {Page ? (
          <div className="section-wrapper" style={{ minHeight: '100%', padding: '5rem 4rem', color: '#fff' }}>
            <Page />
          </div>
        ) : (
          <div className={styles.home}>
            <h1>THIHA AUNG</h1>
            <p className="mono">Software Engineer</p>
            <nav>
              {MENU.filter(m => m.id !== 'hero').map((m, i) => (
                // each block fades up one after another; no bounce
                <motion.button
                  key={m.id}
                  type="button"
                  onClick={() => dispatch(setActiveSection(m.id))}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { ...EASE, delay: 0.15 + i * 0.07 } }}
                  whileHover={{ y: -3, transition: EASE }}
                  whileTap={{ scale: 0.97, transition: EASE }}
                >
                  <span>{m.label}</span>
                </motion.button>
              ))}
            </nav>
          </div>
        )}
      </motion.div>
      {Page && <BackButton>{activeSection === 'about' && <AboutViewToggle />}</BackButton>}
    </>
  );
}
