import React from 'react';

/**
 * LinguisticLimitsSection:
 * Open, architectural editorial spread (NOT A CARD) bridging:
 * 1. The block-highlight typographic manifesto:
 *    "[The] limits of [your] / [detection mean the] / limits [of] [your] [defense.]"
 * 2. The engraved cross-hatched hand artwork.
 */
export default function LinguisticLimitsSection() {
  return (
    <section className="relative w-full py-2 sm:py-14 md:py-16 overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-[#0047FF]/6 dark:bg-[#0047FF]/12 blur-[140px] rounded-full pointer-events-none -z-10" />

      <div className="grid grid-cols-12 gap-3 sm:gap-8 lg:gap-14 items-center">
        {/* =========================================================================
            COLUMN 1 (Cols 1-7): THE MONUMENTAL BLOCK-HIGHLIGHT TYPOGRAPHY
            ========================================================================= */}
        <div className="col-span-7 flex flex-col justify-center space-y-2.5 sm:space-y-7 z-10">
          {/* The Block-Highlighted Typography Headline */}
          <div className="font-['Plus_Jakarta_Sans'] text-[12px] sm:text-3xl md:text-4xl lg:text-[46px] xl:text-[54px] font-extrabold tracking-tight leading-[1.25] sm:leading-[1.2] text-[#0A0D14] dark:text-white">
            {/* Line 1: [The] limits of [your] */}
            <div className="flex flex-wrap items-center gap-1 sm:gap-3 mb-1.5 sm:mb-3.5">
              <span className="inline-block bg-[#0047FF] text-white px-1.5 sm:px-4 py-0.5 sm:py-1 shadow-sm">
                The
              </span>
              <span className="tracking-tight">limits of</span>
              <span className="inline-block bg-[#0047FF] text-white px-1.5 sm:px-4 py-0.5 sm:py-1 shadow-sm">
                your
              </span>
            </div>

            {/* Line 2: [detection mean the] */}
            <div className="flex flex-wrap items-center gap-1 sm:gap-3 mb-1.5 sm:mb-3.5">
              <span className="inline-block bg-[#0A0D14] dark:bg-white text-white dark:text-[#0A0D14] px-2 sm:px-5 py-0.5 sm:py-1 shadow-sm">
                detection mean the
              </span>
            </div>

            {/* Line 3: limits [of] [your] [defense.] */}
            <div className="flex flex-nowrap items-center gap-1 sm:gap-2.5 whitespace-nowrap">
              <span className="tracking-tight">limits</span>
              <span className="inline-block bg-[#0047FF] text-white px-1.5 sm:px-2.5 py-0.5 sm:py-1 shadow-sm">
                of
              </span>
              <span className="inline-block bg-[#CBD5E1] dark:bg-[#334155] text-[#0A0D14] dark:text-white px-1.5 sm:px-3 py-0.5 sm:py-1 shadow-sm">
                your
              </span>
              <span className="inline-block bg-[#0A0D14] dark:bg-white text-white dark:text-[#0A0D14] px-1.5 sm:px-4 py-0.5 sm:py-1 shadow-sm">
                defense.
              </span>
            </div>
          </div>

          {/* Bridging Philosophy to PhishShield's Multi-Modal Defense */}
          <p className="text-[9.5px] sm:text-base text-[#475569] dark:text-[#94A3B8] font-normal leading-[1.45] sm:leading-[1.7] max-w-xl">
            Adversarial exploits thrive in the blind spots of conventional heuristics. When attackers bypass keyword filters with homoglyphic Unicode, cloaked redirect chains, and poisoned QR matrices, they exploit the critical limits of single-vector systems. PhishShield expands resilience beyond lexical boundaries through Evidential Deep Learning and real-time multimodal consensus.
          </p>
        </div>

        {/* =========================================================================
            COLUMN 2 (Cols 8-12): THE AUTHENTIC ENGRAVED ARTWORK IMAGE
            ========================================================================= */}
        <div className="col-span-5 relative flex items-center justify-center py-1 sm:py-4">
          <div className="relative w-full max-w-[150px] sm:max-w-[320px] lg:max-w-[420px] aspect-[4/5] rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl">
            <img
              src="/warning-hand.jpg?v=2"
              alt="Digital Warning Hand Art"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
