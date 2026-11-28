import React, { useState, useEffect } from 'react';
import { usePR } from '../../context/PRContext';

export const ReadingProgressBar: React.FC = () => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const { theme } = usePR();
  const isDark = theme === 'midnight';

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
          const currentProgress = totalHeight > 0 ? (window.scrollY / totalHeight) * 100 : 0;
          setScrollProgress(Math.min(100, Math.max(0, currentProgress)));
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 h-[2.5px] z-50 pointer-events-none bg-transparent">
      <div
        className={`h-full transition-all duration-75 ease-out ${
          isDark
            ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-[#E0C078]'
            : 'bg-gradient-to-r from-[#1C473A] via-[#9B783E] to-[#D4AF37]'
        }`}
        style={{ width: `${scrollProgress}%` }}
      />
    </div>
  );
};
