import { useEffect, useRef } from 'react';

/**
 * Optional Web Audio API siren synthesizer (no audio files required).
 * Plays a subtle two-tone European/city siren when unmuted and an emergency is active.
 */
export function useSirenAudio(hasActiveEmergency, muted) {
  const ctxRef = useRef(null);
  const oscRef = useRef(null);
  const gainRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const stopAudio = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (gainRef.current && ctxRef.current) {
        gainRef.current.gain.setTargetAtTime(0, ctxRef.current.currentTime, 0.05);
      }
    };

    if (muted || !hasActiveEmergency) {
      stopAudio();
      return;
    }

    try {
      if (!ctxRef.current) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctxRef.current = new AudioCtx();
        const osc = ctxRef.current.createOscillator();
        const gain = ctxRef.current.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 660;
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(ctxRef.current.destination);
        osc.start();
        oscRef.current = osc;
        gainRef.current = gain;
      }

      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume();
      }

      gainRef.current.gain.setTargetAtTime(0.035, ctxRef.current.currentTime, 0.08);
      let high = true;
      timerRef.current = setInterval(() => {
        if (oscRef.current && ctxRef.current) {
          oscRef.current.frequency.setTargetAtTime(high ? 820 : 620, ctxRef.current.currentTime, 0.06);
          high = !high;
        }
      }, 420);
    } catch {
      // Ignore autoplay restrictions until user clicks
    }

    return stopAudio;
  }, [hasActiveEmergency, muted]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (oscRef.current) {
        try { oscRef.current.stop(); } catch {}
      }
      if (ctxRef.current) {
        try { ctxRef.current.close(); } catch {}
      }
    };
  }, []);
}

