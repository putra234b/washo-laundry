import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { WashoLogo } from './WashoLogo';

interface BrandPreloaderProps {
  onComplete: () => void;
}

export function BrandPreloader({ onComplete }: BrandPreloaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(!shouldReduceMotion);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (shouldReduceMotion) {
      setVisible(false);
      onCompleteRef.current();
      return;
    }

    const timer = setTimeout(() => {
      setVisible(false);
    }, 850);

    const safetyTimer = setTimeout(() => {
      onCompleteRef.current();
    }, 1800);

    return () => {
      clearTimeout(timer);
      clearTimeout(safetyTimer);
    };
  }, [shouldReduceMotion]);

  return (
    <AnimatePresence onExitComplete={() => onCompleteRef.current()}>
      {visible && (
        <motion.div
          key="washo-preloader"
          initial={{ y: 0 }}
          exit={{
            y: '-100%',
            transition: { duration: 0.6, ease: [0.76, 0, 0.24, 1] },
          }}
          className="fixed inset-0 z-50 pointer-events-none bg-white flex flex-col items-center justify-center px-6"
          aria-label="Memuat WASHŌ LAUNDRY"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center gap-6"
          >
            <WashoLogo size="xl" variant="clean" />

            <div className="w-44 h-[2px] bg-[#E4E8EE] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'left center' }}
                className="w-full h-full bg-[#082452]"
              />
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.4 }}
              className="text-[11px] font-mono-nums tracking-[0.2em] uppercase text-[#42526E]"
            >
              Kesegaran, Didefinisikan Ulang
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
