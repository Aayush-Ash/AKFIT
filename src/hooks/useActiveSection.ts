import { useEffect, useState } from 'react';
import type { LabSectionId } from '../components/MobileBottomBar';

const SECTION_IDS: LabSectionId[] = [
  'muscle-lab',
  'recovery',
  'macro-engine',
  'splits',
];

export function useActiveSection(disabled: boolean): LabSectionId | null {
  const [activeSection, setActiveSection] = useState<LabSectionId | null>(null);

  useEffect(() => {
    if (disabled) return;

    const visibility = new Map<LabSectionId, number>();
    const observed = new Set<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as LabSectionId;
          visibility.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        let topId: LabSectionId | null = null;
        let maxRatio = 0;
        for (const id of SECTION_IDS) {
          const ratio = visibility.get(id) ?? 0;
          if (ratio > maxRatio) {
            maxRatio = ratio;
            topId = id;
          }
        }
        setActiveSection(maxRatio > 0 ? topId : null);
      },
      {
        rootMargin: '-20% 0px -45% 0px',
        threshold: [0, 0.1, 0.25, 0.5, 0.75],
      }
    );

    const attachSections = () => {
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && !observed.has(el)) {
          observed.add(el);
          io.observe(el);
        }
      }
    };

    attachSections();

    // Re-attach when React.lazy swaps a section skeleton for the real section
    const mainEl = document.getElementById('top');
    const mo = mainEl
      ? new MutationObserver(() => {
          attachSections();
        })
      : null;

    if (mo && mainEl) {
      mo.observe(mainEl, { childList: true, subtree: true });
    }

    return () => {
      mo?.disconnect();
      io.disconnect();
    };
  }, [disabled]);

  return activeSection;
}
