'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  isRecording: boolean;
  onToggle: () => void;
  className?: string;
  /** Optional live amplitude source (0-1). When provided — and `isRecording`
   *  is true — the ring tracks the real voice level instead of the random
   *  simulated walk. Pass the `getLevel` callback from `useAmplitude`. */
  amplitudeSource?: () => number;
  /** Overall ring scale. Defaults to 1 so existing callers (InlineRecorder)
   *  render unchanged. The composer passes 0.8 at idle and 0.46 during
   *  recording / compose to match the mobile morph geometry. Transitions
   *  over 640ms with cubic-bezier(0.22, 1, 0.36, 1). */
  scale?: number;
};

// Colors from Epoch Lag design system
const PEACH = '#FCD6A5';
const ORANGE = '#EF9849';
const TERRACOTTA = '#D95F3B';

export function RecordingCircles({ isRecording, onToggle, className, amplitudeSource, scale = 1 }: Props) {
  const [scales, setScales] = useState({ s1: 1, s2: 1, s3: 1 });

  // Animation state kept in a ref — no re-renders from the rAF loop itself,
  // only from the setScales call which drives the visual output.
  const anim = useRef({
    level: 0,
    ring2Lag: 0,
    ring3Lag: 0,
    idlePhase: 0,
    target: 0,
    lastTargetChange: 0,
    lastFrame: 0,
    raf: 0,
  });
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;
  const amplitudeSourceRef = useRef<Props['amplitudeSource']>(amplitudeSource);
  amplitudeSourceRef.current = amplitudeSource;

  useEffect(() => {
    const a = anim.current;
    a.lastFrame = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - a.lastFrame, 50);
      a.lastFrame = now;

      if (isRecordingRef.current) {
        const liveSrc = amplitudeSourceRef.current;
        if (liveSrc) {
          // Real mic level — read each frame; the source already smooths
          // internally so no additional filtering needed here.
          a.target = liveSrc();
        } else if (now - a.lastTargetChange > 120 + Math.random() * 260) {
          // Fallback: simulate speech with a random walk — same values the
          // reply flow has used since launch.
          a.lastTargetChange = now;
          a.target =
            Math.random() < 0.18
              ? Math.random() * 0.12
              : 0.35 + Math.random() * 0.65;
        }
      } else {
        a.target = 0;
      }

      // Exponential smoothing — each ring tracks at a different speed for
      // the staggered organic feel from the design prototype.
      const k1 = 1 - Math.exp(-dt / 90);   // inner: fast
      const k2 = 1 - Math.exp(-dt / 170);  // mid
      const k3 = 1 - Math.exp(-dt / 260);  // outer: slow

      a.level    += (a.target - a.level)    * k1;
      a.ring2Lag += (a.target - a.ring2Lag) * k2;
      a.ring3Lag += (a.target - a.ring3Lag) * k3;
      a.idlePhase += dt * 0.0016;

      const recording = isRecordingRef.current;
      const idle = recording ? 0 : Math.sin(a.idlePhase) * 0.5 + 0.5;

      const l1 = recording ? a.level    : idle * 0.10;
      const l2 = recording ? a.ring2Lag : idle * 0.08;
      const l3 = recording ? a.ring3Lag : idle * 0.06;

      setScales({
        s1: 1 + l1 * 0.22,
        s2: 1 + l2 * 0.20,
        s3: 1 + l3 * 0.16,
      });

      a.raf = requestAnimationFrame(tick);
    };

    a.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(a.raf);
  }, []);

  const transition = 'transform 60ms linear';

  return (
    <div
      className={className}
      style={{
        // Container holds the morph scale (idle 0.8 → active 0.46 in the
        // composer; defaults to 1 so existing callers render unchanged).
        position: 'relative',
        width: 200,
        height: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${scale})`,
        transition: 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }}
    >
      {/* Outer ring — peach */}
      <div
        style={{
          position: 'absolute',
          width: 180,
          height: 180,
          borderRadius: '50%',
          background: PEACH,
          transform: `scale(${scales.s3})`,
          transition,
          willChange: 'transform',
        }}
      />

      {/* Mid ring — orange */}
      <div
        style={{
          position: 'absolute',
          width: 140,
          height: 140,
          borderRadius: '50%',
          background: ORANGE,
          transform: `scale(${scales.s2})`,
          transition,
          willChange: 'transform',
        }}
      />

      {/* Inner ring — terracotta */}
      <div
        style={{
          position: 'absolute',
          width: 92,
          height: 92,
          borderRadius: '50%',
          background: TERRACOTTA,
          transform: `scale(${scales.s1})`,
          transition,
          willChange: 'transform',
        }}
      />

      {/* Tap target — transparent overlay so the icon stays at fixed size
          while the terracotta ring behind it animates independently */}
      <button
        onClick={onToggle}
        aria-label={isRecording ? 'Stop recording' : 'Start recording'}
        style={{
          position: 'relative',
          zIndex: 1,
          width: 92,
          height: 92,
          borderRadius: '50%',
          background: 'transparent',
          border: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        {!isRecording && <MicIcon />}
      </button>
    </div>
  );
}

// Matches the shared MicIcon in app/(dashboard)/icons.tsx but hard-codes
// white fill/stroke since it sits inside a solid orange ring where the
// icon is always white regardless of theme.
function MicIcon() {
  return (
    <svg
      width={54}
      height={54}
      viewBox="0 0 39 39"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M19.5 1.62695C18.2071 1.62695 16.9671 2.14057 16.0529 3.05481C15.1386 3.96905 14.625 5.20902 14.625 6.50195V19.502C14.625 20.7949 15.1386 22.0349 16.0529 22.9491C16.9671 23.8633 18.2071 24.377 19.5 24.377C20.7929 24.377 22.0329 23.8633 22.9471 22.9491C23.8614 22.0349 24.375 20.7949 24.375 19.502V6.50195C24.375 5.20902 23.8614 3.96905 22.9471 3.05481C22.0329 2.14057 20.7929 1.62695 19.5 1.62695Z"
        fill="white"
        stroke="white"
        strokeWidth={2.29412}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M30.873 16.252V19.502C30.873 22.5188 29.6746 25.4121 27.5414 27.5453C25.4082 29.6785 22.5149 30.877 19.498 30.877C16.4812 30.877 13.5879 29.6785 11.4547 27.5453C9.32148 25.4121 8.12305 22.5188 8.12305 19.502V16.252"
        stroke="white"
        strokeWidth={2.29412}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 30.877V37.377"
        stroke="white"
        strokeWidth={2.29412}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.998 37.373H25.998"
        stroke="white"
        strokeWidth={2.29412}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg
      width={44}
      height={44}
      viewBox="0 0 40 40"
      fill="white"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="10" y="10" width="20" height="20" rx="3" />
    </svg>
  );
}
