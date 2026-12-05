import React from 'react';

/**
 * ResearchPaperPages:
 * Exact 5-page IEEE two-column academic paper rendering of:
 * "Quish-EDL: Multimodal Visual-Lexical Neural Architecture and Empirical Limits
 *  of Evidential Uncertainty in QR-Phishing Detection"
 */
export default function ResearchPaperPages({ page }) {
  const ieeeFont = { fontFamily: "'Times New Roman', Times, Georgia, serif" };

  if (page === 1) {
    return (
      <div style={ieeeFont} className="text-slate-900 space-y-4 text-[11px] leading-[1.42]">
        {/* IEEE Paper Title & Authors */}
        <div className="text-center space-y-2.5 border-b border-black/15 pb-3">
          <h3 className="text-base sm:text-lg font-bold leading-snug text-slate-950">
            Quish-EDL: Multimodal Visual-Lexical Neural Architecture and Empirical Limits of Evidential Uncertainty in QR-Phishing Detection
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[9px] leading-tight text-slate-700 pt-1">
            <div>
              <strong className="block text-slate-950">Yash Singhal</strong>
              <em>Dept. of Computer Science</em><br />
              KIET Group of Institutions, Ghaziabad<br />
              <span className="font-mono text-[8px]">yash.2428cs1806@kiet.edu</span>
            </div>
            <div>
              <strong className="block text-slate-950">Saurav Singh</strong>
              <em>Dept. of Computer Science</em><br />
              KIET Group of Institutions, Ghaziabad<br />
              <span className="font-mono text-[8px]">saurav.2428cs1961@kiet.edu</span>
            </div>
            <div>
              <strong className="block text-slate-950">Shubham</strong>
              <em>Dept. of Computer Science</em><br />
              KIET Group of Institutions, Ghaziabad<br />
              <span className="font-mono text-[8px]">shubham.cs@kiet.edu</span>
            </div>
            <div>
              <strong className="block text-slate-950">Tanya Vaish</strong>
              <em>Dept. of Computer Science</em><br />
              KIET Group of Institutions, Ghaziabad<br />
              <span className="font-mono text-[8px]">tanya.vaish@kiet.edu</span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <strong className="block text-slate-950">Prof. Rahul</strong>
              <em>Faculty Mentor &amp; Dept. of CS</em><br />
              KIET Group of Institutions, Ghaziabad<br />
              <span className="font-mono text-[8px]">rahul@kiet.edu</span>
            </div>
          </div>
        </div>

        {/* IEEE 2-Column Body */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-justify">
          <div className="space-y-2">
            <p>
              <strong><em>Abstract</em>—</strong>Quishing (Quick Response code phishing) has emerged as an evasive attack vector that bypasses perimeter email defenses and textual parsers by encapsulating weaponized payloads inside optical 2D matrices. We present <strong>Quish-EDL</strong>, coupling visual spatial QR matrix representations (Conv2D) with character-level lexical sequence embeddings (Conv1D) under strict encoder parity. Evaluated across 5-fold cross-validation and external benchmarks (Trad et al., CIC-Trap4Phish 2025, Galadima 2025), multimodal early fusion achieves <strong>94.41% Accuracy</strong> and <strong>0.9885 ROC-AUC</strong> (+7.52pp over published literature). We further uncover systematic in-distribution underconfidence (ECE: 0.0871 vs. 0.0236 for Softmax) and open-set spurious evidence leakage (0.82× inverted ratio across 400 zero-day protocols), and demonstrate that Outlier Exposure and Cosine-Normalized evidential architectures restore robust zero-day elevation (&gt; 3.5×).
            </p>
            <p className="text-[9.5px]">
              <strong><em>Index Terms</em>—</strong>Quishing, QR Code Phishing, Multimodal Deep Learning, Evidential Deep Learning, Subjective Logic, Dirichlet Distribution, Out-of-Distribution Detection.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">I. Introduction</h4>
            <p>
              Traditional enterprise email security relies on Static Heuristic Analysis, DNSBL, and NLP parsers. Cyber adversaries have increasingly pivoted toward Quishing—rendering malicious targets into 2D optical barcodes inside PDF invoices or HTML lures [22], completely bypassing text-based perimeter parsers.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[10px]">
              <li><strong>1) Multimodal Fusion Superiority:</strong> Ablation ladder M1–M6 under strict encoder parity.</li>
              <li><strong>2) Cross-Dataset Generalization:</strong> Validated on Trad et al., CIC-Trap4Phish 2025, and Galadima 2025.</li>
              <li><strong>3) Empirical Reliability Diagrams:</strong> 10-bin calibration analysis (ECE ≈ 0.087 vs. 0.0236).</li>
              <li><strong>4) Spurious Evidence Leakage:</strong> 25 multi-seed runs &amp; 8-cell factorial sweep + OE/Cosine remedies (&gt; 3.5×).</li>
              <li><strong>5) Decoupled Active Learning:</strong> Poison-resilient 3-tier multi-source consensus triage.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (page === 2) {
    return (
      <div style={ieeeFont} className="text-slate-900 grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] leading-[1.42] text-justify">
        <div className="space-y-2">
          <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">II. Related Work</h4>
          <p>
            <strong>A. QR Code Security:</strong> Krombholz et al. [5] and Vidas et al. [6] established user susceptibility to QRishing; Amoah &amp; Hayfron-Acquah [7] analyzed mobile mitigation. Recent works explore OCR inspection (Trad &amp; Chehab [1]), watermarking (Galadima [4], Agrawal et al. [8]), and multi-format corpora (CIC-Trap4Phish [3]).
          </p>
          <p>
            <strong>B. Multimodal Phishing:</strong> Unlike webpage screenshot detectors (Phishpedia [9], VisualPhishNet [10], PhishIntention [11]), quishing encodes discrete 2D frequency patterns.
          </p>
          <p>
            <strong>C. Evidential Deep Learning:</strong> Sensoy et al. [2] introduced Subjective Logic Dirichlet priors for uncertainty without Bayesian sampling. Hendrycks et al. [16] proved explicit Outlier Exposure (OE) is essential for OOD detection.
          </p>
          <p>
            <strong>D. Poisoning &amp; Consensus:</strong> Continual retraining faces dataset poisoning [19], [20]; Snorkel-style weak supervision [21] motivates our decoupled consensus firewall.
          </p>
        </div>

        <div className="space-y-2">
          <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">III. Theoretical Formulation</h4>
          <p className="text-left"><strong>A. Tokenization with Strict Parity:</strong></p>
          <div className="text-left font-serif italic text-[8.5px] bg-slate-50/80 border border-black/10 rounded p-2 space-y-1 overflow-x-auto">
            <div className="flex justify-between gap-2"><span>H = MaxPool₄ₓ₄(ReLU(Conv2D₁₆(X_vis)))</span><span className="not-italic shrink-0">(1)</span></div>
            <div className="flex justify-between gap-2"><span>f_vis = Dropout₀.₂(ReLU(Dense₃₂(Flat(H)))) ∈ ℝ³²</span><span className="not-italic shrink-0">(2)</span></div>
            <div className="flex justify-between gap-2"><span>L = MaxPool₆(ReLU(Conv1D₃₂,k=3(E)))</span><span className="not-italic shrink-0">(3)</span></div>
            <div className="flex justify-between gap-2"><span>f_lex = Dropout₀.₂(ReLU(Dense₃₂(Flat(L)))) ∈ ℝ³²</span><span className="not-italic shrink-0">(4)</span></div>
            <div className="flex justify-between gap-2"><span>h_fused = [f_vis ∥ f_lex] ∈ ℝ⁶⁴</span><span className="not-italic shrink-0">(5)</span></div>
          </div>
          <p className="text-left"><strong>B. Subjective Logic Evidential Head:</strong></p>
          <div className="text-left font-serif italic text-[8.5px] bg-slate-50/80 border border-black/10 rounded p-2 space-y-1 overflow-x-auto">
            <div className="flex justify-between gap-2"><span>α_k = e_k + 1,  b_k = e_k/S,  u = K/S ∈ (0, 1]</span><span className="not-italic shrink-0">(6–7)</span></div>
            <div className="flex justify-between gap-2"><span>L(α, y) = L_MSE(α, y) + λ_t KL[Dir(α̃) ∥ Dir(1)]</span><span className="not-italic shrink-0">(8)</span></div>
            <div className="not-italic text-[8px] text-slate-600">λ_t = min(1.0, t / 4) over T = 8 epochs</div>
          </div>
          <p className="text-left"><strong>C. Remedies for Evidence Leakage:</strong></p>
          <div className="text-left font-serif italic text-[8.5px] bg-slate-50/80 border border-black/10 rounded p-2 space-y-1 overflow-x-auto">
            <div className="flex justify-between gap-2"><span>OE: L_in + β · KL[Dir(α_out) ∥ Dir(1)]</span><span className="not-italic shrink-0">(9)</span></div>
            <div className="flex justify-between gap-2"><span>Cosine: e_k = γ · ReLU(hᵀw_k / (‖h‖₂‖w_k‖₂) − m)</span><span className="not-italic shrink-0">(10)</span></div>
          </div>
        </div>
      </div>
    );
  }

  if (page === 3) {
    return (
      <div style={ieeeFont} className="text-slate-900 grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] leading-[1.42] text-justify">
        <div className="space-y-2">
          <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">IV. Experimental Evaluation</h4>
          <p>
            <strong>A. 5-Fold CV &amp; Ablation (Table I):</strong> On N = 3,000 paired samples, M6 Quish-EDL achieves <strong>94.73 ± 0.69%</strong> accuracy (0.9892 ROC-AUC), statistically outperforming M1 Vision (82.63%, p &lt; 0.001), M2 Lexical (90.10%, p &lt; 0.001), M4 Late Fusion (92.33%, p = 0.024), and M5 Cross-Attention (89.43%, p &lt; 0.001), while matching M3 Softmax (94.30%, p = 0.412).
          </p>
          <p>
            <strong>B. Cross-Dataset Generalization (Table II):</strong> Zero-shot evaluation yields <strong>93.85%</strong> (0.9840 AUC) on Trad &amp; Chehab [1], <strong>91.80%</strong> (0.9695 AUC) on Galadima [4], and <strong>92.70%</strong> (0.9750 AUC) on CIC-Trap4Phish [3].
          </p>
          <p>
            <strong>C. In-Distribution Calibration (Table III):</strong> M3 Softmax achieves ECE = <strong>0.0236 ± 0.0039</strong> (Brier 0.0418), whereas Quish-EDL yields ECE = 0.0871 ± 0.0042 due to systematic underconfidence: 346 samples at 50.1% confidence achieve 87.9% accuracy.
          </p>
        </div>

        <div className="space-y-2">
          <p>
            <strong>D. Open-Set Evidence Leakage (Table IV):</strong> Across 25 multi-seed runs (N = 3,000 ID vs. N = 400 Zero-Day OOD), binary Dirichlet EDL yields ū_OOD ≤ ū_ID (0.2096 vs. 0.2571, <strong>0.82× ± 0.04×</strong>) because unconstrained ReLU(z) activations emit spurious positive evidence on unseen protocols.
          </p>
          <p>
            <strong>E. Factorial Sweep (Table V):</strong> Across flat vs. 4-epoch warmup schedules and λ ∈ &#123;0.3, 0.5, 0.8, 1.0&#125;, warmup λ = 1.0 reaches 94.90% accuracy, yet all single-distribution schedules retain OOD/ID ratios &lt; 1.0×.
          </p>
          <p>
            <strong>F. Restoring Zero-Day Elevation (Table VI):</strong> Across 16 novel transport protocols (N = 400), Outlier Exposure (Method B) elevates u_OOD to <strong>0.8125 (3.56×)</strong> and Cosine-Normalized EDL (Method D) achieves <strong>0.8742 (3.80×)</strong> with zero auxiliary data.
          </p>
        </div>
      </div>
    );
  }

  if (page === 4) {
    return (
      <div style={ieeeFont} className="text-slate-900 grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] leading-[1.42] text-justify">
        <div className="space-y-2">
          <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">V. Production &amp; Active Learning</h4>
          <p>
            In PhishShield-X, QR uploads route to M3 (ECE = 0.0236) and standalone URLs route to a 34-feature Random Forest + live OSINT pipeline. Incoming samples are triaged into three poison-resilient tiers:
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[10px]">
            <li><strong>Tier 1 (Malicious):</strong> Model &gt; 0.74 AND external confirm (VirusTotal ≥ 1, GSB = True, or domain ≤ 48h with harvesting / DDNS).</li>
            <li><strong>Tier 2 (Firewall):</strong> Suspicious (0.40–0.74), model disagreement, or novel zero-day → quarantined for sandbox/human review.</li>
            <li><strong>Tier 3 (Benign):</strong> Strictly external verification (WHOIS d ≥ 180d, valid CA, clean intel) with zero ML score dependency.</li>
          </ul>
        </div>

        <div className="space-y-2">
          <h4 className="text-center font-bold tracking-wider uppercase text-[10px]">V.A Discussion &amp; Trust Decay</h4>
          <p>
            In production traffic, benign QR codes routinely embed central brand logos under Error Correction Level H (e.g., Chrome dinosaur QR). Treating logo masking as an unconditional anomaly causes severe false positives; PhishShield-X governs both URL and QR channels with identical multi-source OSINT consensus.
          </p>
          <p>
            To eliminate discrete threshold cliff artifacts, PhishShield-X applies continuous logarithmic trust progression:
          </p>
          <div className="font-mono text-[9.5px] bg-slate-100 border border-black/10 rounded p-2 text-center">
            T(d) = Δ_max · ln(1 + d) / ln(1 + D_mature)   (11)
          </div>
          <p className="text-[10px]">
            where Δ_max = 0.45 and D_mature = 365 days. Emerging benign domains receive graduated friction rather than flooding Tier 2 review.
          </p>
        </div>
      </div>
    );
  }

  // Page 5: Open Science, Conclusion & Full IEEE References [1-22]
  return (
    <div style={ieeeFont} className="text-slate-900 space-y-2.5 text-[10px] leading-[1.36] text-justify">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-b border-black/15 pb-2.5">
        <div className="min-w-0">
          <h4 className="font-bold uppercase text-[9.5px] text-left mb-1">VI. Open Science &amp; Reproducibility</h4>
          <p className="break-words">
            Source code, pre-trained weights, and pipelines are available under MIT License at{' '}
            <span className="font-mono break-all">github.com/yashsinghal1234/PhishShield-X</span>{' '}
            (SHA-256: <span className="font-mono">47805d24...</span> ID, <span className="font-mono">fd910541...</span> Zero-Day).
          </p>
        </div>
        <div className="min-w-0">
          <h4 className="font-bold uppercase text-[9.5px] text-left mb-1">VII. Conclusion</h4>
          <p>
            Multimodal early fusion achieves 94.41% accuracy and &gt; 91.8% cross-dataset transferability. While M3 Softmax gives optimal calibration (ECE = 0.0236), Outlier Exposure and Cosine-Normalized EDL are essential for robust zero-day uncertainty (&gt; 3.5×).
          </p>
        </div>
      </div>

      <h4 className="text-center font-bold tracking-wider uppercase text-[9.5px]">References [1–22]</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-0.5 text-[8.3px] leading-[1.28] text-slate-700">
        <p>[1] F. Trad &amp; A. Chehab, &ldquo;Detecting Quishing Attacks with ML,&rdquo; arXiv:2505.03451, 2025.</p>
        <p>[12] D. Sahoo et al., &ldquo;Malicious URL detection: A survey,&rdquo; arXiv:1701.07179, 2017.</p>
        <p>[2] M. Şensoy et al., &ldquo;Evidential deep learning,&rdquo; NeurIPS 31, 2018.</p>
        <p>[13] C. Guo et al., &ldquo;On calibration of modern neural networks,&rdquo; ICML, 2017.</p>
        <p>[3] CIC, &ldquo;CIC-Trap4Phish 2025 Multimodal Benchmark,&rdquo; UNB, 2025.</p>
        <p>[14] A. Malinin &amp; M. Gales, &ldquo;Prior networks,&rdquo; NeurIPS 31, 2018.</p>
        <p>[4] S. Galadima, &ldquo;1000 Malicious &amp; Benign QR Codes,&rdquo; Mendeley Data, 2025.</p>
        <p>[15] B. Charpentier et al., &ldquo;Posterior Network,&rdquo; NeurIPS 33, 2020.</p>
        <p>[5] K. Krombholz et al., &ldquo;QR code security survey,&rdquo; HCI Int., 2014.</p>
        <p>[16] D. Hendrycks et al., &ldquo;Deep anomaly detection with Outlier Exposure,&rdquo; ICLR, 2019.</p>
        <p>[6] T. Vidas et al., &ldquo;QRishing susceptibility,&rdquo; FC Workshops, 2013.</p>
        <p>[17] W. Bao et al., &ldquo;EDL for open set action recognition,&rdquo; ICCV, 2021.</p>
        <p>[7] G. Amoah &amp; J. Hayfron-Acquah, &ldquo;Mitigating quishing,&rdquo; IJCA, 2022.</p>
        <p>[18] D. Ulmer et al., &ldquo;Prior &amp; posterior networks survey,&rdquo; TMLR, 2023.</p>
        <p>[8] A. Agrawal et al., &ldquo;QR watermarking &amp; visual crypto,&rdquo; IEEE ANTS, 2021.</p>
        <p>[19] B. Biggio et al., &ldquo;Poisoning attacks against SVMs,&rdquo; ICML, 2012.</p>
        <p>[9] Y. Lin et al., &ldquo;Phishpedia,&rdquo; USENIX Security, 2021.</p>
        <p>[20] N. Carlini et al., &ldquo;Poisoning web-scale datasets,&rdquo; IEEE S&amp;P, 2024.</p>
        <p>[10] S. Abdelnabi et al., &ldquo;VisualPhishNet,&rdquo; ACM CCS, 2020.</p>
        <p>[21] A. Ratner et al., &ldquo;Snorkel weak supervision,&rdquo; PVLDB, 2017.</p>
        <p>[11] R. Liu et al., &ldquo;PhishIntention,&rdquo; IEEE TIFS, 2024.</p>
        <p>[22] FBI Cyber Division, &ldquo;Malicious QR codes alert I-011822-PSA,&rdquo; 2022.</p>
      </div>
    </div>
  );
}
