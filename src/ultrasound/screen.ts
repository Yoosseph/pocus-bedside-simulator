/**
 * The ultrasound screen: draws an engine frame the way Yuriy's original app did — the sector
 * scaled to fit, its outline, the centimetre depth scale, the orientation dot on the indicator
 * side (abdominal convention: screen left), structure labels, and the machine-style header and
 * footer text. Imperative canvas drawing; React only hosts the canvas.
 */
import type { FrameResult } from './types';

export interface ScreenText {
  title: string;      // e.g. "Supine · Right flank"
  sub: string;        // case summary
  nearest: string;    // e.g. "≈ R kidney · long ★★★"
  nearestOk: boolean;
  frozen: boolean;
}

export interface Placement { ax: number; ay: number; s: number; R: number; half: number; yTop: number; D: number }

const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

export class UltrasoundScreen {
  private ctx: CanvasRenderingContext2D;
  private img = document.createElement('canvas');
  private imgCtx = this.img.getContext('2d')!;
  private frame: FrameResult | null = null;
  labels = true;
  text: ScreenText = { title: '', sub: '', nearest: '', nearestOk: false, frozen: false };
  geo: Placement | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** take a new frame (the pixels are copied into an offscreen canvas once) */
  setFrame(f: FrameResult) {
    this.frame = f;
    if (this.img.width !== f.W || this.img.height !== f.H) { this.img.width = f.W; this.img.height = f.H; }
    this.imgCtx.putImageData(new ImageData(new Uint8ClampedArray(f.rgba.buffer as ArrayBuffer, f.rgba.byteOffset, f.rgba.byteLength), f.W, f.H), 0, 0);
    this.draw();
  }

  /** the offscreen image (the 3D scan plane uses it as its texture) */
  get image(): HTMLCanvasElement { return this.img; }
  get current(): FrameResult | null { return this.frame; }

  draw() {
    const cv = this.canvas, ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w < 40 || h < 40) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the screen: near-black with a faint vignette, like a machine's display
    const bg = ctx.createRadialGradient(w / 2, h * 0.45, h * 0.1, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#0a0d10');
    bg.addColorStop(1, '#030405');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const f = this.frame;
    if (f) this.drawSector(ctx, f, w, h);
    this.drawText(ctx, w, h);
  }

  private placement(f: FrameResult, W: number, H: number): Placement {
    const top = 44, bot = 34, R = f.R || 0, half = f.half || Math.PI / 4, yTop = f.yTop || 0, D = f.depth;
    const wmm = 2 * (R + D) * Math.sin(half), hmm = R + D - yTop;
    const s = Math.min((W - 72) / wmm, (H - top - bot) / hmm);
    return { ax: W / 2, ay: top - yTop * s, s, R, half, yTop, D };
  }

  private drawSector(ctx: CanvasRenderingContext2D, f: FrameResult, W: number, H: number) {
    const g = this.placement(f, W, H);
    this.geo = g;
    const { ax, ay, s } = g, halfW = (f.W * f.px) / 2;
    ctx.save();
    // clip to the sector so the image's square corners never show
    ctx.beginPath();
    f.outline.forEach((q, k) => (k ? ctx.lineTo(ax + q[0] * s, ay + q[1] * s) : ctx.moveTo(ax + q[0] * s, ay + q[1] * s)));
    ctx.closePath();
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.img, ax - halfW * s, ay + g.yTop * s, f.W * f.px * s, f.H * f.px * s);
    ctx.restore();
    // sector outline
    ctx.strokeStyle = 'rgba(160,175,190,.30)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    f.outline.forEach((q, k) => (k ? ctx.lineTo(ax + q[0] * s, ay + q[1] * s) : ctx.moveTo(ax + q[0] * s, ay + q[1] * s)));
    ctx.closePath();
    ctx.stroke();
    // depth scale: a tick every centimetre from the skin, numbers every 5
    const sx = Math.min(W - 30, ax + (g.R + g.D) * Math.sin(g.half) * s + 12);
    ctx.fillStyle = '#7f8a96';
    ctx.font = `10px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let cm = 0; cm * 10 <= g.D; cm++) {
      const y = ay + (g.R + cm * 10) * s, major = cm % 5 === 0;
      ctx.fillRect(sx, y - 0.5, major ? 8 : 4, major ? 1.5 : 1);
      if (major && cm) ctx.fillText(String(cm), sx + 11, y);
    }
    // orientation dot: the side of the screen the probe's indicator points to (abdominal: left)
    const an = g.half * 0.8, rr = g.R + g.D * 0.06;
    ctx.fillStyle = '#f2ae2e';
    ctx.beginPath();
    ctx.arc(ax - (Math.sin(an) * rr * s + 9), ay + Math.cos(an) * rr * s + 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (this.labels) {
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const l of f.labels) {
        const x = ax + l.x * s, y = ay + l.y * s;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.strokeText(l.name, x, y);
        ctx.fillStyle = '#9fe3ff';
        ctx.fillText(l.name, x, y);
      }
    }
  }

  private drawText(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const t = this.text, f = this.frame;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0c35a';
    ctx.font = `600 13px ${MONO}`;
    ctx.fillText(t.title, 12, 20);
    ctx.fillStyle = '#7f8a96';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillText(t.sub, 12, 35);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfd6de';
    ctx.font = `11px ${MONO}`;
    ctx.fillText('◀ indicator left', W - 12, 20);
    if (t.frozen) {
      ctx.fillStyle = '#7fd3ff';
      ctx.fillText('❚❚ FROZEN', W - 12, 35);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = t.nearestOk ? '#7fe0a8' : '#7f8a96';
    ctx.font = `600 11.5px ${MONO}`;
    ctx.fillText(t.nearest, 12, H - 12);
    if (f) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cfd6de';
      ctx.font = `11px ${MONO}`;
      ctx.fillText(`${(f.depth / 10).toFixed(0)} cm`, W - 12, H - 12);
    }
  }

  /** a PNG of what is on the screen */
  toBlob(): Promise<Blob | null> {
    return new Promise((r) => this.canvas.toBlob(r, 'image/png'));
  }
}
