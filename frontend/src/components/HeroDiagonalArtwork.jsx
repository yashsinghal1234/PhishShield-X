import { useId } from "react";

// Shrinking square-wave ribbon, traced point by point from the artwork
const RIBBON =
  "395,485 487.5,456.25 518.75,502.5 527.5,493.75 492.5,441.25 543.75,380.5 583.1,367.8 610.0,405.6 619.4,421.9 628.8,411.9 595.6,363.1 653.8,342.5 680.6,380.6 689.4,371.2 667.5,336.5 700.6,325.2 717.5,348.1 726.2,338.1 714.4,320.2 733.8,313.0 741.5,325.6 750.6,314.4 748.1,307.5 765.2,301.8 751.0,308.8 754.0,314.8 741.9,329.0 733.1,314.8 717.8,321.0 731.2,339.8 715.0,358.8 697.2,333.2 685.0,337.8 705.0,369.4 674.4,404.0 644.4,359.5 632.5,364.4 665.0,415.0 603.75,482.5 555,407.5 542.5,411.25 595,493.75 506.25,592.5 467.5,533.75 455,537.5 497.5,600.5 445,660 395,660";

export default function HeroDiagonalArtwork({ className = "", style, children }) {
  const id = useId().replace(/:/g, "");
  const right = "728,0 842,0 842,633 420,633";

  return (
    <div
      className={className}
      style={{ position: "relative", width: "100%", aspectRatio: "842 / 633", overflow: "hidden", background: "#0d0d0d", ...style }}
    >
      <svg
        viewBox="0 0 842 633"
        preserveAspectRatio="xMaxYMid slice"
        width="100%"
        height="100%"
        style={{ position: "absolute", inset: 0, display: "block" }}
        aria-hidden="true"
      >
        <defs>
          <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="2.2" intercept="-0.6" />
              <feFuncG type="linear" slope="2.2" intercept="-0.6" />
              <feFuncB type="linear" slope="2.2" intercept="-0.6" />
              <feFuncA type="table" tableValues="1 1" />
            </feComponentTransfer>
          </filter>
          <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="16" />
          </filter>
          <clipPath id={`${id}-right`}>
            <polygon points={right} />
          </clipPath>
        </defs>

        {/* Middle: blue abstract layer */}
        <rect width="842" height="633" fill="#3562cc" />
        <path d="M270 0H400C500 80 640 90 720 170L660 250C540 130 380 130 270 40Z" fill="#a9b6ea" opacity="0.55" />
        <path d="M390 0H520C580 50 660 70 720 80V130C580 120 470 80 390 0Z" fill="#12327a" opacity="0.8" />
        <path d="M545 0H720L715 25C650 25 590 18 545 0Z" fill="#dddce2" />
        <path d="M470 100C540 60 660 90 650 170C640 250 540 250 500 200Z" fill="#12327a" opacity="0.75" />
        <path d="M295 158L376 338L188 422Z" fill="#102e72" />
        <path d="M455 205L580 285L505 297Z" fill="#102e72" />
        <path d="M200 520C330 420 450 450 560 400L480 633H330C300 580 250 540 200 520Z" fill="#102e72" opacity="0.92" />
        <path d="M60 420L150 410L330 633H200Z" fill="#a9b6ea" opacity="0.6" />
        <path d="M232 195C320 230 420 330 545 396L505 402C400 350 330 260 225 225Z" fill="#dddce2" />
        <path d="M70 515C130 550 180 600 245 633H200C150 600 100 560 60 540Z" fill="#dddce2" />
        <path d="M385 520C400 480 470 500 500 530L450 633H420C400 600 375 560 385 520Z" fill="#dddce2" />
        <rect width="842" height="633" filter={`url(#${id}-grain)`} opacity="0.35" style={{ mixBlendMode: "overlay" }} />

        {/* Left: dark fade */}
        <polygon points="-60,-60 350,-60 322,20 30,660 -60,660" fill="#0d0d0d" filter={`url(#${id}-soft)`} />

        {/* Right: sharp geometric panel */}
        <g clipPath={`url(#${id}-right)`}>
          <polygon points={right} fill="#242424" />
          <polygon points="728,0 782,0 690,77" fill="#3d74f5" />
          <polygon points="775,0 842,0 842,185 819,340" fill="#8db0ff" />
          <polygon points="693.75,275 650,342.5 465,628.75 445,435 563.75,343.75" fill="#3d74f5" />
          <polygon points="760,448 735,540 690,633 640,633" fill="#8db0ff" />
          <polygon points="842,438 842,633 750,633 795,520" fill="#3d74f5" />
          <polygon points={RIBBON} fill="#fff" />
          <polygon points="808,466 842,482 842,633 770,633" fill="#fff" />
          <g stroke="#3d74f5" strokeWidth="11">
            <path d="M783 573L842 610" />
          </g>
        </g>
        <path d="M728 0L420 633" stroke="#8db0ff" strokeWidth="2" />
      </svg>

      {/* Smooth bottom-edge fade into #0D0D0D */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: "auto 0 0 0",
          height: "24%",
          pointerEvents: "none",
          background:
            "linear-gradient(to top, #0D0D0D 0%, rgba(13, 13, 13, 0.72) 38%, rgba(13, 13, 13, 0) 100%)",
        }}
      />

      {/* Your content sits on top */}
      {children && <div style={{ position: "relative", height: "100%" }}>{children}</div>}
    </div>
  );
}
