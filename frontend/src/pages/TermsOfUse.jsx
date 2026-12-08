
import React from 'react';
import { Link } from 'react-router-dom';

export default function TermsOfUse() {
  return (
    <div className="max-w-4xl mx-auto py-10 sm:py-14 space-y-10 text-[#F1F5F9] font-['Plus_Jakarta_Sans']">
      <div className="space-y-3 border-b border-[#242424] pb-6">
        <p className="font-['Silkscreen'] text-[11px] tracking-[0.16em] uppercase text-[#38BDF8]">
          LEGAL // TERMS OF USE
        </p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
          Terms of Use
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Effective Date: December 2026 · ShadowLens / PhishShield-X
        </p>
      </div>

      <div className="space-y-8 text-sm sm:text-base leading-relaxed text-[#CBD5E1]">
        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">1. Acceptance of Terms</h2>
          <p>
            By accessing or using ShadowLens (PhishShield-X) web scanners, documentation, or browser extension, you agree to be bound by these Terms of Use. If you do not agree, please discontinue use of the service.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">2. Authorized Security Use</h2>
          <p>
            ShadowLens provides evidential neural detection for URLs, QR codes, and email headers/files (.eml, .msg, .mbox, .pdf, .txt) for defensive security verification and academic research. You agree not to use the platform for unauthorized scanning, denial-of-service testing, or malicious redistribution.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">3. Probabilistic &amp; Evidential Nature</h2>
          <p>
            Detection verdicts, confidence scores, and Dirichlet uncertainty metrics are probabilistic assessments produced by machine learning models and OSINT checks. They are provided &ldquo;as is&rdquo; as decision-support telemetry and do not constitute an absolute security guarantee.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">4. Intellectual Property</h2>
          <p>
            All source code, model architectures, and visual assets are governed by the PhishShield-X repository license. You may inspect and reference the project in accordance with its open-source license terms.
          </p>
        </section>
      </div>

      <div className="pt-4 border-t border-[#242424] flex items-center justify-between text-xs font-['Silkscreen'] tracking-wider uppercase">
        <Link to="/" className="text-[#94A3B8] hover:text-white transition-colors">
          &larr; Back to Home
        </Link>
        <Link to="/privacy" className="text-[#38BDF8] hover:text-white transition-colors">
          Privacy Policy &rarr;
        </Link>
      </div>
    </div>
  );
}
