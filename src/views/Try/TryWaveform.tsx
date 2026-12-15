"use client";

// 48-bar DOM waveform used in both live recording (bars grow as the mic
// amplitude stream updates `levels`) and the finalized audio pill (bars
// are a static snapshot of the clip's amplitude samples). Lifted verbatim
// from the authed in-app composer so the visual stays identical between
// the trial and the real app.

const BAR_COUNT = 48;

export default function TryWaveform({
  levels,
  paused = false,
  color,
  maxWidth = 440,
  maxBarHeight = 72,
}: {
  levels: number[];
  paused?: boolean;
  color?: string;
  maxWidth?: number;
  maxBarHeight?: number;
}) {
  // Take the trailing BAR_COUNT samples; pad left with zeros so the bars
  // appear to fill in from the right as recording progresses.
  const tail = levels.slice(-BAR_COUNT);
  const padCount = Math.max(0, BAR_COUNT - tail.length);
  const bars: number[] = new Array(padCount).fill(0).concat(tail);

  const barColor = paused ? "#B9B6AD" : color || "#2B2B2B";

  return (
    <div
      className="try-waveform"
      style={{ maxWidth, height: maxBarHeight }}
      aria-hidden
    >
      {bars.map((level, i) => {
        const h = Math.max(4, Math.min(maxBarHeight, level * maxBarHeight + 4));
        return (
          <div
            key={i}
            className="try-waveform__bar"
            style={{
              height: h,
              background: barColor,
            }}
          />
        );
      })}
    </div>
  );
}
