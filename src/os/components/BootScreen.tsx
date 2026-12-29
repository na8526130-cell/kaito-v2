import { useEffect } from 'react';
import { KaitoOsCrest } from '../AppIcons';

interface BootScreenProps {
  onComplete: () => void;
}

export default function BootScreen({ onComplete }: BootScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1850);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060608] text-white select-none"
      onClick={onComplete}
    >
      <div className="kaito-os-boot-logo flex flex-col items-center gap-5">
        <KaitoOsCrest size={72} />
        <div className="text-[28px] font-bold tracking-[0.06em] text-white font-display">
          kaito-os
        </div>
      </div>

      <div className="mt-10 h-[2px] w-48 overflow-hidden rounded-full bg-white/10">
        <div className="kaito-os-boot-bar h-full w-full bg-[#DC2626]" />
      </div>
    </div>
  );
}
