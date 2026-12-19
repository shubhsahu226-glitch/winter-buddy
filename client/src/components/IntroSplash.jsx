import { useEffect, useState } from 'react';
import { Snowflake } from 'lucide-react';

export default function IntroSplash({ forceShow = false, onDone }) {
  const [phase, setPhase] = useState(() => {
    if (forceShow) return 'enter';
    try {
      return sessionStorage.getItem('wb_intro_seen') ? 'gone' : 'enter';
    } catch {
      return 'enter';
    }
  });

  useEffect(() => {
    if (phase === 'gone') return;
    try {
      sessionStorage.setItem('wb_intro_seen', '1');
    } catch {
      // Ignore storage errors
    }

    const fadeTimer = setTimeout(() => setPhase('exit'), 1650);
    const doneTimer = setTimeout(() => {
      setPhase('gone');
      onDone?.();
    }, 2250);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [phase === 'gone', onDone]);

  if (phase === 'gone') return null;

  const dismiss = () => {
    setPhase('exit');
    setTimeout(() => {
      setPhase('gone');
      onDone?.();
    }, 350);
  };

  return (
    <div className={`wb-splash ${phase === 'exit' ? 'wb-splash-exit' : ''}`} role="dialog" aria-label="Winter Buddy intro">
      <div className="wb-splash-mist" />
      <div className="wb-splash-ring" />
      <div className="wb-splash-content">
        <div className="wb-splash-logo">
          <Snowflake size={38} strokeWidth={1.8} />
        </div>
        <h1 className="wb-splash-title">Winter Buddy</h1>
        <p className="wb-splash-sub">Walk home warmer. Never alone in the fog.</p>
        <div className="wb-splash-bar">
          <div className="wb-splash-bar-fill" />
        </div>
      </div>
      <button type="button" className="wb-splash-skip" onClick={dismiss}>
        Skip
      </button>
    </div>
  );
}

