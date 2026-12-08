import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArchitectureDiagramSheet,
  BenchmarkChartAndTableSheet,
  FamilyUncertaintySheet,
  MultiSeedAndFactorialSheet,
} from '../components/DossierVisuals';
import ResearchPaperPages from '../components/ResearchPaperPages';
import {
  ExternalLink,
  Copy,
  Check,
  Terminal,
  FileText,
  ShieldAlert,
  Cpu,
  Globe,
  QrCode,
  Layers,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Grid
} from 'lucide-react';

export default function Documentation() {
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const validTabs = ['edl', 'quishing', 'lexical', 'api', 'paper'];
  const [activeTab, setActiveTab] = useState(
    validTabs.includes(tabParam) ? tabParam : 'edl'
  ); // 'edl' | 'quishing' | 'lexical' | 'api' | 'paper'

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam);
      setCurrentPage(1);
    }
  }, [tabParam]);
  const [currentPage, setCurrentPage] = useState(1); // 1 to maxPages
  const [mobileSelectedDoc, setMobileSelectedDoc] = useState(null); // null = mobile index, string = open stamp doc
  const [isMobileView, setIsMobileView] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [isFlipping, setIsFlipping] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobileView(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const [sheetOrder, setSheetOrder] = useState(['main', 'excerpt', 'receipt']); // stacking order (last is top)
  const [positions, setPositions] = useState({
    main: { x: 0, y: 0 },
    excerpt: { x: 0, y: 0 },
    receipt: { x: 0, y: 0 },
  });
  const [draggingSheet, setDraggingSheet] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);

  // Maximum pages per dossier file tab
  const tabMaxPages = {
    edl: 4,
    quishing: 3,
    lexical: 3,
    api: 3,
    paper: 5
  };

  const maxPages = tabMaxPages[activeTab] || 3;
  const showPage = (tab, page) => activeTab === tab && currentPage === page;

  const [mobileStampIndex, setMobileStampIndex] = useState(1);

  const getVisualForPage = (tab, page) => {
    if ((tab === 'paper' && page === 1) || (tab === 'edl' && page === 2)) {
      return { visual: 'architecture', title: 'Multimodal System Architecture' };
    }
    if ((tab === 'paper' && page === 2) || (tab === 'edl' && page === 4)) {
      return { visual: 'benchmark', title: 'Ablation Ladder & Generalization' };
    }
    if ((tab === 'paper' && page === 3) || (tab === 'quishing' && page === 2)) {
      return { visual: 'family', title: 'Attack-Family Uncertainty & Calibration' };
    }
    if (tab === 'paper' && page === 4) {
      return { visual: 'multiseed', title: 'Multi-Seed Stability & Factorial Study' };
    }
    return null;
  };

  useEffect(() => {
    setMobileStampIndex(1);
  }, [activeTab, mobileSelectedDoc]);

  const swipeRef = useRef({ startX: 0, startY: 0, active: false, lockedHorizontal: false });
  const swipeTimerRef = useRef(null);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [swipePhase, setSwipePhase] = useState('idle'); // 'idle' | 'dragging' | 'exiting' | 'entering'

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    };
  }, []);

  const triggerStampSwipe = (direction) => {
    if (swipePhase === 'exiting') return;
    const totalStamps = mobileStamps.length;
    if (totalStamps <= 1) {
      setSwipePhase('idle');
      setSwipeOffsetX(0);
      return;
    }
    if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);

    setSwipePhase('exiting');
    setSwipeOffsetX(direction * 420);

    swipeTimerRef.current = setTimeout(() => {
      const nextIdx =
        direction < 0
          ? mobileStampIndex < totalStamps
            ? mobileStampIndex + 1
            : 1
          : mobileStampIndex > 1
            ? mobileStampIndex - 1
            : totalStamps;
      setMobileStampIndex(nextIdx);
      const nextStamp = mobileStamps[nextIdx - 1];
      if (nextStamp) {
        setCurrentPage(nextStamp.page);
      }
      setSwipePhase('entering');
      setSwipeOffsetX(0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setSwipePhase('idle');
        });
      });
    }, 230);
  };

  const handleStampTouchStart = (e) => {
    if (!isMobileView || swipePhase === 'exiting' || !e.touches || e.touches.length === 0) return;
    swipeRef.current = {
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
      active: true,
      lockedHorizontal: false,
    };
  };

  const handleStampTouchMove = (e) => {
    if (!isMobileView || !swipeRef.current.active || swipePhase === 'exiting' || !e.touches || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - swipeRef.current.startX;
    const dy = e.touches[0].clientY - swipeRef.current.startY;
    if (!swipeRef.current.lockedHorizontal) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        swipeRef.current.lockedHorizontal = true;
      } else {
        return;
      }
    }
    setSwipePhase('dragging');
    setSwipeOffsetX(dx);
  };

  const handleStampTouchEnd = () => {
    if (!isMobileView || !swipeRef.current.active) return;
    const wasHorizontal = swipeRef.current.lockedHorizontal;
    swipeRef.current.active = false;
    swipeRef.current.lockedHorizontal = false;
    if (!wasHorizontal) return;

    if (Math.abs(swipeOffsetX) > 65 && maxPages > 1) {
      triggerStampSwipe(swipeOffsetX < 0 ? -1 : 1);
    } else {
      setSwipePhase('idle');
      setSwipeOffsetX(0);
    }
  };

  // Determine if the active tab/page has an attached diagram, chart, or table for the left flap
  const leftVisual =
    (activeTab === 'paper' && currentPage === 1) || (activeTab === 'edl' && currentPage === 2)
      ? 'architecture'
      : (activeTab === 'paper' && currentPage === 2) || (activeTab === 'edl' && currentPage === 4)
        ? 'benchmark'
        : (activeTab === 'paper' && currentPage === 3) || (activeTab === 'quishing' && currentPage === 2)
          ? 'family'
          : activeTab === 'paper' && currentPage === 4
            ? 'multiseed'
            : null;

  const changePage = (pageNum) => {
    if (pageNum === currentPage || pageNum < 1 || pageNum > maxPages) return;
    setIsFlipping(true);
    setTimeout(() => {
      setCurrentPage(pageNum);
      setIsFlipping(false);
    }, 150);
  };

  const dragRef = useRef({
    sheetId: null,
    startX: 0,
    startY: 0,
    initX: 0,
    initY: 0,
    hasMoved: false,
  });

  const bringToFront = (sheetId) => {
    setSheetOrder((prev) => {
      const next = prev.filter((id) => id !== sheetId);
      next.push(sheetId);
      return next;
    });
  };

  const getZIndex = (sheetId) => {
    const idx = sheetOrder.indexOf(sheetId);
    return idx === -1 ? 20 : 20 + idx * 10;
  };

  const handleMouseDown = (sheetId, e) => {
    // Don't initiate drag if clicking buttons, links, or code blocks
    if (e.target.closest('button') || e.target.closest('a') || e.target.closest('pre')) {
      return;
    }
    bringToFront(sheetId);
    dragRef.current = {
      sheetId,
      startX: e.clientX,
      startY: e.clientY,
      initX: positions[sheetId]?.x || 0,
      initY: positions[sheetId]?.y || 0,
      hasMoved: false,
    };
    setDraggingSheet(sheetId);
  };

  const handleTouchStart = (sheetId, e) => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      return;
    }
    if (e.target.closest('button') || e.target.closest('a') || e.target.closest('pre')) {
      return;
    }
    if (!e.touches || e.touches.length === 0) return;
    bringToFront(sheetId);
    const touch = e.touches[0];
    dragRef.current = {
      sheetId,
      startX: touch.clientX,
      startY: touch.clientY,
      initX: positions[sheetId]?.x || 0,
      initY: positions[sheetId]?.y || 0,
      hasMoved: false,
    };
    setDraggingSheet(sheetId);
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!dragRef.current.sheetId) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragRef.current.hasMoved = true;
      }
      const { sheetId, initX, initY } = dragRef.current;
      setPositions((prev) => ({
        ...prev,
        [sheetId]: { x: initX + dx, y: initY + dy },
      }));
    };

    const handleTouchMove = (e) => {
      if (!dragRef.current.sheetId || !e.touches || e.touches.length === 0) return;
      const touch = e.touches[0];
      const dx = touch.clientX - dragRef.current.startX;
      const dy = touch.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragRef.current.hasMoved = true;
      }
      const { sheetId, initX, initY } = dragRef.current;
      setPositions((prev) => ({
        ...prev,
        [sheetId]: { x: initX + dx, y: initY + dy },
      }));
    };

    const handleEnd = () => {
      dragRef.current.sheetId = null;
      setDraggingSheet(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, []);

  const resetPositions = () => {
    setPositions({
      main: { x: 0, y: 0 },
      excerpt: { x: 0, y: 0 },
      receipt: { x: 0, y: 0 },
    });
  };

  const copySnippet = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Archival dossier tabs matching reference artwork side tabs
  const dossierTabs = [
    {
      id: 'edl',
      letter: 'a',
      label: 'Evidential Core',
      fileNo: 'File #01',
      color: 'bg-[#E11D48]', // Crimson/Coral Tab
      hoverColor: 'hover:bg-[#BE123C]',
      category: 'Mathematical Foundations',
      pages: [
        'Evidential Deep Learning',
        'Dynamic Routing & Detonation',
        'Bayes Loss & Regularization',
        'Empirical Calibration Benchmarks',
      ],
    },
    {
      id: 'quishing',
      letter: 'b',
      label: 'QuishNet-v2 Matrix',
      fileNo: 'File #02',
      color: 'bg-[#1D4ED8]', // Cobalt Blue Tab
      hoverColor: 'hover:bg-[#1E40AF]',
      category: 'Vision Decoders',
      pages: [
        'Symbology Ingestion Pipeline',
        'ViT Patch Attention & Decal Tampering',
        'Multi-Hop Redirect Unfolding & Fusion',
      ],
    },
    {
      id: 'lexical',
      letter: 'c',
      label: 'Lexical Ingestion',
      fileNo: 'File #03',
      color: 'bg-[#0D9488]', // Teal Tab
      hoverColor: 'hover:bg-[#0F766E]',
      category: '34-Dim OSINT',
      pages: [
        '34-Dim Lexical Acoustics & Entropy',
        'Infrastructure & ASN Profiling',
        'Cryptographic TLS & Homoglyph Defense',
      ],
    },
    {
      id: 'api',
      letter: 'd',
      label: 'Telemetry & Endpoints',
      fileNo: 'File #04',
      color: 'bg-[#4F46E5]', // Indigo Tab
      hoverColor: 'hover:bg-[#4338CA]',
      category: 'Client Schemas',
      pages: [
        'URL Threat Detection API',
        'Multimodal Barcode & Email Endpoints',
        'Headless Detonation & Telemetry Streaming',
      ],
    },
    {
      id: 'paper',
      letter: 'e',
      label: 'Research Paper',
      fileNo: 'File #05',
      color: 'bg-[#0284C7]', // Sky Blue Tab
      hoverColor: 'hover:bg-[#0369A1]',
      category: 'Quish-EDL Paper & Figures',
      pages: [
        'Quish-EDL: Multimodal Visual-Lexical Architecture',
        'Theoretical Formulation & Cross-Dataset Results',
        'Empirical Calibration & Zero-Day Evidence Leakage',
        'Production 3-Tier Active Learning & Trust Decay',
        'Open Science, Conclusion & IEEE References',
      ],
    }
  ];

  const activeTabObj = dossierTabs.find((t) => t.id === activeTab) || dossierTabs[0];
  const activePageTitle = activeTabObj.pages[currentPage - 1] || activeTabObj.pages[0];

  // Mobile stamp deck: each text page plus a separate stamp for any page with graphs/diagrams/tables
  const mobileStamps = [];
  for (let p = 1; p <= maxPages; p++) {
    mobileStamps.push({
      type: 'text',
      page: p,
      title: activeTabObj.pages[p - 1] || activeTabObj.pages[0],
      visual: null,
    });
    const visualInfo = getVisualForPage(activeTab, p);
    if (visualInfo) {
      mobileStamps.push({
        type: 'visual',
        page: p,
        title: visualInfo.title,
        visual: visualInfo.visual,
      });
    }
  }
  const safeMobileStampIndex = Math.min(mobileStampIndex, mobileStamps.length || 1);
  const activeMobileStamp = mobileStamps[safeMobileStampIndex - 1] || mobileStamps[0];
  const isMobileVisualStamp = isMobileView && activeMobileStamp?.type === 'visual';

  return (
    <div className="lg:min-h-screen bg-transparent lg:bg-[#07090E] text-white font-['Plus_Jakarta_Sans'] -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 sm:py-6 lg:py-10 select-none">
      <style>{`
        @media (max-width: 1023px) {
          .stamp-edge-top {
            background-image: radial-gradient(circle at 10px 0px, transparent 6px, #EAEAE6 6.5px);
            background-size: 20px 10px;
            background-repeat: repeat-x;
          }
          .stamp-edge-bottom {
            background-image: radial-gradient(circle at 10px 10px, transparent 6px, #EAEAE6 6.5px);
            background-size: 20px 10px;
            background-repeat: repeat-x;
          }
          .stamp-edge-left {
            background-image: radial-gradient(circle at 0px 10px, transparent 6px, #EAEAE6 6.5px);
            background-size: 10px 20px;
            background-repeat: repeat-y;
          }
          .stamp-edge-right {
            background-image: radial-gradient(circle at 10px 10px, transparent 6px, #EAEAE6 6.5px);
            background-size: 10px 20px;
            background-repeat: repeat-y;
          }
          /* Swiss Editorial Case-Study Typography & Sky-Blue Highlight Boxes (Mobile Stamp Only) */
          .mobile-editorial-stamp {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            color: #1F2937;
          }
          .mobile-editorial-stamp p,
          .mobile-editorial-stamp .font-serif,
          .mobile-editorial-stamp .italic {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
            font-style: normal !important;
            font-size: 12.5px !important;
            line-height: 1.55 !important;
            color: #27272A !important;
          }
          .mobile-editorial-stamp > div:first-child {
            border-left: none !important;
            padding-left: 0 !important;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
          }
          .mobile-editorial-stamp .rounded-lg.border,
          .mobile-editorial-stamp .rounded-xl.border,
          .mobile-editorial-stamp .rounded-md.border,
          .mobile-editorial-stamp .bg-slate-900,
          .mobile-editorial-stamp .bg-slate-950,
          .mobile-editorial-stamp .bg-slate-800 {
            background-color: #9BD4EC !important;
            border: none !important;
            border-radius: 6px !important;
            padding: 14px !important;
            box-shadow: none !important;
            color: #0F172A !important;
          }
          .mobile-editorial-stamp .bg-slate-900 .text-emerald-400,
          .mobile-editorial-stamp .bg-slate-900 .text-blue-400,
          .mobile-editorial-stamp .bg-slate-900 .text-cyan-400,
          .mobile-editorial-stamp .bg-slate-900 .text-white,
          .mobile-editorial-stamp .bg-slate-900 .text-slate-200,
          .mobile-editorial-stamp .bg-slate-900 .text-slate-300,
          .mobile-editorial-stamp .bg-slate-950 .text-emerald-400,
          .mobile-editorial-stamp .bg-slate-950 .text-white,
          .mobile-editorial-stamp .bg-slate-800 .text-white {
            color: #0F172A !important;
          }
          .mobile-editorial-stamp .bg-slate-900 .text-slate-400,
          .mobile-editorial-stamp .bg-slate-950 .text-slate-400 {
            color: #334155 !important;
          }
          .mobile-editorial-stamp .rounded-lg.border > div:first-child,
          .mobile-editorial-stamp .rounded-xl.border > div:first-child {
            border-bottom-color: rgba(15, 23, 42, 0.14) !important;
            color: #0F172A !important;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
            letter-spacing: 0.08em !important;
            font-weight: 600 !important;
          }
          .mobile-editorial-stamp .rounded-lg.border .rounded,
          .mobile-editorial-stamp .rounded-xl.border .rounded {
            background-color: rgba(255, 255, 255, 0.42) !important;
            border: none !important;
            border-radius: 4px !important;
          }
          .mobile-editorial-stamp pre {
            background-color: #9BD4EC !important;
            color: #0F172A !important;
            border: none !important;
            border-radius: 6px !important;
          }
          /* Embedded Visual Sheets (Graphs, Diagrams, Tables) inside Mobile Stamp */
          .mobile-editorial-visual > div {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            border-radius: 0 !important;
            min-height: 0 !important;
          }
          .mobile-editorial-visual h2,
          .mobile-editorial-visual h3,
          .mobile-editorial-visual h4,
          .mobile-editorial-visual .font-serif,
          .mobile-editorial-visual .italic {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
            font-style: normal !important;
          }
          .mobile-editorial-visual h3 {
            font-weight: 300 !important;
            font-size: 20px !important;
            line-height: 1.2 !important;
            letter-spacing: -0.02em !important;
            color: #141414 !important;
          }
          .mobile-editorial-visual .font-mono {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
          }
          .mobile-editorial-visual .rounded-xl.border,
          .mobile-editorial-visual .rounded-lg.border,
          .mobile-editorial-visual .rounded-2xl.border {
            background-color: transparent !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
            color: #0F172A !important;
          }
          .mobile-editorial-visual table {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
            border-radius: 8px !important;
            overflow: hidden !important;
            background-color: #FFFFFF !important;
          }
          .mobile-editorial-visual tbody tr {
            background-color: #FFFFFF !important;
            border-color: rgba(15, 23, 42, 0.08) !important;
          }
          .mobile-editorial-visual tbody tr:nth-child(even) {
            background-color: #F8FAFC !important;
          }
        }
      `}</style>

      {/* =========================================================================
          MOBILE VIEW (< lg) STEP 1: AGENDA / INDEX LIST (Exact Reference Poster Style)
          ========================================================================= */}
      {mobileSelectedDoc === null && (
        <div className="lg:hidden max-w-md mx-auto pb-2">
          <h1 className="text-center font-black text-2xl tracking-tight uppercase text-white mb-4">
            ARCHITECTURE <span className="text-[#B6F400]">“SPEC”</span>
          </h1>

          {/* Interlocking Angled Bands (Matching Poster Reference) */}
          <div className="flex flex-col">
            {/* BAND 1: Dark Box + Lime Accent */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('edl');
                setCurrentPage(1);
                setMobileSelectedDoc('edl');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="relative z-10 w-full text-left bg-transparent text-white border-t border-x border-white/40 px-3.5 pt-4 pb-6 flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="w-[88px] shrink-0">
                <div className="font-black text-[13px] leading-tight uppercase tracking-tight text-white whitespace-nowrap">
                  EVIDENTIAL
                </div>
                <div className="text-[8px] text-white/70 mt-0.5 leading-tight">Dirichlet Core</div>
              </div>
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <span className="text-5xl font-black leading-[0.85] text-white">1</span>
                <div className="min-w-0">
                  <div className="font-black text-xs uppercase leading-tight text-white">
                    EVIDENTIAL DEEP LEARNING
                  </div>
                  <div className="text-[9px] font-bold italic text-[#B6F400] mt-0.5">
                    File #01 · 4 Pages
                  </div>
                  <div className="text-[9px] text-white/80 mt-0.5 leading-snug">
                    • Bayes loss &amp; uncertainty gate<br />
                    • Calibration benchmarks
                  </div>
                </div>
              </div>
            </button>

            {/* BAND 2: Lime Green Angled Trapezoid */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('quishing');
                setCurrentPage(1);
                setMobileSelectedDoc('quishing');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{ clipPath: 'polygon(0 8%, 100% 0%, 100% 100%, 0 92%)' }}
              className="relative z-20 -mt-3 w-full text-left bg-[#C4F82A] text-[#07090E] px-3.5 py-6 flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <span className="text-5xl font-black leading-[0.85] text-[#07090E]">2</span>
                <div className="min-w-0">
                  <div className="font-black text-xs uppercase leading-tight text-[#07090E]">
                    QUISHNET-V2 MATRIX
                  </div>
                  <div className="text-[9px] font-bold italic text-[#0047FF] mt-0.5">
                    File #02 · 3 Pages
                  </div>
                  <div className="text-[9px] text-[#07090E]/85 mt-0.5 leading-snug">
                    • ViT patch attention &amp; QR matrix<br />
                    • Redirect chain unfolding
                  </div>
                </div>
              </div>
              <div className="w-[88px] shrink-0 text-right">
                <div className="font-black text-[13px] leading-tight uppercase tracking-tight text-[#07090E] whitespace-nowrap">
                  QUISHNET
                </div>
                <div className="text-[8px] text-[#07090E]/75 mt-0.5 leading-tight">Vision Matrix</div>
              </div>
            </button>

            {/* BAND 3: Crisp White Angled Band with Electric Blue Border */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('lexical');
                setCurrentPage(1);
                setMobileSelectedDoc('lexical');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{ clipPath: 'polygon(0 0%, 100% 8%, 100% 92%, 0 100%)' }}
              className="relative z-10 -mt-3 w-full text-left bg-[#F4F4F0] text-[#07090E] border-y-4 border-[#0047FF] px-3.5 py-6 flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="w-[88px] shrink-0">
                <div className="font-black text-[13px] leading-tight uppercase tracking-tight text-[#07090E] whitespace-nowrap">
                  LEXICAL
                </div>
                <div className="text-[8px] text-slate-600 mt-0.5 leading-tight">34-Dim OSINT</div>
              </div>
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <span className="text-5xl font-black leading-[0.85] text-[#07090E]">3</span>
                <div className="min-w-0">
                  <div className="font-black text-xs uppercase leading-tight text-[#07090E]">
                    LEXICAL INGESTION
                  </div>
                  <div className="text-[9px] font-bold italic text-[#0047FF] mt-0.5">
                    File #03 · 3 Pages
                  </div>
                  <div className="text-[9px] text-slate-700 mt-0.5 leading-snug">
                    • Entropy &amp; ASN profiling<br />
                    • TLS &amp; homoglyph defense
                  </div>
                </div>
              </div>
            </button>

            {/* BAND 4: Electric Blue Angled Band */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('api');
                setCurrentPage(1);
                setMobileSelectedDoc('api');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{ clipPath: 'polygon(0 8%, 100% 0%, 100% 100%, 0 94%)' }}
              className="relative z-20 -mt-3 w-full text-left bg-[#0047FF] text-white px-3.5 py-6 flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <span className="text-5xl font-black leading-[0.85] text-white">4</span>
                <div className="min-w-0">
                  <div className="font-black text-xs uppercase leading-tight text-white">
                    TELEMETRY &amp; ENDPOINTS
                  </div>
                  <div className="text-[9px] font-bold italic text-[#C4F82A] mt-0.5">
                    File #04 · 3 Pages
                  </div>
                  <div className="text-[9px] text-white/90 mt-0.5 leading-snug">
                    • URL, QR &amp; Email schemas<br />
                    • Headless detonation API
                  </div>
                </div>
              </div>
              <div className="w-[88px] shrink-0 text-right">
                <div className="font-black text-[13px] leading-tight uppercase tracking-tight text-white whitespace-nowrap">
                  TELEMETRY
                </div>
                <div className="text-[8px] text-white/80 mt-0.5 leading-tight">Client APIs</div>
              </div>
            </button>

            {/* BAND 5: Dark Research Paper Band */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('paper');
                setCurrentPage(1);
                setMobileSelectedDoc('paper');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="relative z-10 -mt-2 w-full text-left bg-transparent text-white border border-white/25 px-3.5 py-5 flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="w-[88px] shrink-0">
                <div className="font-black text-[13px] leading-tight uppercase tracking-tight text-[#38BDF8] whitespace-nowrap">
                  QUISH PAPER
                </div>
                <div className="text-[8px] text-white/70 mt-0.5 leading-tight">IEEE Spec</div>
              </div>
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <span className="text-5xl font-black leading-[0.85] text-[#38BDF8]">5</span>
                <div className="min-w-0">
                  <div className="font-black text-xs uppercase leading-tight text-white">
                    RESEARCH PAPER &amp; FIGURES
                  </div>
                  <div className="text-[9px] font-bold italic text-[#C4F82A] mt-0.5">
                    File #05 · 5 Pages
                  </div>
                  <div className="text-[9px] text-white/80 mt-0.5 leading-snug">
                    • Quish-EDL benchmarks &amp; graphs<br />
                    • Active learning &amp; references
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          DESKTOP HERO TITLE & METADATA (Fragment 17B / System Architecture)
          ========================================================================= */}
      <div className="hidden lg:block max-w-7xl mx-auto mb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="font-mono text-xs text-white/40 tracking-wider block">
              Unindexed Materials / Recovered Entries / Fragment 17B
            </span>
            <h1 className="font-['Instrument_Serif'] text-6xl sm:text-7xl md:text-8xl tracking-tight text-white font-normal leading-none">
              Fragment 17B
            </h1>
          </div>
        </div>
      </div>

      {/* =========================================================================
          THE BLUE ARCHIVAL DOSSIER CENTERPIECE (TWO-PAGE FOLDER STYLE ON DESKTOP)
          Mobile (< lg): Clean modern docs layout with horizontal tabs + stacked specs & graphs
          ========================================================================= */}
      {/* =========================================================================
          DESKTOP ARCHIVAL FOLDER (lg+) + MOBILE STAMP READER (< lg when doc selected)
          ========================================================================= */}
      <div className={`max-w-[1520px] mx-auto relative pb-4 lg:pb-20 pr-0 lg:pr-16 ${mobileSelectedDoc === null ? 'hidden lg:block' : 'block'}`}>

        {/* Mobile Back Bar (< lg) */}
        <div className="lg:hidden flex items-center justify-between gap-3 mb-3">
          <button
            type="button"
            onClick={() => setMobileSelectedDoc(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ChevronLeft size={14} className="shrink-0" />
            <span>ALL DOCS</span>
          </button>
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#38BDF8] text-right truncate min-w-0">
            {activeTabObj.fileNo} // {activeTabObj.category}
          </span>
        </div>

        {/* Main Container: Blue Wave Backdrop + Perforated Stamp on mobile, Blue Archival Folder on desktop (lg+) */}
        <div className="relative rounded-2xl bg-[#0014CC] p-4 sm:p-6 lg:rounded-[36px] lg:bg-[#1053F3] lg:p-9 shadow-2xl lg:min-h-[820px] border border-blue-400/25 overflow-hidden lg:overflow-visible">
          {/* Mobile Royal-Blue Abstract Ribbon Wave Backdrop (matching stamp reference) */}
          <svg
            viewBox="0 0 400 700"
            preserveAspectRatio="none"
            className="lg:hidden absolute inset-0 w-full h-full pointer-events-none z-0 opacity-80"
          >
            <rect width="400" height="700" fill="#0412B8" />
            <path d="M-40 90 C 90 10, 210 170, 440 70 L 440 220 C 210 310, 80 150, -40 240 Z" fill="#1928F5" opacity="0.55" />
            <path d="M-40 260 C 120 180, 250 340, 440 240 L 440 420 C 240 500, 110 340, -40 430 Z" fill="#0A0E6E" opacity="0.6" />
            <path d="M-40 450 C 100 370, 260 530, 440 430 L 440 620 C 250 700, 100 540, -40 640 Z" fill="#2319E8" opacity="0.5" />
          </svg>

          {/* Mobile Top Organization Crest Header + Stamp Stack Controls */}
          <div className="lg:hidden relative z-10 flex items-center justify-between gap-2 pb-3 pt-1">
            <div className="flex items-center gap-2">
              <img
                src="/shadowlens-logo.png"
                alt="ShadowLens"
                className="w-6 h-6 rounded-full bg-white/10 p-0.5 object-contain border border-white/25"
              />
              <div className="text-[8.5px] font-bold tracking-wider uppercase text-white leading-tight">
                <div>SHADOWLENS</div>
                <div className="text-white/75 font-medium">SWIPE STAMPS ({safeMobileStampIndex}/{mobileStamps.length})</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerStampSwipe(1)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                aria-label="Previous Stamp"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => triggerStampSwipe(-1)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                aria-label="Next Stamp"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Subtle archival linen texture overlay (desktop folder only) */}
          <div className="hidden lg:block absolute inset-0 opacity-10 bg-[radial-gradient(#FFFFFF_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none rounded-[36px]" />

          {/* Center Folder Crease / Spine (3D depth fold between Left & Right flaps) */}
          <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-8 -translate-x-1/2 pointer-events-none z-10">
            <div className="w-full h-full bg-gradient-to-r from-black/25 via-black/40 to-black/15 shadow-inner" />
            <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-white/20 -translate-x-1/2" />
          </div>

          {/* -------------------------------------------------------------------
              SIDE FILE TABS (Sticking outwards past the right edge of the folder - DESKTOP ONLY)
              ------------------------------------------------------------------- */}
          <div className="hidden lg:flex absolute -right-10 sm:-right-11 top-12 sm:top-18 flex-col gap-3 z-30">
            {dossierTabs.map((tab) => {
              const isCurrent = activeTab === tab.id;
              return (
                <div key={tab.id} className="relative group">
                  <button
                    onClick={() => {
                      setActiveTab(tab.id);
                      setCurrentPage(1);
                      bringToFront('main');
                    }}
                    className={`relative flex items-center justify-center py-4 px-1.5 rounded-r-xl text-white font-sans uppercase tracking-wider shadow-2xl cursor-pointer ${tab.color} ${tab.hoverColor} ${isCurrent
                      ? 'w-10 sm:w-11 translate-x-1 ring-2 ring-white/60 font-bold opacity-100 shadow-blue-950/60'
                      : 'w-9 sm:w-10 opacity-85 hover:opacity-100'
                      }`}
                    style={{ writingMode: 'vertical-rl' }}
                  >
                    <span className="text-[10.5px] font-medium tracking-wide whitespace-nowrap">
                      {tab.label}
                    </span>
                  </button>

                  {/* Hover Info Tooltip */}
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 absolute right-full top-1/2 -translate-y-1/2 mr-3 w-52 rounded-xl bg-[#0D0D0D]/95 border border-white/15 px-3.5 py-2.5 shadow-2xl backdrop-blur-md z-50">
                    <div className="text-xs font-bold text-white leading-snug">
                      {tab.label}
                    </div>
                    <div className="text-[11px] font-mono text-[#93C5FD] mt-0.5">
                      {tab.category}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* -------------------------------------------------------------------
              TWO-PAGE SPREAD GRID (Left: Small Artifacts / Right: Main Page)
              ------------------------------------------------------------------- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 relative z-20 items-stretch">

            {/* =================================================================
                LEFT FLAP (DESKTOP ONLY)
                Mobile renders leftVisual directly inside the stamp card below.
                ================================================================= */}
            <div className="hidden lg:flex flex-col justify-between gap-6 relative lg:min-h-[680px]">
              {leftVisual === 'architecture' ? (
                <ArchitectureDiagramSheet />
              ) : leftVisual === 'benchmark' ? (
                <BenchmarkChartAndTableSheet />
              ) : leftVisual === 'family' ? (
                <FamilyUncertaintySheet />
              ) : leftVisual === 'multiseed' ? (
                <MultiSeedAndFactorialSheet />
              ) : (
                <>
                  {/* SHEET 2: PINK EXCERPT SHEET ("Excerpt A" / Threat Bulletin) */}
                  <div
                    onMouseDown={(e) => handleMouseDown('excerpt', e)}
                    onTouchStart={(e) => handleTouchStart('excerpt', e)}
                    onClick={() => bringToFront('excerpt')}
                    style={{
                      transform: `translate3d(${positions.excerpt.x}px, ${positions.excerpt.y}px, 0)`,
                      zIndex: getZIndex('excerpt'),
                      touchAction: 'none'
                    }}
                    className={`relative w-full rounded-xl sm:rounded-2xl bg-[#F8A5B2] text-slate-900 p-6 sm:p-7 shadow-2xl border border-black/15 cursor-grab active:cursor-grabbing select-none ${draggingSheet === 'excerpt'
                      ? 'transition-none ring-4 ring-black/15 shadow-2xl'
                      : 'transition-transform duration-200 hover:-translate-y-1'
                      }`}
                  >
                    {/* Boxed stamp on pink sheet */}
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-black/15">
                      <div>
                        <span className="font-mono text-[9px] uppercase tracking-widest text-slate-700 block">
                          SECURITY ADVISORY // CRITICAL BULLETIN
                        </span>
                        <h3 className="font-['Instrument_Serif'] italic text-2xl sm:text-3xl text-slate-900">
                          Adversarial Zero-Day Intercept
                        </h3>
                      </div>
                      <div className="border border-black/30 px-2 py-0.5 rounded font-mono text-[10px] uppercase font-semibold bg-white/40">
                        Bulletin #0027-A
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs font-serif leading-relaxed text-slate-800">
                      <p>
                        Adversarial campaign telemetry demonstrates widespread adoption of multi-stage homoglyph domain generation (DGA) coupled with recursive shortener redirects. Perpetrators deploy compromised Cloudflare free-tier TLS certificates to mask fraudulent landing portals.
                      </p>
                      <div className="space-y-2 font-mono text-[10.5px] text-slate-700">
                        <p>
                          PhishShield Evidential Arbitration intercepted payload cluster 0027-A. Epistemic uncertainty evaluated at u = 0.42 (exceeding detonation gate u ≥ 0.35), triggering automated headless DOM capture and sinkhole quarantine.
                        </p>
                        <div className="pt-2 flex items-center justify-between text-[9.5px] border-t border-black/10 text-slate-700 font-semibold">
                          <span>CASE: PSX-2026-0027A</span>
                          <span>VERDICT: MALICIOUS</span>
                          <span className="text-red-700">SEV: CRITICAL</span>
                        </div>
                      </div>
                    </div>

                    {/* Authentic Circular Stamp on Pink Paper */}
                    <div className="absolute right-5 bottom-3.5 flex items-center gap-2 pointer-events-none opacity-85">
                      <div className="text-right">
                        <span className="block text-[8px] font-mono uppercase tracking-widest text-slate-700">KERNEL VERIFIED</span>
                      </div>
                      <div className="w-8 h-8 rounded-full border-2 border-dashed border-red-700 flex items-center justify-center font-['Instrument_Serif'] italic text-[11px] text-red-900">
                        SEC
                      </div>
                    </div>
                  </div>

                  {/* SHEET 3: YELLOW PINNED TORN RECEIPT ("RECEIPT" SLIP) */}
                  <div
                    onMouseDown={(e) => handleMouseDown('receipt', e)}
                    onTouchStart={(e) => handleTouchStart('receipt', e)}
                    onClick={() => bringToFront('receipt')}
                    style={{
                      transform: `translate3d(${positions.receipt.x}px, ${positions.receipt.y}px, 0)`,
                      zIndex: getZIndex('receipt'),
                      // Jagged torn receipt bottom edge styling
                      clipPath: 'polygon(0% 0%, 100% 0%, 100% 96%, 95% 100%, 90% 96%, 85% 100%, 80% 96%, 75% 100%, 70% 96%, 65% 100%, 60% 96%, 55% 100%, 50% 96%, 45% 100%, 40% 96%, 35% 100%, 30% 96%, 25% 100%, 20% 96%, 15% 100%, 10% 96%, 5% 100%, 0% 96%)',
                      touchAction: 'none'
                    }}
                    className={`relative ml-1 sm:ml-4 -rotate-1 w-64 sm:w-76 rounded-t-lg bg-[#FEF08A] text-slate-900 p-4.5 shadow-2xl border border-black/20 cursor-grab active:cursor-grabbing select-none ${draggingSheet === 'receipt'
                      ? 'transition-none ring-4 ring-amber-400/40 shadow-2xl'
                      : 'transition-transform duration-200 hover:-translate-y-1'
                      }`}
                  >
                    {/* Realistic Silver Paperclip SVG Pinning the Receipt */}
                    <div className="absolute -top-4 right-6 w-5 h-12 pointer-events-none z-50">
                      <svg viewBox="0 0 24 50" fill="none" className="w-full h-full drop-shadow-md">
                        <path
                          d="M 6 12 V 38 C 6 44, 18 44, 18 38 V 8 C 18 3, 10 3, 10 8 V 32 C 10 35, 14 35, 14 32 V 14"
                          stroke="#475569"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M 6 12 V 38 C 6 44, 18 44, 18 38 V 8 C 18 3, 10 3, 10 8 V 32 C 10 35, 14 35, 14 32 V 14"
                          stroke="#E2E8F0"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    {/* Receipt Header */}
                    <div className="text-center border-b border-black/15 pb-2 mb-2.5">
                      <span className="font-['Silkscreen'] text-[9px] uppercase tracking-widest text-slate-600 block">
                        PHISHSHIELD // CHAIN OF CUSTODY
                      </span>
                      <h4 className="font-mono text-lg font-extrabold tracking-widest text-slate-900 uppercase">
                        FORENSIC AUDIT
                      </h4>
                    </div>

                    {/* Receipt Forensic Key-Values */}
                    <div className="space-y-1.5 font-mono text-[10px] text-slate-800 leading-tight">
                      <div className="flex justify-between">
                        <span className="text-slate-500">SENSOR:</span>
                        <span className="font-bold">Autonomous Daemon #04</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">TIMESTAMP:</span>
                        <span>Nov 02, 2026 // 20:45 UTC</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">ENGINE:</span>
                        <span>M³ Multimodal Early Fusion</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">VERDICT:</span>
                        <span className="font-bold text-red-700">0027-A MALICIOUS (OOD)</span>
                      </div>
                    </div>

                    {/* Signature Box */}
                    <div className="mt-3.5 pt-2 border-t border-black/15 flex flex-col items-center">
                      <div className="w-full border border-black/30 rounded p-1.5 bg-amber-100/60 flex items-center justify-center">
                        <span className="font-['Instrument_Serif'] italic text-sm tracking-widest text-slate-800 font-semibold">
                          PhishShield Security Kernel
                        </span>
                      </div>
                      <span className="text-[8px] font-mono text-slate-500 uppercase mt-0.5">Automated Cryptographic Seal</span>
                    </div>
                  </div>
                </>
              )}

            </div>

            {/* =================================================================
                RIGHT FLAP: PRIMARY DOSSIER PAGE (DESKTOP) / TILTED SWIPE STAMP STACK (MOBILE)
                ================================================================= */}
            <div className="relative min-h-0 lg:min-h-[680px] flex flex-col order-1 lg:order-2">
              <div
                onMouseDown={(e) => handleMouseDown('main', e)}
                onTouchStart={(e) => {
                  handleTouchStart('main', e);
                  handleStampTouchStart(e);
                }}
                onTouchMove={handleStampTouchMove}
                onTouchEnd={handleStampTouchEnd}
                onClick={() => bringToFront('main')}
                style={{
                  transform: isMobileView
                    ? swipePhase === 'entering'
                      ? 'translate3d(0px, 8px, 0) rotate(2deg) scale(0.96)'
                      : `translate3d(${swipeOffsetX}px, ${swipePhase === 'exiting' ? 28 : Math.abs(swipeOffsetX) * 0.05}px, 0) rotate(${swipePhase === 'exiting' ? (swipeOffsetX > 0 ? 18 : -18) : swipeOffsetX * 0.06}deg)`
                    : `translate3d(${positions.main.x}px, ${positions.main.y}px, 0)`,
                  opacity: isMobileView
                    ? swipePhase === 'exiting'
                      ? 0
                      : swipePhase === 'entering'
                        ? 0.9
                        : Math.max(0.35, 1 - Math.abs(swipeOffsetX) / 480)
                    : 1,
                  transition: isMobileView
                    ? swipePhase === 'dragging' || swipePhase === 'entering'
                      ? 'none'
                      : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 210ms ease-out'
                    : undefined,
                  zIndex: getZIndex('main'),
                }}
                className={`relative bg-[#EAEAE6] text-[#1A1A1A] mx-2.5 my-2.5 lg:mx-0 lg:my-0 p-5 sm:p-7 lg:rounded-2xl lg:bg-[#FAF9F5] lg:p-8 shadow-2xl border border-black/10 select-text lg:select-none cursor-default lg:cursor-grab lg:active:cursor-grabbing min-h-0 lg:min-h-[680px] flex flex-col justify-between touch-pan-y lg:touch-none ${draggingSheet === 'main' || swipePhase === 'dragging' ? 'ring-4 ring-black/15 shadow-2xl' : ''
                  }`}
              >
                {/* 4-Sided Postage Stamp Perforation Strips (Mobile only) */}
                <div className="lg:hidden pointer-events-none absolute -top-[10px] inset-x-0 h-[10px] stamp-edge-top" />
                <div className="lg:hidden pointer-events-none absolute -bottom-[10px] inset-x-0 h-[10px] stamp-edge-bottom" />
                <div className="lg:hidden pointer-events-none absolute -left-[10px] inset-y-0 w-[10px] stamp-edge-left" />
                <div className="lg:hidden pointer-events-none absolute -right-[10px] inset-y-0 w-[10px] stamp-edge-right" />

                {/* 5 Binder Punch Holes along the Left Margin (Desktop folder only) */}
                <div className="hidden lg:flex absolute left-4 top-8 bottom-8 flex-col justify-between pointer-events-none">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="w-3.5 h-3.5 rounded-full bg-[#1053F3] shadow-inner border border-black/25" />
                  ))}
                </div>

                {/* Top Section: Header inside Sheet */}
                <div>
                  {/* Mobile Perforated Stamp Header (< lg) - Swiss Case Study Editorial Style */}
                  <div className={`lg:hidden ${activeMobileStamp?.type === 'visual' ? 'pb-2 mb-3 border-b border-black/10' : 'pb-3 mb-4'}`}>
                    <div className={`flex items-center justify-between ${activeMobileStamp?.type === 'visual' ? '' : 'mb-3'}`}>
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-[#141414]" />
                        <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-600">
                          {activeTabObj.label} · {activeMobileStamp?.type === 'visual' ? 'VISUAL SPEC' : activeTabObj.fileNo}
                        </span>
                      </div>
                      <span className="text-[9.5px] font-medium uppercase tracking-[0.12em] text-slate-500">
                        {safeMobileStampIndex} / {mobileStamps.length}
                      </span>
                    </div>

                    {activeMobileStamp?.type !== 'visual' && (
                      <>
                        <h2 className="text-left font-light text-[24px] leading-[1.15] tracking-[-0.02em] text-[#141414]">
                          {activeMobileStamp?.title || activePageTitle}
                        </h2>

                        <div className="mt-4 pt-3 border-t border-black/10 text-[15px] font-normal text-[#141414]">
                          Overview
                        </div>
                      </>
                    )}
                  </div>

                  {/* Desktop Archival Ledger Header */}
                  <div className="hidden lg:flex items-start justify-between border-b border-black/10 pb-3 mb-4 pl-7">
                    <div>
                      <span className="font-mono text-[9.5px] tracking-widest uppercase text-slate-500 block mb-0.5">
                        PHISHSHIELD-X ARCHITECTURAL SPECIFICATION
                      </span>
                      <h2 className="font-['Instrument_Serif'] italic text-2xl md:text-3xl text-slate-900 leading-tight">
                        {activePageTitle}
                      </h2>
                    </div>
                  </div>

                  {/* Document Body: Curated Content Per Page */}
                  <div
                    className={`mobile-editorial-stamp ${isMobileVisualStamp ? 'hidden lg:grid' : 'grid'} grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 pl-0 lg:pl-7 pr-0 lg:pr-8 transition-all duration-200 ${isFlipping ? 'opacity-0 scale-[0.98]' : 'opacity-100 scale-100'
                      }`}
                  >

                    {/* =========================================================
                        TAB 1: EVIDENTIAL DEEP LEARNING (EDL) - 4 PAGES
                        ========================================================= */}
                    {showPage('edl', 1) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">DIRICHLET PRIOR:</strong>
                            Uniform prior α_0 = [1.0, 1.0].
                          </p>
                          <p>
                            Uncertainty u scales inversely with total subjective evidence sum S.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-semibold">
                              KERNEL 01 // M3 FOUNDATION
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs sm:text-sm leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Conventional softmax neural networks force artificial certainty onto Out-of-Distribution (OOD) adversarial payloads, mapping novel variants to confident false negatives.
                          </p>

                          <p className="text-[11px] text-slate-700 leading-relaxed font-sans">
                            PhishShield models class probabilities as a higher-order Dirichlet probability density over the multinomial simplex parameterized by non-negative evidence vectors <span className="font-mono bg-slate-200 px-1 py-0.5 rounded font-bold text-slate-900">e_k ≥ 0</span>.
                          </p>

                          <div className="rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs space-y-1.5 shadow-xs">
                            <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold border-b border-slate-200 pb-1 flex justify-between">
                              <span>// PROOF SPECIFICATION 17B-EDL</span>
                              <span className="text-blue-700 font-bold">K = 2 CLASSES</span>
                            </div>
                            <div className="space-y-1 text-slate-700 text-[10px]">
                              <div className="flex justify-between items-center p-1.5 bg-slate-50 rounded border border-slate-200">
                                <span className="text-slate-500">Dirichlet Evidence Sum (S):</span>
                                <span className="font-bold text-slate-900 font-mono">S = ∑ α_k = ∑ (e_k + 1)</span>
                              </div>
                              <div className="flex justify-between items-center p-1.5 bg-blue-50 rounded border border-blue-200">
                                <span className="text-blue-900">Vacuous Epistemic Uncertainty (u):</span>
                                <span className="font-bold text-blue-800 font-mono">u = K / S ∈ (0, 1]</span>
                              </div>
                              <div className="flex justify-between items-center p-1.5 bg-slate-50 rounded border border-slate-200">
                                <span className="text-slate-500">Expected Probability (p_k):</span>
                                <span className="font-bold text-slate-900 font-mono">p_k = α_k / S</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('edl', 2) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">ROUTING SPECIFICATION:</strong>
                            Autonomous thresholding decouples known threats from novel attack vectors.
                          </p>
                          <p>
                            Zero-day isolation threshold calibrated at u ≥ 0.35.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-semibold">
                              DETONATION GATES
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-2.5 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Multi-threshold evidential gating dynamically routes traffic based on measured uncertainty, eliminating user friction while quarantining zero-day campaigns.
                          </p>

                          <div className="space-y-2 font-mono text-[10.5px]">
                            <div className="p-2 bg-emerald-50 border border-emerald-300 rounded-lg">
                              <span className="font-bold text-emerald-800 block">GATE 1: LOW UNCERTAINTY (SAFE TRANSIT)</span>
                              <span className="text-slate-600">u &lt; 0.25 ∧ p_safe &gt; 0.85 → Direct transit authorized without interstitial friction.</span>
                            </div>
                            <div className="p-2 bg-amber-50 border border-amber-300 rounded-lg">
                              <span className="font-bold text-amber-800 block">GATE 2: BORDERLINE UNCERTAINTY (ACTIVE FRICTION)</span>
                              <span className="text-slate-600">0.25 ≤ u &lt; 0.35 → Warning overlay displayed with brand impersonation indicators.</span>
                            </div>
                            <div className="p-2 bg-red-50 border border-red-300 rounded-lg">
                              <span className="font-bold text-red-800 block">GATE 3: HIGH UNCERTAINTY (SANDBOX DETONATION)</span>
                              <span className="text-slate-600">u ≥ 0.35 ∨ p_phish &gt; 0.70 → Ephemeral Playwright browser sandbox detonation triggered.</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('edl', 3) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">LOSS OPTIMIZATION:</strong>
                            Minimizes empirical Bayes risk with KL divergence penalty on unobserved shifts.
                          </p>
                          <p>
                            Annealing coefficient λ_t = min(1.0, t/10).
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-mono font-semibold">
                              LOSS REGULARIZATION
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            To ensure high evidential humility, the objective loss function penalizes misleading evidence on non-ground-truth classes using Kullback-Leibler divergence against the uniform prior.
                          </p>

                          <div className="p-3 bg-slate-900 text-slate-200 rounded-lg font-mono text-[10.5px] space-y-2">
                            <span className="text-slate-400 block">// REGULARIZED EVIDENTIAL OBJECTIVE</span>
                            <div className="text-emerald-400 font-bold">
                              L_EDL = ∑ (y_k - p_k)² + [p_k(1-p_k)/(S+1)] + λ_t · KL[Dir(α) || Dir(1)]
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-700">
                            The expected sum-of-squares balances class prediction, the variance term penalizes distribution noise, and the KL divergence enforces that unseen adversarial samples shrink evidence back to vacuous uncertainty (<span className="font-mono font-bold text-slate-900">u → 1.0</span>).
                          </p>
                        </div>
                      </>
                    )}

                    {showPage('edl', 4) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">BENCHMARK SUITE:</strong>
                            Evaluated on 100,000 URLs from PhishTank, OpenPhish, and Tranco Top 1M.
                          </p>
                          <p>
                            ECE reduced from 0.082 to 0.012.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono font-semibold">
                              EMPIRICAL AUDIT
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Comparative calibration demonstrates dramatic reduction in false confidence compared to traditional gradient-boosted trees and standard deep neural networks.
                          </p>

                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="text-slate-500 block text-[9.5px]">DETECTION ACCURACY</span>
                              <span className="font-bold text-slate-900 text-base">99.42%</span>
                              <span className="text-[9px] text-slate-500 block">Verified Phishing (u &lt; 0.25)</span>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="text-slate-500 block text-[9.5px]">FALSE POSITIVE RATE</span>
                              <span className="font-bold text-emerald-700 text-base">&lt; 0.18%</span>
                              <span className="text-[9px] text-slate-500 block">Tranco Top 10,000 Domains</span>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="text-slate-500 block text-[9.5px]">OOD AUROC SCORE</span>
                              <span className="font-bold text-blue-700 text-base">0.984</span>
                              <span className="text-[9px] text-slate-500 block">Zero-Day Campaign Detection</span>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="text-slate-500 block text-[9.5px]">INFERENCE LATENCY</span>
                              <span className="font-bold text-slate-900 text-base">8.4ms</span>
                              <span className="text-[9px] text-slate-500 block">Single CPU Core (Warm)</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* =========================================================
                        TAB 2: QUISHNET-V2 MATRIX - 3 PAGES
                        ========================================================= */}
                    {showPage('quishing', 1) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">OPTICAL PIPELINE:</strong>
                            Adaptive Gaussian binarization + Reed-Solomon codeword extraction.
                          </p>
                          <p>
                            Tolerates up to 30% pixel occlusion.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-semibold">
                              ZBAR MORPHOLOGY
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Physical QR codes present severe optical degradation: camera glare, printing skew, dark-mode color inversion, and scratched physical substrates.
                          </p>

                          <div className="p-3 bg-slate-100 rounded-xl border border-slate-300 font-mono text-xs space-y-1.5 shadow-xs">
                            <span className="font-bold text-slate-900 block text-[10px]">// MULTI-PASS EXTRACTION WORKFLOW</span>
                            <div className="space-y-1 text-slate-700 text-[10.5px]">
                              <p>1. Multi-scale binarization with Otsu adaptive thresholding</p>
                              <p>2. Dual-channel inverted contrast normalization (dark-mode compensation)</p>
                              <p>3. Direct symbology extraction of Reed-Solomon error correction codewords</p>
                              <p>4. Transparent alpha-channel reconstruction for stylized marketing codes</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('quishing', 2) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">PHYSICAL TAMPERING:</strong>
                            ViT-B/16 patch embeddings over barcode boundary.
                          </p>
                          <p>
                            Identifies malicious sticker overlays on legitimate signage.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-semibold">
                              DECAL TAMPER RADAR
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Physical quishing attacks frequently exploit environmental trust by pasting adhesive vinyl decals over authentic parking meters, restaurant tables, and payment terminals.
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10.5px]">
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">Decal Edge & Seam Detection</span>
                              <p className="text-slate-600">Analyzes micro-creases and specular glare discontinuities along sticker boundaries.</p>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">Contrast Inversion Normalizer</span>
                              <p className="text-slate-600">Reverses inverted luminescence palettes used to bypass naive barcode scanners.</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('quishing', 3) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">REDIRECT TRACE:</strong>
                            Recursively unmasks HTTP 301/302 shorteners up to 10 hops.
                          </p>
                          <p>
                            Fuses optical & lexical signals via M³ early fusion layer.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-mono font-semibold">
                              M³ EARLY FUSION
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Adversaries hide destination payloads behind multi-hop shortener chains (bit.ly, tinyurl, is.gd) to prevent static gateway URL filtering.
                          </p>

                          <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-lg font-mono text-[10.5px] text-slate-700 space-y-1.5">
                            <span className="font-bold text-slate-900 block">// REDIRECT TRACE & EARLY FUSION PIPELINE</span>
                            <p>1. Headless TCP socket follows HTTP 301/302 Location headers to true target apex.</p>
                            <p>2. ViT visual feature vector concatenated with 34-dim lexical feature vector.</p>
                            <p>3. Unified Dirichlet layer evaluates joint evidence across visual and network signals.</p>
                          </div>
                        </div>
                      </>
                    )}

                    {/* =========================================================
                        TAB 3: 34-DIM LEXICAL INGESTION - 3 PAGES
                        ========================================================= */}
                    {showPage('lexical', 1) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">TOKEN ACOUSTICS:</strong>
                            Shannon entropy, character n-grams, and vowel-consonant ratios.
                          </p>
                          <p>
                            Extraction latency: 8.4ms per URL.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-semibold">
                              34-DIM OSINT
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Every domain registers a distinct digital acoustic signature—entropy in its characters, suspicious homoglyphs in its punycode, and typo-squatting edit distances.
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10.5px]">
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">Shannon Token Entropy</span>
                              <p className="text-slate-600">H(X) = -∑ P(x) log2 P(x). Detects algorithmically generated domain names (DGA).</p>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">Levenshtein Brand Distance</span>
                              <p className="text-slate-600">Calculates edit distances against the top 10,000 targeted enterprise domains.</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('lexical', 2) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">INFRASTRUCTURE RADAR:</strong>
                            WHOIS domain lifespan and Autonomous System (ASN) churn.
                          </p>
                          <p>
                            Zero-day flags trigger on active age &lt; 30 days.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-semibold">
                              NETWORK RADAR
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Adversarial hosting environments exhibit extreme volatility: rapid DNS A-record hopping, bulletproof hosting ASNs, and newly registered domains.
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10.5px]">
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">WHOIS Registration Delta</span>
                              <p className="text-slate-600">Calculates domain creation delta; ephemeral attack domains rarely survive beyond 72 hours.</p>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg space-y-1">
                              <span className="font-bold text-slate-900">Autonomous System (ASN) Profiling</span>
                              <p className="text-slate-600">Cross-references network prefixes with known high-abuse bulletproof hosting ASNs.</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('lexical', 3) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">CRYPTOGRAPHIC DEFENSE:</strong>
                            SSL Subject Alternative Name (SAN) & Punycode homoglyph defense.
                          </p>
                          <p>
                            Unmasks Cyrillic & Greek homoglyphs in Unicode hosts.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-mono font-semibold">
                              PUNYCODE SHIELD
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Attackers exploit internationalized domain names (IDN) with look-alike characters (e.g. Cyrillic 'а' substituted for Latin 'a') to spoof trusted logins.
                          </p>

                          <div className="space-y-2 font-mono text-[10.5px]">
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="font-bold text-slate-900 block mb-0.5">SSL SAN Discrepancy Analysis</span>
                              <p className="text-slate-600">Evaluates Cloudflare/Let's Encrypt multi-domain certificates where SAN listings diverge from the primary host.</p>
                            </div>
                            <div className="p-2.5 bg-white border border-slate-300 rounded-lg">
                              <span className="font-bold text-slate-900 block mb-0.5">Punycode & Homoglyph Resolution</span>
                              <p className="text-slate-600">Translates `xn--` encoded labels to normalized Unicode and computes visual similarity against authentic corporate brands.</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* =========================================================
                        TAB 4: TELEMETRY & ENDPOINTS (API) - 3 PAGES
                        ========================================================= */}
                    {showPage('api', 1) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">URL INSPECTION:</strong>
                            Sub-100ms inference pipelines via standard JSON HTTP protocols.
                          </p>
                          <p>
                            Direct gateway integration for enterprise proxies.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-semibold">
                              POST /api/detect/url
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            The PhishShield intelligence daemon provides real-time URL inspection with Dirichlet uncertainty arbitration.
                          </p>

                          <div className="space-y-2 font-mono text-xs">
                            <div className="p-2.5 bg-slate-900 text-slate-200 rounded-lg space-y-1.5 shadow-sm">
                              <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-1 text-[11px]">
                                <span>POST /api/detect/url</span>
                                <button
                                  onClick={() => copySnippet('curl-url', 'curl -X POST "http://localhost:8000/api/detect/url" -H "Content-Type: application/json" -d \'{"url": "https://suspicious-login.xyz"}\'')}
                                  className="text-[10px] hover:text-white flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedCode === 'curl-url' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                                  <span>{copiedCode === 'curl-url' ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                              <pre className="overflow-x-auto text-emerald-400 font-mono text-[10.5px] leading-tight">
                                {`curl -X POST "http://localhost:8000/api/detect/url" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://suspicious-login.xyz"}'`}
                              </pre>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('api', 2) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">MULTIMODAL UPLOADS:</strong>
                            Multipart form-data and binary image uploads for barcodes & emails.
                          </p>
                          <p>
                            Processes PNG, JPEG, WebP, and raw EML files.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-semibold">
                              QR & EML ENDPOINTS
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            Binary decoders accept image and email payloads for morphological QR parsing and SPF/DKIM header evaluation.
                          </p>

                          <div className="space-y-2 font-mono text-xs">
                            <div className="p-2.5 bg-slate-900 text-slate-200 rounded-lg space-y-1.5 shadow-sm">
                              <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-1 text-[11px]">
                                <span>POST /api/detect/qr</span>
                                <button
                                  onClick={() => copySnippet('curl-qr', 'curl -X POST "http://localhost:8000/api/detect/qr" -F "file=@sample_qr.png"')}
                                  className="text-[10px] hover:text-white flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedCode === 'curl-qr' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                                  <span>{copiedCode === 'curl-qr' ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                              <pre className="overflow-x-auto text-emerald-400 font-mono text-[10.5px] leading-tight">
                                {`curl -X POST "http://localhost:8000/api/detect/qr" \\
  -F "file=@sample_qr.png"`}
                              </pre>
                            </div>

                            <div className="p-2 bg-slate-100 border border-slate-200 rounded font-mono text-[10.5px] text-slate-700 flex justify-between items-center">
                              <span>POST /api/detect/email</span>
                              <span className="text-slate-600 font-semibold">Multipart .EML / text content</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {showPage('api', 3) && (
                      <>
                        <div className="md:col-span-4 border-l-2 border-slate-300/80 pl-3 space-y-3 font-mono text-[10px] text-slate-600 leading-relaxed">
                          <p>
                            <strong className="text-slate-900 block font-semibold mb-0.5">DETONATION ENGINE:</strong>
                            Isolated DOM rendering via headless Chromium container.
                          </p>
                          <p>
                            Results cached for 1 hour via TTLCache.
                          </p>
                          <div className="pt-1">
                            <span className="text-[9px] tracking-widest uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-mono font-semibold">
                              SANDBOX CAPTURE
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-8 space-y-3 text-slate-800 text-xs leading-relaxed">
                          <p className="font-serif italic text-sm text-slate-900 leading-snug">
                            For suspicious or high-uncertainty targets, PhishShield executes an ephemeral Playwright browser session to capture visual DOM state safely.
                          </p>

                          <div className="space-y-2 font-mono text-[10.5px]">
                            <div className="p-2.5 bg-slate-900 text-slate-200 rounded-lg">
                              <span className="text-slate-400 block mb-0.5">GET /api/detect/screenshot?url=...</span>
                              <p className="text-emerald-400">Returns rendered PNG screenshot buffer or synthetic sandbox card for sinkholed hosts.</p>
                            </div>
                            <div className="p-2 bg-slate-100 border border-slate-200 rounded font-mono text-slate-700 flex justify-between items-center">
                              <span>GET /health</span>
                              <span className="text-emerald-700 font-bold">200 OK // Status: Healthy</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* TAB 5: RESEARCH PAPER (EXACT 5-PAGE IEEE LAYOUT) */}
                    {activeTab === 'paper' && (
                      <div className="md:col-span-12">
                        <ResearchPaperPages page={currentPage} />
                      </div>
                    )}

                  </div>

                  {/* Mobile-only: Separate Stamp Card for Graphs, Diagrams & Tables */}
                  {isMobileVisualStamp && (
                    <div className="lg:hidden mobile-editorial-visual">
                      {activeMobileStamp.visual === 'architecture' ? (
                        <ArchitectureDiagramSheet />
                      ) : activeMobileStamp.visual === 'benchmark' ? (
                        <BenchmarkChartAndTableSheet />
                      ) : activeMobileStamp.visual === 'family' ? (
                        <FamilyUncertaintySheet />
                      ) : activeMobileStamp.visual === 'multiseed' ? (
                        <MultiSeedAndFactorialSheet />
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Bottom Section: Footer with Dynamic Multi-Page Folding & Clean Controls (Desktop only) */}
                <div className="hidden lg:flex mt-auto pt-4 border-t border-black/10 flex-col items-center justify-center text-center gap-3 text-slate-600 font-mono text-xs px-4 sm:px-7">

                  {/* Left: Project Branding */}
                  <div className="hidden sm:flex items-center gap-2">
                    <ShieldAlert size={14} className="text-blue-600" />
                    <span className="font-mono text-[10px] tracking-wider text-slate-700 uppercase font-bold">
                      PHISHSHIELD-X // SPECIFICATION DOSSIER
                    </span>
                  </div>

                  {/* Center: Dynamic Multi-Page Turn Controls (< 01 02 03 ... >) */}
                  <div className="flex items-center gap-1 sm:gap-1.5 bg-black/[0.04] p-1 rounded-lg border border-black/10 shadow-inner">
                    <button
                      onClick={() => changePage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="p-1 sm:p-1.5 rounded text-slate-600 hover:text-black hover:bg-black/5 disabled:opacity-25 disabled:pointer-events-none transition-all cursor-pointer"
                      title="Previous Page"
                    >
                      <ChevronLeft size={13} />
                    </button>

                    {Array.from({ length: maxPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => changePage(pageNum)}
                        className={`px-2 sm:px-2.5 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${currentPage === pageNum
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-black hover:bg-black/5'
                          }`}
                        title={`Turn to Page 0${pageNum}`}
                      >
                        0{pageNum}
                      </button>
                    ))}

                    <button
                      onClick={() => changePage(Math.min(maxPages, currentPage + 1))}
                      disabled={currentPage === maxPages}
                      className="p-1 sm:p-1.5 rounded text-slate-600 hover:text-black hover:bg-black/5 disabled:opacity-25 disabled:pointer-events-none transition-all cursor-pointer"
                      title="Next Page"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>

                  {/* Right: Page Counter */}
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 hidden md:inline">
                      CLASSIFIED SPEC
                    </span>
                    <span className="font-bold text-slate-900 font-mono text-xs whitespace-nowrap">
                      PAGE 0{currentPage} / 0{maxPages}
                    </span>
                  </div>

                </div>

                {/* Mobile Blue Stamp Signature Footer (< lg) */}
                <div className="lg:hidden mt-5">
                  <div className="bg-[#0014CC] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="font-black text-xs uppercase tracking-tight leading-tight">
                      PHISHSHIELD-X<br />({activeTabObj.fileNo})
                    </div>
                    <div className="text-[9px] font-medium text-white/90 text-right leading-tight">
                      Evidential Neural Detection<br />#PHISHSHIELD #{activeTab.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0A0D14]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0014FF]" />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0014FF]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0A0D14]" />
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
