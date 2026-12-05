import React from 'react';

/**
 * DossierVisuals:
 * Exact diagrams, charts, and tables from the Quish-EDL Research Paper
 * rendered on the left flap of Documentation.jsx when the active page has visual artifacts.
 */

export function ArchitectureDiagramSheet() {
  return (
    <div className="w-full rounded-xl sm:rounded-2xl bg-[#F4F1EA] text-slate-900 p-5 sm:p-6 shadow-2xl border border-black/15 space-y-4">
      <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-widest text-blue-700 block">
            FIG 1 // END-TO-END PIPELINE &amp; ARCHITECTURE
          </span>
          <h3 className="font-['Instrument_Serif'] italic text-2xl text-slate-900">
            PhishShield-X Pipeline &amp; Quish-EDL Diagram
          </h3>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-black/25 bg-white/60">
          PIPELINE + DIAGRAM
        </span>
      </div>

      {/* End-to-End Serving Pipeline Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[9.5px]">
        <div className="rounded-lg bg-white/85 border border-slate-300 p-2">
          <span className="text-[8.5px] text-blue-700 font-bold block">01. INGESTION</span>
          <span className="text-slate-800">QR, URL, .EML, PDF</span>
        </div>
        <div className="rounded-lg bg-white/85 border border-slate-300 p-2">
          <span className="text-[8.5px] text-teal-700 font-bold block">02. EXTRACTION</span>
          <span className="text-slate-800">Conv2D + 34 OSINT</span>
        </div>
        <div className="rounded-lg bg-white/85 border border-slate-300 p-2">
          <span className="text-[8.5px] text-indigo-700 font-bold block">03. CALIBRATION</span>
          <span className="text-slate-800">M3 Softmax / EDL</span>
        </div>
        <div className="rounded-lg bg-white/85 border border-slate-300 p-2">
          <span className="text-[8.5px] text-rose-700 font-bold block">04. TRIAGE</span>
          <span className="text-slate-800">3-Tier + Trust T(d)</span>
        </div>
      </div>

      <svg viewBox="0 0 500 182" className="w-full h-auto block font-mono" xmlns="http://www.w3.org/2000/svg">
        {/* Visual Stream */}
        <rect x="6" y="12" width="132" height="58" rx="6" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.4" />
        <text x="72" y="30" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1E3A8A">X_vis ∈ R^(64×64×1)</text>
        <text x="72" y="44" textAnchor="middle" fontSize="7.2" fill="#1E40AF">Conv2D₁₆ → MaxPool₄ₓ₄</text>
        <text x="72" y="57" textAnchor="middle" fontSize="7.2" fill="#1E40AF">Dense₃₂ → f_vis ∈ R³²</text>

        {/* Lexical Stream */}
        <rect x="6" y="106" width="132" height="58" rx="6" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.4" />
        <text x="72" y="124" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#134E4A">X_lex ∈ Z^180</text>
        <text x="72" y="138" textAnchor="middle" fontSize="7.2" fill="#115E59">Embed₃₂ → Conv1D₃₂,k=3</text>
        <text x="72" y="151" textAnchor="middle" fontSize="7.2" fill="#115E59">Dense₃₂ → f_lex ∈ R³²</text>

        {/* Concat Arrows */}
        <path d="M138 41 L168 78" stroke="#334155" strokeWidth="1.4" fill="none" />
        <path d="M138 135 L168 98" stroke="#334155" strokeWidth="1.4" fill="none" />

        {/* Center Fusion & EDL Box (wide enough with generous padding) */}
        <rect x="168" y="48" width="160" height="80" rx="8" fill="#0F172A" stroke="#2563EB" strokeWidth="1.8" />
        <text x="248" y="70" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#FFFFFF">h_fused = [f_vis || f_lex]</text>
        <text x="248" y="85" textAnchor="middle" fontSize="7.5" fill="#93C5FD">h_fused ∈ R⁶⁴</text>
        <text x="248" y="100" textAnchor="middle" fontSize="7.5" fill="#38BDF8">α_k = e_k + 1, S = Σ α_k</text>
        <text x="248" y="115" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#E0F2FE">u = K / S ∈ (0, 1]</text>

        {/* Arrows to 3-Tier Triage */}
        <path d="M328 70 L362 35" stroke="#334155" strokeWidth="1.4" fill="none" />
        <path d="M328 88 L362 88" stroke="#334155" strokeWidth="1.4" fill="none" />
        <path d="M328 106 L362 141" stroke="#334155" strokeWidth="1.4" fill="none" />

        <rect x="362" y="14" width="132" height="42" rx="6" fill="#FEE2E2" stroke="#B91C1C" strokeWidth="1.3" />
        <text x="428" y="32" textAnchor="middle" fontSize="8" fontWeight="700" fill="#7F1D1D">TIER 1: MALICIOUS</text>
        <text x="428" y="45" textAnchor="middle" fontSize="6.8" fill="#991B1B">p &gt; 0.74 + OSINT</text>

        <rect x="362" y="67" width="132" height="42" rx="6" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.3" />
        <text x="428" y="85" textAnchor="middle" fontSize="8" fontWeight="700" fill="#78350F">TIER 2: FIREWALL</text>
        <text x="428" y="98" textAnchor="middle" fontSize="6.8" fill="#92400E">0.40–0.74 / OOD u_OOD</text>

        <rect x="362" y="120" width="132" height="42" rx="6" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.3" />
        <text x="428" y="138" textAnchor="middle" fontSize="8" fontWeight="700" fill="#14532D">TIER 3: BENIGN</text>
        <text x="428" y="151" textAnchor="middle" fontSize="6.8" fill="#166534">d ≥ 180d · Zero ML Bias</text>
      </svg>

      {/* Responsive HTML Remedies Box (never overflows) */}
      <div className="rounded-xl bg-slate-200/80 border border-slate-400/70 p-3.5 text-[10.5px] font-mono space-y-1.5 text-slate-800 leading-relaxed">
        <div className="font-bold text-slate-950 text-[10px] tracking-wider uppercase text-center border-b border-black/10 pb-1.5">
          Architectural Remedies for Open-Set Evidence Leakage
        </div>
        <p className="text-blue-900">
          <strong>1. Outlier Exposure (OE):</strong> KL[Dir(α) || Dir(1)] on D_out → 3.56× OOD elevation (u_OOD = 0.8125)
        </p>
        <p className="text-teal-900">
          <strong>2. Cosine-Normalized Head:</strong> e_k = γ·ReLU(cos(h, w_k) − m) → 3.80× OOD elevation (u_OOD = 0.8742)
        </p>
        <p className="text-slate-600 text-[10px]">
          <strong>Continuous Trust Decay:</strong> T(d) = Δ_max · ln(1+d) / ln(1+D_mature), Δ_max = 0.45, D_mature = 365d
        </p>
      </div>
    </div>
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
