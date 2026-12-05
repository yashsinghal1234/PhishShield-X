import React, { useEffect, useRef } from 'react';

/**
 * GnosisSteppedDither:
 * Exact recreation of the dithered diagonal light-beam banner with stepped atmospheric top fade:
 * - True 6x6 cross-hatch (X) & diamond-stipple dither matrix at 2px pixel resolution
 * - Sweeping diagonal white-to-cobalt light beam + upper-left crest + diagonal wave ripples
 * - Stepped top-edge fade blocks + silky CSS gradient overlay dissolving into #242424
 */
export default function GnosisSteppedDither({ className = '', height = 320 }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const [currentHeight, setCurrentHeight] = React.useState(height);

  useEffect(() => {
    const getResponsiveHeight = () => {
      if (typeof window === 'undefined') return height;
      if (window.innerWidth < 640) return Math.min(200, height);
      if (window.innerWidth < 1024) return Math.min(260, height);
      return height;
    };

    const initialH = getResponsiveHeight();
    setCurrentHeight(initialH);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    let width = (canvas.width = canvas.parentElement.clientWidth);
    let h = (canvas.height = initialH);

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      const newH = getResponsiveHeight();
      setCurrentHeight(newH);
      width = canvas.width = canvas.parentElement.clientWidth;
      h = canvas.height = newH;
    };
    window.addEventListener('resize', handleResize);

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const handleTouchMove = (e) => {
      if (!e.touches || e.touches.length === 0) return;
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    const scale = 2;

    // 6x6 Diagonal X-Crosshatch threshold matrix:
    // Low values lie along the X diagonals (forming crisp X stitches at mid-tones)
    const crossMatrix = [
      [ 2, 26, 18, 22, 28,  4],
      [27,  6, 14, 16,  8, 29],
      [19, 15,  0,  1, 17, 21],
      [23, 13,  3,  5, 11, 25],
      [30,  9, 12, 10,  7, 31],
      [ 4, 32, 20, 24, 33,  2],
    ];

    let t = 0;

    const render = () => {
      t += 0.015;

      const imgData = ctx.createImageData(width, h);
      const data = imgData.data;

      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      const cols = Math.ceil(width / scale);
      const rows = Math.ceil(h / scale);

      for (let rowIdx = 0; rowIdx < rows; rowIdx++) {
        const y = rowIdx * scale;
        const ny = rowIdx / rows;
        const by = rowIdx % 6;

        for (let colIdx = 0; colIdx < cols; colIdx++) {
          const x = colIdx * scale;
          const nx = colIdx / cols;
          const bx = colIdx % 6;

          // Stepped ghost block fade heights along the top edge (matching reference)
          let stepStart = 0.04;
          let fadeSpan = 0.36;
          if (nx < 0.28) {
            stepStart = 0.02;
            fadeSpan = 0.32;
          } else if (nx < 0.54) {
            stepStart = 0.14;
            fadeSpan = 0.38;
          } else if (nx < 0.72) {
            stepStart = 0.0;
            fadeSpan = 0.28;
          } else {
            stepStart = 0.08;
            fadeSpan = 0.36;
          }

          const fadeProgress = Math.max(0, Math.min(1, (ny - stepStart) / fadeSpan));
          const topFade = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);

          // Soft left & right side atmospheric tapers
          const leftFade = nx < 0.14 ? Math.max(0.05, nx / 0.14) : 1.0;
          const rightFade = nx > 0.84 ? Math.max(0.05, (1 - nx) / 0.16) : 1.0;
          const sideFade = Math.min(leftFade, rightFade);

          // Primary diagonal sweeping white beam (upper-center-right -> lower-center)
          const diagMain = nx * 1.15 + ny * 0.62 - 0.88 + Math.sin(t * 0.7 + ny * 2.5) * 0.02;
          const mainBeam = Math.exp(-diagMain * diagMain * 38.0);

          // Secondary upper-left dithered crest
          const diagLeft = nx * 1.12 + ny * 0.52 - 0.33 + Math.cos(t * 0.6 + nx * 2.0) * 0.018;
          const leftCrest = Math.exp(-diagLeft * diagLeft * 22.0) * 0.82 * (1 - ny * 0.3);

          // Subtle right-side & mid diagonal cross-stitch ripples
          const waveRipple =
            0.16 * Math.sin((nx * 15 + ny * 9) - t * 1.1) +
            0.10 * Math.cos((nx * 10 - ny * 12) + t * 0.8);

          // Interactive mouse ripple
          const dxM = x - mx;
          const dyM = y - my;
          const distSq = dxM * dxM + dyM * dyM;
          const mouseGlow =
            distSq < 22500
              ? Math.exp(-distSq / 6500) * 0.35 * (0.6 + 0.4 * Math.sin(Math.sqrt(distSq) * 0.08 - t * 4))
              : 0;

          const rawHighlight = Math.max(
            0,
            Math.min(1, (mainBeam * 1.12 + leftCrest + Math.max(0, waveRipple) * 0.48 + mouseGlow) * (0.2 + 0.8 * topFade) * sideFade)
          );

          const threshold = (crossMatrix[by][bx] + 0.5) / 34.0;

          // Dithered cobalt-blue entry from #242424
          const blueVis = topFade * sideFade;
          const blueDither = blueVis > threshold * 0.75 ? Math.min(1, blueVis * 1.2) : blueVis * 0.3;

          let r = 8 + (0 - 8) * blueDither;
          let g = 10 + (71 - 10) * blueDither;
          let b = 15 + (255 - 15) * blueDither;

          // White cross-stitch / solid core pixels
          if (rawHighlight > threshold) {
            const whiteMix = Math.min(1, (0.78 + rawHighlight * 0.22) * (0.35 + 0.65 * topFade));
            r = r + (255 - r) * whiteMix;
            g = g + (255 - g) * whiteMix;
            b = b + (255 - b) * whiteMix;
          }

          for (let py = 0; py < scale; py++) {
            const iy = y + py;
            if (iy >= h) break;
            for (let px = 0; px < scale; px++) {
              const ix = x + px;
              if (ix >= width) break;
              const idx = (iy * width + ix) * 4;
              data[idx] = r;
              data[idx + 1] = g;
              data[idx + 2] = b;
              data[idx + 3] = 255;
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [height]);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#242424] ${className}`}
      style={{ height: `${currentHeight}px` }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: `${currentHeight}px`, imageRendering: 'pixelated' }}
        className="block"
      />
      {/* Silky atmospheric top, left & right-edge fade into #242424 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, #242424 0%, rgba(8,10,15,0.82) 14%, rgba(8,10,15,0.35) 34%, rgba(8,10,15,0) 58%), linear-gradient(to right, #242424 0%, rgba(8,10,15,0.7) 5%, rgba(8,10,15,0) 16%), linear-gradient(to left, #242424 0%, rgba(8,10,15,0.75) 6%, rgba(8,10,15,0) 18%)',
        }}
      />
    </div>
  );
}
