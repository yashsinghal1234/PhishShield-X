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
      <section className="relative w-screen left-1/2 -translate-x-1/2 -mt-6 bg-[#0D0D0D] text-white overflow-hidden min-h-[260px] sm:min-h-[380px] lg:min-h-[calc(100vh-5rem)] flex flex-col justify-center">
        {/* Right-side diagonal geometric artwork: full-bleed on mobile with smooth fade behind text */}
        <div className="absolute inset-y-0 right-0 left-0 lg:left-auto lg:w-[62%]">
          <HeroDiagonalArtwork className="h-full" style={{ aspectRatio: 'auto', height: '100%' }} />
        </div>

        {/* Smooth horizontal fade behind text on mobile/tablet so there is zero hard vertical cut */}
        <div
          className="pointer-events-none absolute inset-0 z-[5] lg:hidden"
          style={{
            background:
              'linear-gradient(to right, #0D0D0D 0%, #0D0D0D 28%, rgba(13, 13, 13, 0.82) 52%, rgba(13, 13, 13, 0.25) 78%, rgba(13, 13, 13, 0) 100%)',
          }}
        />

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-18 lg:py-28 z-10">
          <div className="max-w-[52%] sm:max-w-[48%] lg:max-w-[46%]">
            {/* Top blue accent dash */}
            <div className="w-5 sm:w-7 h-[2px] bg-[#3B82F6] mb-2.5 sm:mb-5" />

            {/* 3-line stacked editorial headline */}
            <h1 className="text-[22px] sm:text-5xl md:text-6xl lg:text-[62px] font-bold tracking-[-0.03em] leading-[1.05] mb-2.5 sm:mb-5">
              <span className="block text-white">Multi-Modal</span>
              <span className="block text-white">Threat</span>
              <span className="block text-[#A4BFFF]">Intelligence</span>
            </h1>

            {/* Subtitle */}
            <p className="text-[11px] sm:text-base md:text-[17px] font-normal text-[#94A3B8] leading-snug sm:leading-relaxed max-w-md">
              Evidential neural detection for URLs, physical QR codes, and email spoofing
            </p>
          </div>
        </div>
      </section>

      <div className="mt-8 sm:mt-20 mb-14 sm:mb-32 space-y-12 sm:space-y-40">
      {/* =========================================================================
          SECTION 2: INTERACTIVE DETECTION PIPELINE RING
          ========================================================================= */}
      <section id="pipeline" className="relative w-screen left-1/2 -translate-x-1/2 px-1 sm:static sm:w-auto sm:left-auto sm:translate-x-0 sm:px-0 py-6 sm:py-10 scroll-mt-24">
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
