import { useEffect, useRef } from 'react'; // Canvas reference and the animation lifecycle

import { getCurrentWindow } from '@tauri-apps/api/window'; // Native focus changes, which the webview does not always report

// CONSTANTS
const FRAME_INTERVAL_MS = 1000 / 24; // 24 fps is smooth enough for a slow wave
const RENDER_SCALE = 0.5; // The wave is soft light: half resolution looks the same at a quarter of the cost
const TIME_SCALE = 0.00018; // How fast the wave travels

// Ribbons, back to front: vertical position (share of height), amplitude, wave length, speed and opacity
const RIBBONS = [
  { base: 0.58, amplitude: 0.07, length: 1.6, speed: 1.0, alpha: 0.06 },
  { base: 0.6, amplitude: 0.05, length: 1.1, speed: -1.4, alpha: 0.08 },
  { base: 0.62, amplitude: 0.04, length: 0.8, speed: 1.9, alpha: 0.1 },
];

// FUNCTIONS
// Height of a ribbon edge at a horizontal position and time, mixing two sines so it never looks regular
function waveY(x: number, width: number, height: number, time: number, ribbon: (typeof RIBBONS)[number], offset: number): number {
  const phase = (x / width) * Math.PI * 2 * ribbon.length;
  const primary = Math.sin(phase + time * ribbon.speed + offset);
  const secondary = Math.sin(phase * 0.5 - time * ribbon.speed * 0.6 + offset * 2) * 0.5;

  return height * (ribbon.base + ribbon.amplitude * (primary + secondary));
}

// Draws every ribbon as a translucent band with a bright top edge
function draw(context: CanvasRenderingContext2D, width: number, height: number, time: number) {
  context.clearRect(0, 0, width, height);

  for (const ribbon of RIBBONS) {
    const step = 8; // Pixels between sampled points

    // Band between two close wave edges
    context.beginPath();

    for (let x = 0; x <= width; x += step) {
      context.lineTo(x, waveY(x, width, height, time, ribbon, 0));
    }

    for (let x = width; x >= 0; x -= step) {
      context.lineTo(x, waveY(x, width, height, time, ribbon, 0.9) + height * 0.05);
    }

    context.closePath();
    context.fillStyle = `rgba(255, 255, 255, ${ribbon.alpha})`;
    context.fill();

    // Bright edge along the top of the band
    context.beginPath();

    for (let x = 0; x <= width; x += step) {
      context.lineTo(x, waveY(x, width, height, time, ribbon, 0));
    }

    context.strokeStyle = `rgba(255, 255, 255, ${ribbon.alpha * 2.5})`;
    context.lineWidth = 1.5;
    context.stroke();
  }
}

// ENTRY POINT
// Slowly flowing light ribbons behind the menu; static when the user prefers reduced motion
export function WaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) {
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let lastDraw = 0;
    let windowFocused = document.hasFocus();

    // Match the canvas to the window at a reduced resolution; CSS stretches it back to full size
    const resize = () => {
      canvas.width = Math.round(window.innerWidth * RENDER_SCALE);
      canvas.height = Math.round(window.innerHeight * RENDER_SCALE);
      context.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
      draw(context, window.innerWidth, window.innerHeight, performance.now() * TIME_SCALE);
    };

    // Redraw at most 24 times per second
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);

      if (now - lastDraw < FRAME_INTERVAL_MS) {
        return;
      }

      lastDraw = now;
      draw(context, window.innerWidth, window.innerHeight, now * TIME_SCALE);
    };

    // Run the loop only while the window is visible and focused: even an idle loop keeps the
    // webview rendering frames, and a running game must not share the machine with the launcher
    const updateLoop = () => {
      const shouldRun = !reducedMotion && !document.hidden && windowFocused;

      if (shouldRun && frame === 0) {
        frame = requestAnimationFrame(tick);
      } else if (!shouldRun && frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    resize();
    updateLoop();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', updateLoop);

    // The webview may believe it has focus when the window does not: ask the window itself
    getCurrentWindow()
      .isFocused()
      .then((focused) => {
        windowFocused = focused;
        updateLoop();
      })
      .catch((error) => console.warn('Could not read the window focus', error)); // The loop keeps its first guess

    const stopFocusListener = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      windowFocused = focused;
      updateLoop();
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', updateLoop);
      stopFocusListener.then((stop) => stop());
    };
  }, []);

  return <canvas ref={canvasRef} className="wave-background" aria-hidden="true" />;
}
