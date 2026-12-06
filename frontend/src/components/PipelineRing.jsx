import { useState } from "react";

const BG = "#0D0D0D";
const CX = 414.5, CY = 227, R = 170;

const ICONS = {
  shield: "M0-7L6-4.5V0C6 3.5 3.5 6 0 7C-3.5 6-6 3.5-6 0V-4.5ZM0-3V1M0 3.5V3.6",
  scan: "M-6-3V-6H-3M3-6H6V-3M6 3V6H3M-3 6H-6V3M-3.5 0H3.5",
  layers: "M0-6.5L7-3L0 .5L-7-3ZM-7 .5L0 4L7 .5M-7 3.8L0 7.3L7 3.8",
  merge: "M-5-5a2 2 0 1 0 .1 0M-5 3a2 2 0 1 0 .1 0M5-1a2 2 0 1 0 .1 0M-3-3C0-3 0 1 3 1M-3 5C0 5 0 1 3 1",
  check: "M0-7a7 7 0 1 0 .1 0M-3 0L-.8 2.3L3.5-2.3",
};

// angle: degrees clockwise from 12 o'clock. Chips are [label, x, y, width].
const STAGES = [
  { id: "threat", num: "01", title: "Ingestion", sub: "INPUT", color: "#9bb9ff", angle: 0, icon: "shield",
    at: [386, 22], num_at: [375, 4], title_at: [406, 28], sub_at: [406, 42], box: [366, -9, 294, 56],
    chips: [["URL", 498, 14, 30], ["QR Code", 532, 14, 46], ["Email", 582, 14, 36], ["PDF", 622, 14, 30]] },
  { id: "signals", num: "02", title: "Signal Extraction", color: "#4f83f0", angle: 300, icon: "scan",
    at: [45, 117], num_at: [34, 99], title_at: [65, 123], box: [25, 86, 224, 111], lead: "M202 117H258L268 141",
    chips: [["34 URL Features", 65, 133, 72], ["Live OSINT", 141, 133, 54], ["Embedded Links", 65, 154, 72],
            ["QR Matrix", 141, 154, 49], ["Obfuscation", 65, 175, 56], ["Urgency Cues", 125, 175, 63]] },
  { id: "evidence", num: "03", title: "Detection Models", color: "#6f98ff", angle: 241.5, icon: "layers",
    at: [50, 296], num_at: [39, 278], title_at: [81, 309], box: [70, 284, 166, 100], lead: "M212 303.5H258L266 308",
    chips: [["M3 Fusion · QR", 81, 319, 70], ["Random Forest · URL", 81, 340, 90],
            ["Quish-EDL · research", 81, 361, 90]] },
  { id: "consensus", num: "04", title: "Calibration", sub: "CONFIDENCE", color: "#62c4e8", angle: 115.5, icon: "merge",
    at: [638, 296], num_at: [626, 278], title_at: [658, 302], sub_at: [658, 316], box: [618, 266, 168, 80], lead: "M567 300H650",
    chips: [["M3 Softmax", 658, 324, 58], ["ECE 0.0236", 720, 324, 58]] },
  { id: "verdict", num: "05", title: "Threat Verdict", sub: "OUTPUT", color: "#c2d3f2", angle: 55.5, icon: "check",
    at: [638, 130], num_at: [626, 112], title_at: [658, 136], sub_at: [658, 150], box: [618, 100, 192, 100], lead: "M555 131.5H650",
    chips: [["Phishing URL", 658, 158, 64], ["Quishing", 726, 158, 48],
            ["Spoofed Email", 658, 179, 68], ["Malicious Doc", 730, 179, 68]] },
];

const DETAILS = {
  threat: "Accepts URLs, QR images, emails (.eml, .msg, .mbox), .pdf and .txt files",
  signals: "pypdf link extraction, hidden QR discovery, obfuscation and coercion checks",
  evidence: "Live: M3 early fusion for QR, Random Forest + OSINT for URLs. Research: Quish-EDL",
  consensus: "M3 QR model: expected calibration error (ECE) of 0.0236",
  verdict: "Flags threats across URLs, QR codes, spoofed emails and malicious documents",
};

const STATS = [
  ["94.30%", "M3 accuracy, 5-fold CV"],
  ["94.11%", "M3 F1-score"],
  ["0.9903", "M3 ROC-AUC"],
  ["In-memory", "Stateless backend"],
];

const point = (deg, r = R) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [+(CX + r * Math.cos(a)).toFixed(1), +(CY + r * Math.sin(a)).toFixed(1)];
};

const arc = (from, to, r) => `M${point(from, r)}A${r} ${r} 0 0 1 ${point(to, r)}`;

// Seeded random, so server and client render the same lines
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Faint chord bundles: [stage, colour, from angles, to angles, line count]
const BUNDLES = [
  ["threat", "#9bb9ff", [285, 25], [215, 330], 60],
  ["signals", "#4f83f0", [325, 45], [250, 310], 40],
  ["evidence", "#6f98ff", [265, 345], [195, 285], 65],
  ["consensus", "#62c4e8", [215, 285], [95, 185], 75],
  ["verdict", "#c2d3f2", [40, 100], [140, 215], 75],
];

const CHORDS = (() => {
  const rand = seeded(42);
  const pick = ([from, to]) => from + rand() * ((to - from + 360) % 360);
  return BUNDLES.flatMap(([id, color, from, to, count]) =>
    Array.from({ length: count }, () => {
      const a = pick(from);
      const b = pick(to);
      const pull = 0.15 + rand() * 0.65;
      return { id, color, d: `M${point(a)}C${point(a, R * pull)} ${point(b, R * pull)} ${point(b)}` };
    })
  );
})();

// Bright path that joins the stages
const FLOW = [
  ["signals", "M414.5 56.5C400 110 380 165 335 171C310 174 285 155 268 141.5"],
  ["evidence", "M268 141.5C300 170 332 195 332 227C332 265 295 295 266.5 308.5"],
  ["consensus", "M266.5 308.5C360 270 470 270 567.5 300"],
  ["verdict", "M567.5 300C530 270 494 245 495 215C497 180 525 160 555 131.5"],
];

export default function PipelineRing({ defaultActive = "evidence", onSelect, className, style }) {
  const [active, setActive] = useState(defaultActive);
  const select = (id) => {
    setActive(id);
    onSelect?.(id);
  };

  return (
    <svg
      viewBox="0 -30 819 532"
      className={className}
      style={{ display: "block", width: "100%", height: "auto", background: BG, fontFamily: "Inter, system-ui, sans-serif", ...style }}
      role="group"
      aria-label="PhishShield-X detection pipeline"
    >
      <style>{`
        .pr-stage { cursor: pointer; outline: none; }
        .pr-stage:focus-visible .pr-box { stroke: #fff; stroke-opacity: .7; }
        @media (max-width: 639px) {
          .pr-title { font-size: 19.5px; }
          .pr-sub { font-size: 8.5px; }
          .pr-chip-text { font-size: 9.5px; }
          .pr-detail { font-size: 12.5px; }
          .pr-stat-val { font-size: 20.5px; }
          .pr-stat-lbl { font-size: 10.5px; }
        }
      `}</style>

      {/* Ring and tick marks */}
      <g fill="none" stroke="#6f8fc4">
        <circle cx={CX} cy={CY} r={R} strokeOpacity=".45" />
        <circle cx={CX} cy={CY} r={R + 4} strokeOpacity=".2" />
        {Array.from({ length: 180 }, (_, i) => (
          <path
            key={i}
            d={`M${point(i * 2, R + 5)}L${point(i * 2, R + (i % 15 === 0 ? 16 : 9))}`}
            strokeOpacity={i % 15 === 0 ? 0.7 : 0.25}
            strokeWidth=".8"
          />
        ))}
      </g>

      {/* Faint chords */}
      <g fill="none" strokeWidth=".6">
        {CHORDS.map((c, i) => (
          <path key={i} className="pr-chord" d={c.d} stroke={c.color} strokeOpacity={c.id === active ? 0.55 : 0.24} />
        ))}
      </g>

      {/* Main flow */}
      <g fill="none" strokeWidth="1.3" strokeLinecap="round">
        {FLOW.map(([id, d]) => (
          <path key={id} d={d} stroke={STAGES.find((s) => s.id === id).color} />
        ))}
      </g>

      {STAGES.map((s) => {
        const on = s.id === active;
        const [px, py] = point(s.angle);
        const [bx, by, bw, bh] = s.box;
        return (
          <g
            key={s.id}
            className="pr-stage"
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={s.title}
            onClick={() => select(s.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                select(s.id);
              }
            }}
          >
            {s.lead && <path d={s.lead} fill="none" stroke={s.color} strokeOpacity=".75" strokeWidth="1.3" />}
            <path d={arc(s.angle - 9, s.angle + 9, R + 1)} fill="none" stroke={s.color} strokeWidth="2" />
            <circle cx={px} cy={py} r="4" fill={BG} stroke={s.color} strokeWidth="1.4" />
            <circle cx={px} cy={py} r="1.4" fill={s.color} />

            <rect className="pr-box" x={bx} y={by} width={bw} height={bh} rx="6"
              fill="transparent" stroke="none" />

            <text className="pr-title" x={s.title_at[0]} y={s.title_at[1]} fill="#f4f5fa" fontSize="17.5" fontWeight="700" letterSpacing="-.3">{s.title}</text>
            {s.sub && (
              <text className="pr-sub" x={s.sub_at[0]} y={s.sub_at[1]} fill={s.color} fontSize="6.5" letterSpacing=".6" fontFamily="ui-monospace, monospace">{s.sub}</text>
            )}
            {s.chips?.map(([label, x, y, w]) => (
              <g key={label}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height="16"
                  rx="2.5"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity={on ? 0.85 : 0.45}
                  strokeWidth="0.75"
                />
                <text
                  className="pr-chip-text"
                  x={x + w / 2}
                  y={y + 11}
                  textAnchor="middle"
                  fill="#dde3f0"
                  fontSize="7.8"
                  textLength={w - 10}
                  lengthAdjust="spacingAndGlyphs"
                  opacity={on ? 1 : 0.82}
                >
                  {label}
                </text>
              </g>
            ))}
          </g>
        );
      })}

      {/* Description of the selected stage */}
      <text className="pr-detail" x={CX} y="438" textAnchor="middle" fill="#9fb0d0" fontSize="10" aria-live="polite">{DETAILS[active]}</text>

      {STATS.map(([value, label], i) => (
        <g key={label} transform={`translate(${144 + i * 180} 474)`} textAnchor="middle">
          <text className="pr-stat-val" fill="#f4f5fa" fontSize="17" fontWeight="700">{value}</text>
          <text className="pr-stat-lbl" y="15" fill="#6f8fc4" fontSize="8">{label}</text>
        </g>
      ))}
    </svg>
  );
}
