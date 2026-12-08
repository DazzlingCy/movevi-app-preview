import { useEffect, useRef } from 'react';
import styles from './DailyRouteRecommendationsView.module.css';

export type RunSceneArtwork = 'desk-break' | 'weekend-at-home' | 'incline-training';
type Point = readonly [number, number];

// Place each figure on the floor or trail in its source illustration.
const compositions = {
  'desk-break': { crop: .09, foot: [.411, .895] },
  'weekend-at-home': { crop: .30, foot: [.527, .87] },
  'incline-training': { crop: .50, foot: [.55, .682] },
} satisfies Record<RunSceneArtwork, { crop: number; foot: Point }>;

const skin = '#d89d76';
const hair = '#382e29';
const tracksuit = '#254b43';
const shoes = '#f3e8d0';

function stroke(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach(point => ctx.lineTo(...point));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: CanvasRenderingContext2D, center: Point, width: number, height: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(...center, width, height, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function shoe(ctx: CanvasRenderingContext2D, foot: Point, forward = 1) {
  stroke(ctx, [[foot[0] - forward * 2, foot[1]], [foot[0] + forward * 7, foot[1]]], shoes, 5);
  stroke(ctx, [[foot[0] + forward * 1, foot[1] + 2.3], [foot[0] + forward * 8, foot[1] + 2.3]], '#b8a991', 1.3);
}

function drawStretch(ctx: CanvasRenderingContext2D, time: number) {
  const sway = Math.sin(time * 1.35) * 3;
  const reach = Math.cos(time * 1.35) * 2;
  const middle: Point = [sway * .45, -30];
  for (const side of [-1, 1]) {
    stroke(ctx, [[middle[0] + side * 5, -30], [side * 9, -15], [side * 13, -3]], tracksuit, 8);
    shoe(ctx, [side * 13, -2], side);
    stroke(ctx, [[sway + side * 10, -54], [sway + side * (18 + reach), -66], [sway + side * 8, -85 + side * reach]], skin, 5);
  }
  ctx.beginPath();
  ctx.moveTo(sway - 11, -54);
  ctx.quadraticCurveTo(sway, -61, sway + 11, -54);
  ctx.lineTo(middle[0] + 8, -30);
  ctx.quadraticCurveTo(middle[0], -27, middle[0] - 8, -30);
  ctx.closePath();
  ctx.fillStyle = '#e1c982';
  ctx.fill();
  oval(ctx, [sway, -64], 6.5, 8, skin);
  oval(ctx, [sway, -69], 6.6, 4.4, hair);
  oval(ctx, [sway - 5.2, -71], 3.1, 3.9, hair);
}

function drawRun(ctx: CanvasRenderingContext2D, time: number, uphill: boolean) {
  const cadence = time * (uphill ? 6.9 : 7.8);
  const bounce = Math.cos(cadence * 2) * 1.5;
  const hip: Point = [1, -35 + bounce];
  const shoulder: Point = [9, -56 + bounce];
  const lean = uphill ? 3 : 0;

  for (const side of [-1, 1]) {
    const phase = cadence + (side === 1 ? Math.PI : 0);
    const swing = Math.sin(phase);
    const thigh = swing * .72 + .12;
    const knee: Point = [hip[0] + 19 * Math.sin(thigh), hip[1] + 19 * Math.cos(thigh)];
    const shin = thigh - .15 - Math.max(0, Math.sin(phase - .45)) * 1.08;
    const foot: Point = [knee[0] + 17 * Math.sin(shin), knee[1] + 17 * Math.cos(shin)];
    stroke(ctx, [hip, knee, foot], side === 1 ? tracksuit : '#3d6356', side === 1 ? 8 : 7);
    shoe(ctx, foot);
    if (side === -1) {
      const arm = -swing * 8;
      stroke(ctx, [[shoulder[0], shoulder[1] + 2], [shoulder[0] + arm - 3, shoulder[1] + 13], [shoulder[0] + arm + 8, shoulder[1] + 7]], '#b98162', 5);
    }
  }

  ctx.beginPath();
  ctx.moveTo(shoulder[0] - 6, shoulder[1]);
  ctx.quadraticCurveTo(shoulder[0] + 1, shoulder[1] - 5, shoulder[0] + 5, shoulder[1] + 1);
  ctx.lineTo(hip[0] + 6, hip[1] + 1);
  ctx.quadraticCurveTo(hip[0], hip[1] + 4, hip[0] - 5, hip[1]);
  ctx.closePath();
  ctx.fillStyle = uphill ? '#f1d191' : '#d89571';
  ctx.fill();
  const arm = Math.sin(cadence) * 9;
  stroke(ctx, [shoulder, [shoulder[0] + arm - 5, shoulder[1] + 13], [shoulder[0] + arm + 8, shoulder[1] + 7]], skin, 5);
  stroke(ctx, [[10, -56 + bounce], [12 + lean, -64 + bounce]], skin, 5);
  oval(ctx, [13 + lean, -68 + bounce], 6.9, 7.5, skin);
  oval(ctx, [9 + lean, -72 + bounce], 6.1, 4.8, hair);
  oval(ctx, [4 + lean, -72 + bounce], 3.6, 4.5, hair);
  oval(ctx, [18 + lean, -67 + bounce], 2.4, 2, skin);
}

function drawTreadmill(ctx: CanvasRenderingContext2D, time: number) {
  stroke(ctx, [[-44, 4], [43, 4]], '#465953', 10);
  stroke(ctx, [[-44, 0], [43, 0]], '#243b36', 4);
  const spacing = 12;
  const step = time * 43 % spacing;
  for (let index = 0; index < 7; index++) {
    const x = -36 + index * spacing - step;
    if (x >= -43) stroke(ctx, [[x, 0], [x + 4, 0]], '#758c7c', 1.4);
  }
  stroke(ctx, [[40, 3], [40, -24], [32, -44]], '#657a68', 4);
  stroke(ctx, [[20, -42], [40, -42]], '#314a40', 4);
  stroke(ctx, [[36, -44], [44, -48]], '#a6b89a', 2);
}

interface FlatArtworkProps {
  mode: RunSceneArtwork;
  image: string;
}

export default function RunSceneFlatArtwork({ mode, image }: FlatArtworkProps) {
  const { crop, foot } = compositions[mode];
  const art = useRef<HTMLImageElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ink.current;
    const background = art.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !background || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const started = performance.now();
    let frame = 0;
    let width = 0;
    let height = 0;

    const draw = (now: number) => {
      if (!height || !width || !background.naturalWidth) return;
      const time = motion.matches ? 0 : (now - started) / 1000;
      const pixelRatio = canvas.width / width;
      const photoHeight = background.clientHeight;
      const scale = Math.max(width / background.naturalWidth, photoHeight / background.naturalHeight);
      const artWidth = background.naturalWidth * scale;
      const artHeight = background.naturalHeight * scale;
      const runnerScale = Math.min(artHeight / 250, 1.12);
      const incline = mode === 'incline-training';
      const x = (width - artWidth) * crop + foot[0] * artWidth;
      const y = (photoHeight - artHeight) / 2 + foot[1] * artHeight;

      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(runnerScale, runnerScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (mode === 'weekend-at-home') {
        oval(ctx, [0, 8], 49, 5, '#18292242');
        drawTreadmill(ctx, time);
        ctx.translate(-5, -1);
        drawRun(ctx, time, false);
      } else if (incline) {
        const stride = Math.sin(time * 1.2) * 2.4;
        ctx.translate(stride, -stride * .21);
        oval(ctx, [1, 0], 16, 3, '#22382755');
        drawRun(ctx, time, true);
      } else {
        oval(ctx, [0, 0], 22, 4, '#1c322a42');
        drawStretch(ctx, time);
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      draw(now);
      frame = window.requestAnimationFrame(tick);
    };
    const syncMotion = () => {
      window.cancelAnimationFrame(frame);
      draw(performance.now());
      if (!motion.matches) frame = window.requestAnimationFrame(tick);
    };
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const pixelRatio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      draw(performance.now());
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    background.addEventListener('load', resize);
    motion.addEventListener('change', syncMotion);
    resize();
    syncMotion();

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      background.removeEventListener('load', resize);
      motion.removeEventListener('change', syncMotion);
    };
  }, [crop, foot, image, mode]);

  return (
    <div className={styles.sceneFlatArtwork}>
      <img
        ref={art}
        src={image}
        alt=""
        style={{ objectPosition: `${crop * 100}% center` }}
        decoding="async"
        fetchPriority="high"
        draggable={false}
      />
      <canvas ref={ink} />
    </div>
  );
}
