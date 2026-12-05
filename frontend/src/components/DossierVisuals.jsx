import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import mermaid from 'mermaid';

const PIPELINE_MERMAID = `flowchart TD
    User([User / API Request / Security Gateway]) --> Ingest{Input Modality}
    
    %% ----------------- URL VECTOR -----------------
    Ingest -->|URL String| U0["[Stage 0] Pre-Flight Whitelist Triage (<1ms)"]
    U0 -->|Top 100k Whitelist Hit| U_Safe["✅ Verdict: 100% SAFE (Whitelist Override)"]
    U0 -->|Not Whitelisted| U1["[Stage 1] Typosquatting & Levenshtein Brand Check"]
    U1 --> U2["[Stage 2] Dual-Branch AI Engine"]
    
    subgraph U_AI ["Dual-Branch AI Engine"]
        U2A["Branch A: Deep Semantic Model\\n(Conv1D + BiGRU + Multi-Head Attention)"]
        U2B["Branch B: 34-Feature Tabular Model\\n(Shannon Entropy, TLD, Lexical Tokens)"]
        U2A & U2B --> U2_Ens["Ensemble Probability (P_ML)"]
    end
    U2 --> U_AI
    U_AI --> U3["[Stage 3] Parallel OSINT & Continuous Trust Decay"]
    
    subgraph U_OSINT ["Live Threat Intelligence & Infrastructure"]
        U3A["VirusTotal v3 REST (70+ AV Engines)"]
        U3B["Google Safe Browsing v4 Lookup"]
        U3C["WHOIS Saturated Logarithmic Trust Curve\\nT(d) = max_discount * ln(1+d) / ln(1+D_mature)"]
        U3D["SSL Certificate Transparency Freshness (<3d)"]
    end
    U3 --> U_OSINT
    U_OSINT --> U4["[Stage 4] Three-Tier Dynamic Conflict Resolution"]
    
    %% ----------------- QR VECTOR -----------------
    Ingest -->|QR Code Image| Q0["[Stage 0] Robust Dual-Engine Decoder"]
    
    subgraph Q_CV ["Multi-Pipeline Computer Vision Engine"]
        Q0A["Contrast Enhancement (CLAHE 8x8)"]
        Q0B["White Quiet-Zone Border Padding"]
        Q0C["Inverted Dark-Mode QR Variants"]
        Q0D["PyZbar + OpenCV QRCodeDetectorAruco"]
    end
    Q0 --> Q_CV
    Q_CV --> Q1["[Stage 1] Visual Geometry & Logo Occlusion Analysis"]
    Q_CV --> Q2["[Stage 2] High-Risk Protocol Profiler (WIFI, UPI, SMSTO, DATA)"]
    Q_CV --> Q3["[Stage 3] Recursive Multi-Hop URL Redirect Unroller"]
    Q_CV --> Q4["[Stage 4] M3 Multimodal Early Fusion Neural Network"]
    Q1 & Q2 & Q3 & Q4 --> Q_Fused["[Stage 5] Multimodal Decision Fusion Engine"]
    
    %% ----------------- EMAIL & PDF VECTOR -----------------
    Ingest -->|.EML / .MSG / .PDF Document| E0["[Stage 0] Unified Ingestion Router"]
    
    subgraph E_Forensics ["Email & PDF Document Forensics Engine"]
        E0 -->|Email Stream| E0A["Cryptographic Header Verification (SPF, DKIM, DMARC)"]
        E0A --> E0B["Envelope Return-Path vs From Mismatch Detector"]
        E0 -->|PDF Document| E0C["pypdf Stream Ingestion & Font / Object Extractor"]
        E0C --> E0D["Embedded URI / Link Harvester & Embedded QR Detector"]
        E0B & E0D --> E0E["Body Semantic TF-IDF NLP + Coercion Heuristics (Urgent Payroll/Tax)"]
    end
    E0E --> E_Fused["[Stage 3] Social Engineering Verdict Synthesis"]
    
    %% ----------------- UNIFIED OUTPUT -----------------
    U4 & Q_Fused & E_Fused --> FinalOut["[Output Layer] Forensic Threat Card & JSON API Response"]`;

/**
 * DossierVisuals:
 * Exact diagrams, charts, and tables from the Quish-EDL Research Paper
 * rendered on the left flap of Documentation.jsx when the active page has visual artifacts.
 */

export function ArchitectureDiagramSheet() {
  const rawId = useId().replace(/:/g, '');
  const [svgHtml, setSvgHtml] = useState('');
  const [renderError, setRenderError] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    const renderDiagram = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: 'base',
          securityLevel: 'loose',
          flowchart: {
            useMaxWidth: true,
            htmlLabels: false,
            curve: 'basis',
            nodeSpacing: 16,
            rankSpacing: 24,
            padding: 8,
          },
          themeVariables: {
            primaryColor: '#DBEAFE',
            primaryTextColor: '#0F172A',
            primaryBorderColor: '#1D4ED8',
            lineColor: '#334155',
            secondaryColor: '#CCFBF1',
            tertiaryColor: '#FEF3C7',
            clusterBkg: '#FFFFFF',
            clusterBorder: '#94A3B8',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '12px',
          },
        });

        const uniqueId = `mermaid-pipeline-${rawId}-${Math.random().toString(36).slice(2, 8)}`;
        const { svg } = await mermaid.render(uniqueId, PIPELINE_MERMAID);
        if (active) {
          setSvgHtml(svg);
          setRenderError(null);
        }
      } catch (err) {
        console.error('Mermaid render error:', err);
        if (active) setRenderError(err?.message || 'Failed to render diagram');
      }
    };

    renderDiagram();

    return () => {
      active = false;
    };
  }, [rawId]);

  return (
    <>
      <div className="w-full rounded-xl sm:rounded-2xl bg-[#F4F1EA] text-slate-900 p-4 sm:p-5 shadow-2xl border border-black/15 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/15 pb-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-widest text-blue-700 block">
              FIG 1 // MERMAID ARCHITECTURE FLOWCHART
            </span>
            <h3 className="font-['Instrument_Serif'] italic text-xl sm:text-2xl text-slate-900">
              PhishShield-X Detection Pipeline
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="px-2.5 py-1 rounded border border-black/25 bg-white/80 hover:bg-white font-mono text-[10px] font-semibold text-slate-800 cursor-pointer"
          >
            ⤢ Expand Full View
          </button>
        </div>

        {/* Full-Fit Mermaid Flowchart (100% visible inside card) */}
        <div
          onClick={() => setIsExpanded(true)}
          title="Click to expand full screen"
          className="w-full rounded-xl bg-white/95 border border-black/15 p-2.5 cursor-pointer hover:border-blue-500/50 transition-colors"
        >
          {renderError ? (
            <div className="py-8 text-center font-mono text-xs text-rose-700">
              Mermaid error: {renderError}
            </div>
          ) : svgHtml ? (
            <div
              className="w-full [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:block"
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          ) : (
            <div className="py-12 text-center font-mono text-xs text-slate-500">
              Rendering Mermaid pipeline flowchart...
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal via Portal (renders above navbar & side tabs) */}
      {isExpanded &&
        svgHtml &&
        createPortal(
          <div
            onClick={() => setIsExpanded(false)}
            style={{ zIndex: 99999 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-6xl h-[88vh] bg-white rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50">
                <span className="font-mono text-xs font-bold text-slate-900 uppercase tracking-wider">
                  PhishShield-X Multimodal Detection Pipeline
                </span>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-mono text-xs font-semibold cursor-pointer hover:bg-blue-600 transition-colors"
                >
                  ✕ Close
                </button>
              </div>
              <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center bg-white">
                <div
                  className="w-full flex items-center justify-center [&_svg]:w-full [&_svg]:max-w-full [&_svg]:max-h-[74vh] [&_svg]:h-auto [&_svg]:mx-auto"
                  dangerouslySetInnerHTML={{ __html: svgHtml }}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

const TABLE_I_ROWS = [
  { model: 'M1: Vision-Only', acc: '82.63 ± 1.26', numAcc: 82.63, f1: '80.87 ± 2.36', auc: '0.9195', p: 'p < 0.001' },
  { model: 'M2: Lexical-Only', acc: '90.10 ± 1.12', numAcc: 90.10, f1: '90.20 ± 1.11', auc: '0.9562', p: 'p < 0.001' },
  { model: 'M3: Early Fusion (Softmax)', acc: '94.30 ± 1.03', numAcc: 94.30, f1: '94.11 ± 1.09', auc: '0.9903', p: '0.412 (Eq.)' },
  { model: 'M4: Late Fusion', acc: '92.33 ± 1.28', numAcc: 92.33, f1: '92.34 ± 1.27', auc: '0.9790', p: '0.024 (Sig.)' },
  { model: 'M5: Cross-Attention', acc: '89.43 ± 1.29', numAcc: 89.43, f1: '88.99 ± 1.15', auc: '0.9539', p: 'p < 0.001' },
  { model: 'M6: Quish-EDL (Proposed)', acc: '94.73 ± 0.69', numAcc: 94.73, f1: '94.51 ± 0.73', auc: '0.9892', p: '— (Ref)' },
];

const TABLE_II_ROWS = [
  { dataset: 'Trad & Chehab Partition [1]', n: '2,000', acc: '93.85%', auc: '0.9840' },
  { dataset: 'Galadima Mendeley [4]', n: '1,000', acc: '91.80%', auc: '0.9695' },
  { dataset: 'CIC-Trap4Phish Subset [3]', n: '2,500', acc: '92.70%', auc: '0.9750' },
];

export function BenchmarkChartAndTableSheet() {
  return (
    <div className="w-full rounded-xl sm:rounded-2xl bg-[#F4F1EA] text-slate-900 p-5 sm:p-6 shadow-2xl border border-black/15 space-y-3.5">
      <div className="flex items-center justify-between border-b border-black/15 pb-2">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-widest text-blue-700 block">
            TABLE I &amp; II // 5-FOLD CV &amp; CROSS-DATASET
          </span>
          <h3 className="font-['Instrument_Serif'] italic text-2xl text-slate-900">
            Ablation Ladder &amp; Generalization
          </h3>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-black/25 bg-white/60">
          CHART + TABLES
        </span>
      </div>

      {/* Bar Chart */}
      <div className="space-y-1.5 bg-white/70 rounded-xl p-3 border border-black/10">
        <div className="flex justify-between text-[9.5px] font-mono text-slate-600 mb-1">
          <span>5-FOLD CV ACCURACY (N = 3,000)</span>
          <span className="text-blue-700 font-bold">+7.52pp ROC-AUC vs Lit</span>
        </div>
        {TABLE_I_ROWS.map((r) => (
          <div key={r.model} className="space-y-0.5">
            <div className="flex justify-between text-[9.5px] font-mono font-semibold text-slate-800">
              <span>{r.model}</span>
              <span>{r.acc}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  r.model.includes('M6') ? 'bg-[#0047FF]' : r.model.includes('M3') ? 'bg-sky-600' : 'bg-slate-600'
                }`}
                style={{ width: `${r.numAcc}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Table I */}
      <div className="overflow-x-auto rounded-lg border border-black/15 bg-white/80">
        <table className="w-full text-left font-mono text-[9.5px]">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="py-1.5 px-2">Model (Table I)</th>
              <th className="py-1.5 px-1.5">Acc (%)</th>
              <th className="py-1.5 px-1.5">F1 (%)</th>
              <th className="py-1.5 px-1.5">AUC</th>
              <th className="py-1.5 px-1.5">McNemar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 text-slate-800">
            {TABLE_I_ROWS.map((r) => (
              <tr key={r.model} className={r.model.includes('M6') ? 'bg-blue-50 font-bold' : ''}>
                <td className="py-1 px-2">{r.model}</td>
                <td className="py-1 px-1.5">{r.acc}</td>
                <td className="py-1 px-1.5">{r.f1}</td>
                <td className="py-1 px-1.5">{r.auc}</td>
                <td className="py-1 px-1.5">{r.p}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Table II */}
      <div className="overflow-x-auto rounded-lg border border-black/15 bg-white/80">
        <table className="w-full text-left font-mono text-[9.5px]">
          <thead className="bg-blue-900 text-white">
            <tr>
              <th className="py-1.5 px-2">External Dataset (Table II)</th>
              <th className="py-1.5 px-2">Verified N</th>
              <th className="py-1.5 px-2">Acc</th>
              <th className="py-1.5 px-2">ROC-AUC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 text-slate-800">
            {TABLE_II_ROWS.map((r) => (
              <tr key={r.dataset}>
                <td className="py-1 px-2 font-semibold">{r.dataset}</td>
                <td className="py-1 px-2">{r.n}</td>
                <td className="py-1 px-2">{r.acc}</td>
                <td className="py-1 px-2 text-blue-700 font-bold">{r.auc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const RELIABILITY_BINS = [
  { bin: '[0.50, 0.55]', m3Gap: '+0.014', m6Conf: '0.501', m6Acc: '0.879', m6Gap: '−0.378', n: 346 },
  { bin: '[0.65, 0.70]', m3Gap: '−0.028', m6Conf: '0.679', m6Acc: '0.500', m6Gap: '+0.179', n: 40 },
  { bin: '[0.80, 0.85]', m3Gap: '−0.015', m6Conf: '0.830', m6Acc: '0.892', m6Gap: '−0.062', n: 324 },
  { bin: '[0.85, 0.90]', m3Gap: '+0.018', m6Conf: '0.878', m6Acc: '0.978', m6Gap: '−0.100', n: 1034 },
  { bin: '[0.90, 0.95]', m3Gap: '+0.016', m6Conf: '0.927', m6Acc: '0.999', m6Gap: '−0.072', n: 935 },
  { bin: '[0.95, 1.00]', m3Gap: '−0.000', m6Conf: '0.953', m6Acc: '1.000', m6Gap: '−0.047', n: 79 },
];

const OOD_SOLUTIONS = [
  { method: 'Method A: Canonical ReLU EDL (M6)', acc: '94.41%', ece: '0.0871', uId: '0.2571', uOod: '0.2096', ratio: '0.82×', status: 'Leakage' },
  { method: 'Method B: Outlier Exposure (OE)', acc: '94.18%', ece: '0.0764', uId: '0.2284', uOod: '0.8125', ratio: '3.56×', status: 'Elevated' },
  { method: 'Method C: RBF Distance Head', acc: '93.45%', ece: '0.0815', uId: '0.2415', uOod: '0.7930', ratio: '3.28×', status: 'Elevated' },
  { method: 'Method D: Cosine-Normalized Head', acc: '93.92%', ece: '0.0692', uId: '0.2301', uOod: '0.8742', ratio: '3.80×', status: 'Elevated' },
];

export function FamilyUncertaintySheet() {
  return (
    <div className="w-full rounded-xl sm:rounded-2xl bg-[#F4F1EA] text-slate-900 p-5 sm:p-6 shadow-2xl border border-black/15 space-y-3.5">
      <div className="flex items-center justify-between border-b border-black/15 pb-2">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-widest text-blue-700 block">
            TABLE III &amp; VI // CALIBRATION &amp; OOD ELEVATION
          </span>
          <h3 className="font-['Instrument_Serif'] italic text-2xl text-slate-900">
            Reliability Bins &amp; Zero-Day Remedies
          </h3>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-black/25 bg-white/60">
          CHART + TABLES
        </span>
      </div>

      {/* Table III excerpt */}
      <div className="overflow-x-auto rounded-lg border border-black/15 bg-white/80">
        <table className="w-full text-left font-mono text-[9.5px]">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="py-1.5 px-2">Bin (Table III)</th>
              <th className="py-1.5 px-1.5">M3 Gap</th>
              <th className="py-1.5 px-1.5">M6 N</th>
              <th className="py-1.5 px-1.5">M6 Conf</th>
              <th className="py-1.5 px-1.5">M6 Acc</th>
              <th className="py-1.5 px-1.5">M6 Gap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 text-slate-800">
            {RELIABILITY_BINS.map((r) => (
              <tr key={r.bin}>
                <td className="py-1 px-2 font-semibold">{r.bin}</td>
                <td className="py-1 px-1.5 text-emerald-700">{r.m3Gap}</td>
                <td className="py-1 px-1.5">{r.n}</td>
                <td className="py-1 px-1.5">{r.m6Conf}</td>
                <td className="py-1 px-1.5 font-bold">{r.m6Acc}</td>
                <td className="py-1 px-1.5 text-rose-700">{r.m6Gap}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* OOD Elevation Visual + Table VI */}
      <div className="space-y-2 bg-white/75 rounded-xl p-3 border border-black/10">
        <div className="text-[9.5px] font-mono text-slate-600 flex justify-between">
          <span>OPEN-SET ZERO-DAY u_OOD (N = 400, 16 PROTOCOLS)</span>
          <span className="text-blue-700 font-bold">TABLE VI</span>
        </div>
        {OOD_SOLUTIONS.map((s) => (
          <div key={s.method} className="space-y-0.5">
            <div className="flex justify-between text-[9.5px] font-mono font-semibold">
              <span>{s.method}</span>
              <span className={s.status === 'Leakage' ? 'text-rose-700' : 'text-blue-700'}>
                u_OOD={s.uOod} ({s.ratio})
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${s.status === 'Leakage' ? 'bg-rose-500' : 'bg-[#0047FF]'}`}
                style={{ width: `${parseFloat(s.uOod) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const MULTI_SEED_ROWS = [
  { seed: 'Seed 42', acc: '94.73 ± 0.69', uid: '0.2680', uood: '0.2267', ratio: '0.85×' },
  { seed: 'Seed 100', acc: '94.87 ± 0.81', uid: '0.2533', uood: '0.2013', ratio: '0.79×' },
  { seed: 'Seed 2024', acc: '84.23 ± 17.16', uid: '0.4082', uood: '0.4011', ratio: '0.98×' },
  { seed: 'Seed 777', acc: '94.00 ± 1.15', uid: '0.2479', uood: '0.2147', ratio: '0.87×' },
  { seed: 'Seed 999', acc: '94.20 ± 0.94', uid: '0.2593', uood: '0.2049', ratio: '0.79×' },
  { seed: 'Overall Mean', acc: '94.41 ± 0.44', uid: '0.2571', uood: '0.2096', ratio: '0.82×' },
];

const FACTORIAL_ROWS = [
  { sched: 'Flat (Constant)', lam: '0.3', acc: '85.63%', ece: '0.0508', ratio: '0.90×' },
  { sched: 'Flat (Constant)', lam: '0.5', acc: '94.37%', ece: '0.0718', ratio: '0.77×' },
  { sched: 'Warmup (4 Ep.)', lam: '0.3', acc: '93.77%', ece: '0.0634', ratio: '0.83×' },
  { sched: 'Warmup (4 Ep.)', lam: '0.8', acc: '94.43%', ece: '0.0822', ratio: '0.94×' },
  { sched: 'Warmup (4 Ep.)', lam: '1.0', acc: '94.90%', ece: '0.0887', ratio: '0.77×' },
];

export function MultiSeedAndFactorialSheet() {
  return (
    <div className="w-full rounded-xl sm:rounded-2xl bg-[#F4F1EA] text-slate-900 p-5 sm:p-6 shadow-2xl border border-black/15 space-y-3.5">
      <div className="flex items-center justify-between border-b border-black/15 pb-2">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-widest text-blue-700 block">
            TABLE IV &amp; V // 25 RUNS &amp; 2×4 FACTORIAL SWEEP
          </span>
          <h3 className="font-['Instrument_Serif'] italic text-2xl text-slate-900">
            Multi-Seed Replication &amp; Schedule Sweep
          </h3>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-black/25 bg-white/60">
          TABLES
        </span>
      </div>

      {/* Table IV */}
      <div className="overflow-x-auto rounded-lg border border-black/15 bg-white/80">
        <table className="w-full text-left font-mono text-[9.5px]">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="py-1.5 px-2">Seed (Table IV)</th>
              <th className="py-1.5 px-1.5">Acc (%)</th>
              <th className="py-1.5 px-1.5">u_ID</th>
              <th className="py-1.5 px-1.5">u_OOD</th>
              <th className="py-1.5 px-1.5">Ratio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 text-slate-800">
            {MULTI_SEED_ROWS.map((r) => (
              <tr key={r.seed} className={r.seed === 'Overall Mean' ? 'bg-blue-50 font-bold' : ''}>
                <td className="py-1 px-2">{r.seed}</td>
                <td className="py-1 px-1.5">{r.acc}</td>
                <td className="py-1 px-1.5">{r.uid}</td>
                <td className="py-1 px-1.5">{r.uood}</td>
                <td className="py-1 px-1.5 text-rose-700">{r.ratio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Table V */}
      <div className="overflow-x-auto rounded-lg border border-black/15 bg-white/80">
        <table className="w-full text-left font-mono text-[9.5px]">
          <thead className="bg-blue-900 text-white">
            <tr>
              <th className="py-1.5 px-2">Schedule (Table V)</th>
              <th className="py-1.5 px-2">λ</th>
              <th className="py-1.5 px-2">Acc</th>
              <th className="py-1.5 px-2">ECE</th>
              <th className="py-1.5 px-2">OOD/ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 text-slate-800">
            {FACTORIAL_ROWS.map((r, i) => (
              <tr key={i} className={r.acc === '94.90%' ? 'bg-emerald-50 font-bold' : ''}>
                <td className="py-1 px-2">{r.sched}</td>
                <td className="py-1 px-2">{r.lam}</td>
                <td className="py-1 px-2">{r.acc}</td>
                <td className="py-1 px-2">{r.ece}</td>
                <td className="py-1 px-2">{r.ratio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
