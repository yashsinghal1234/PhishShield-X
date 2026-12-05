import React from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
  return (
    <div className="max-w-4xl mx-auto py-10 sm:py-14 space-y-10 text-[#F1F5F9] font-['Plus_Jakarta_Sans']">
      <div className="space-y-3 border-b border-[#242424] pb-6">
        <p className="font-['Silkscreen'] text-[11px] tracking-[0.16em] uppercase text-[#38BDF8]">
          LEGAL // PRIVACY POLICY
        </p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
          Privacy Policy
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Effective Date: December 2026 · ShadowLens / PhishShield-X
        </p>
      </div>

      <div className="space-y-8 text-sm sm:text-base leading-relaxed text-[#CBD5E1]">
        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">1. In-Memory Stateless Processing</h2>
          <p>
            ShadowLens is designed with a stateless, in-memory inference backend. Submitted URLs, uploaded QR code images, and email/document payloads are processed transiently in memory to compute lexical, visual, and authentication signals and are not persisted to a long-term user database.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">2. Local Browser Storage</h2>
          <p>
            The frontend uses browser <code className="text-[#38BDF8] font-mono">localStorage</code> solely for interface preferences (such as theme selection) and your local session scan count (<code className="text-[#38BDF8] font-mono">phishshield_real_scans</code>). No third-party advertising trackers or behavioral cookies are used.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">3. External OSINT Lookups</h2>
          <p>
            When analyzing a URL, the backend may query public DNS, WHOIS, or threat-intelligence endpoints for the submitted domain to verify domain age, SSL status, and redirect chains. Avoid submitting confidential internal URLs or private credentials.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white">4. Contact</h2>
          <p>
            For privacy questions or repository inquiries, please email{' '}
            <a
              href="mailto:singhalyash307@gmail.com"
              className="text-[#38BDF8] hover:underline"
            >
              singhalyash307@gmail.com
            </a>{' '}
            or visit the{' '}
            <a
              href="https://github.com/yashsinghal1234/PhishShield-X"
              target="_blank"
              rel="noreferrer"
              className="text-[#38BDF8] hover:underline"
            >
              PhishShield-X GitHub repository
            </a>
            .
          </p>
        </section>
      </div>

      <div className="pt-4 border-t border-[#242424] flex items-center justify-between text-xs font-['Silkscreen'] tracking-wider uppercase">
        <Link to="/" className="text-[#94A3B8] hover:text-white transition-colors">
          &larr; Back to Home
        </Link>
        <Link to="/terms" className="text-[#38BDF8] hover:text-white transition-colors">
          Terms of Use &rarr;
        </Link>
      </div>
    </div>
  );
}
