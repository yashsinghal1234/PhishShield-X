import React from 'react';
import { useNavigate } from 'react-router-dom';
import HeroDiagonalArtwork from '../components/HeroDiagonalArtwork';
import PipelineRing from '../components/PipelineRing';
import LinguisticLimitsSection from '../components/LinguisticLimitsSection';
import UniqodeBentoCollage from '../components/UniqodeBentoCollage';
import KeyValuesAndPerformanceSection from '../components/KeyValuesAndPerformanceSection';

export default function HomePage() {
  const navigate = useNavigate();

  const handleLaunchScan = () => {
    navigate('/url');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="pb-0 font-['Plus_Jakarta_Sans']">

      {/* =========================================================================
          HERO SECTION: SPLIT DIAGONAL EDITORIAL HERO
          ========================================================================= */}
      <section className="relative w-screen left-1/2 -translate-x-1/2 -mt-6 bg-[#0D0D0D] text-white overflow-hidden lg:min-h-[calc(100vh-5rem)] flex flex-col justify-center">
        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-28 z-10">
          <div className="max-w-lg lg:max-w-[46%]">
            {/* Top blue accent dash */}
            <div className="w-7 h-[2px] bg-[#3B82F6] mb-5" />

            {/* 3-line stacked editorial headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[62px] font-bold tracking-[-0.03em] leading-[1.03] mb-5">
              <span className="block text-white">Multi-Modal</span>
              <span className="block text-white">Threat</span>
              <span className="block text-[#A4BFFF]">Intelligence</span>
            </h1>

            {/* Subtitle */}
            <p className="text-sm sm:text-base md:text-[17px] font-normal text-[#94A3B8] leading-relaxed max-w-md">
              Evidential neural detection for URLs, physical QR codes, and email spoofing
            </p>
          </div>
        </div>

        {/* Right-side diagonal geometric artwork */}
        <div className="relative h-[260px] sm:h-[340px] lg:h-auto lg:absolute lg:inset-y-0 lg:right-0 lg:w-[62%]">
          <HeroDiagonalArtwork className="h-full" style={{ aspectRatio: 'auto', height: '100%' }} />
        </div>
      </section>

      <div className="mt-14 sm:mt-20 mb-24 sm:mb-32 space-y-32 sm:space-y-40">
      {/* =========================================================================
          SECTION 2: INTERACTIVE DETECTION PIPELINE RING
          ========================================================================= */}
      <section id="pipeline" className="py-6 sm:py-10 scroll-mt-24">
        <PipelineRing />
      </section>

      {/* =========================================================================
          SECTION 3: LINGUISTIC LIMITS EDITORIAL ARTWORK SECTION (NOT A CARD)
          ========================================================================= */}
      <LinguisticLimitsSection />

      {/* =========================================================================
          SECTION 4: THE SIGNATURE 7-CARD UNIQODE BENTO COLLAGE
          ========================================================================= */}
      <section className="relative mx-0 sm:-mx-4 md:-mx-6 lg:-mx-8 xl:-mx-10 px-0 sm:px-4">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-[#0047FF]/10 dark:bg-[#0047FF]/15 blur-[120px] rounded-full pointer-events-none -z-10" />
        <UniqodeBentoCollage onLaunchScan={handleLaunchScan} />
      </section>

      {/* =========================================================================
          SECTION 5: ARCHITECTURAL KEY VALUES & EVIDENTIAL PERFORMANCE HISTOGRAM
          (Positioned directly in between the cards and the footer)
          ========================================================================= */}
      <div id="benchmarks" className="scroll-mt-24">
        <KeyValuesAndPerformanceSection />
      </div>
      </div>

    </div>
  );
}
