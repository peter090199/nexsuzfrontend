import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostBinding, HostListener, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { detectCountry } from 'src/app/ComponentSharedUI/country-picker/country-picker.component';
import { EarthIntro, IntroCountry } from './earth-intro';

import { INTRO_SEEN_KEY as INTRO_SEEN } from 'src/app/services/Global/session-storage';   // also set by logout: no intro after it

type LonLat = [number, number];

/** Rough continent outlines (longitude, latitude). Only used to place the dots of the decorative globe. */
const LAND: LonLat[][] = [
  // North America
  [[-168, 66], [-162, 70], [-140, 70], [-120, 72], [-95, 72], [-80, 68], [-65, 62], [-55, 52], [-66, 45], [-70, 42], [-76, 38], [-81, 31], [-80, 25], [-84, 30], [-90, 29], [-97, 26], [-97, 20], [-90, 16], [-83, 10], [-79, 8], [-86, 14], [-95, 16], [-105, 20], [-110, 24], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-130, 55], [-140, 60], [-150, 60], [-158, 57], [-165, 60]],
  // Greenland, Iceland
  [[-55, 60], [-45, 60], [-20, 70], [-20, 80], [-40, 83], [-65, 80], [-70, 77], [-55, 70]],
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  // South America
  [[-80, 8], [-72, 12], [-60, 10], [-50, 0], [-35, -5], [-38, -15], [-48, -25], [-58, -35], [-65, -42], [-68, -52], [-75, -50], [-73, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 2]],
  // Europe, Britain
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [10, 58], [5, 62], [15, 68], [25, 71], [40, 68], [45, 60], [40, 45], [28, 41], [26, 38], [20, 40], [15, 38], [12, 44], [8, 44], [3, 43], [-2, 36]],
  [[-5, 50], [1, 51], [0, 53], [-2, 57], [-5, 58], [-6, 55], [-4, 53]],
  // Africa, Madagascar
  [[-17, 15], [-17, 21], [-10, 30], [-6, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [42, -2], [40, -15], [35, -25], [28, -34], [18, -34], [12, -18], [9, -2], [5, 5], [-8, 5], [-15, 10]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  // Asia
  [[26, 40], [36, 36], [35, 30], [43, 12], [52, 16], [58, 22], [62, 25], [67, 24], [73, 20], [77, 8], [80, 15], [88, 22], [95, 16], [98, 8], [103, 2], [105, 10], [109, 12], [108, 20], [117, 23], [122, 30], [120, 38], [126, 40], [130, 43], [140, 48], [142, 55], [155, 60], [163, 62], [175, 65], [180, 68], [170, 70], [140, 73], [110, 77], [80, 73], [68, 70], [60, 68], [50, 67], [45, 60], [40, 45], [32, 45], [28, 42]],
  // Japan, Philippines, Borneo, Sumatra, New Guinea
  [[130, 31], [136, 34], [141, 38], [142, 44], [140, 41], [135, 35]],
  [[120, 18], [126, 8], [122, 7], [119, 10]],
  [[109, 1], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[95, 5], [106, -6], [104, -6], [95, 2]],
  [[131, -1], [141, -2], [150, -10], [141, -9], [133, -4]],
  // Australia, New Zealand
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [135, -35], [129, -32], [115, -34]],
  [[172, -34], [178, -38], [174, -41], [167, -46], [172, -41]],
];

/** Cities the network links (professionals around the world). */
const CITIES: LonLat[] = [
  [121, 14.6], [-74, 40.7], [-0.1, 51.5], [139.7, 35.7], [103.8, 1.35], [151.2, -33.9], [-46.6, -23.5],
  [77.2, 28.6], [55.3, 25.2], [-122.4, 37.8], [28, -26.2], [13.4, 52.5], [-99.1, 19.4], [114.2, 22.3],
];
const LINKS: [number, number][] = [[0, 3], [0, 4], [0, 13], [0, 9], [3, 9], [9, 1], [1, 2], [2, 11], [2, 8], [8, 7], [7, 4], [4, 5], [5, 0], [1, 6], [6, 10], [10, 8], [1, 12], [12, 9], [13, 7], [11, 8]];

@Component({
  selector: 'app-homesection',
  templateUrl: './homesection.component.html',
  styleUrls: ['./homesection.component.css']
})
export class HomesectionComponent implements OnInit, AfterViewInit, OnDestroy {
  // ---------- cinematic intro (Earth from space -> the visitor's country -> the hero) ----------
  @ViewChild('intro') introRef?: ElementRef<HTMLCanvasElement>;
  /** overlay on screen (also holds the hero's own entrance animation until it hands over) */
  @HostBinding('class.intro-playing') introShown = false;
  introFading = false;
  introCountry = '';
  private intro?: EarthIntro;
  private introTimers: any[] = [];
  private introEnded = false;
  private readonly introKeys = ['ArrowDown', 'PageDown', ' ', 'End', 'Escape'];

  @ViewChild('earth') earthRef?: ElementRef<HTMLCanvasElement>;

  private dots: [number, number, number][] = [];     // unit-sphere x, y, z of every land dot
  private cities: [number, number, number][] = [];
  private raf = 0;
  private spin = 0;                // radians, grows with time
  private speed = 1;               // eases towards 1 (normal) or 3 (hover)
  private hover = false;
  private scrollTurn = 0;          // radians added by scrolling
  private scrollEl: HTMLElement | null = null;
  private visible = true;
  private io?: IntersectionObserver;
  private last = 0;
  private reduced = false;
  private readonly onScroll = () => { this.scrollTurn = (this.scrollEl?.scrollTop || 0) * 0.0025; if (this.reduced) { this.draw(); } };

  constructor(private zone: NgZone, private host: ElementRef<HTMLElement>, private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    // once per browser session, only when the page opens on Home, never with reduced motion or without WebGL
    let seen = false;
    try { seen = !!sessionStorage.getItem(INTRO_SEEN); } catch { /* storage blocked */ }
    const hash = (typeof location !== 'undefined' ? location.hash : '') || '';
    const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.introShown = !seen && (hash === '' || hash === '#home-section') && !reduced && EarthIntro.supported();
  }

  /** the visitor's country: their own choice in the menu, else this device's settings, else the Philippines */
  private introCountryCode(): string {
    let code = '';
    try { code = localStorage.getItem('country') || ''; } catch { /* storage blocked */ }
    if (!code) {
      try { code = detectCountry(navigator.languages || [navigator.language], Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch { code = ''; }
    }
    return (code || 'PH').toUpperCase();
  }

  private startIntro(): void {
    const canvas = this.introRef?.nativeElement;
    if (!canvas) { this.endIntro(true); return; }
    // slow connection: if the Earth is not ready in 2.5 s, go straight to the page
    this.introTimers.push(setTimeout(() => { if (!this.intro) { this.endIntro(true); } }, 2500));
    const code = this.introCountryCode();
    const base = new Image();
    const baseReady = new Promise<void>((ok, bad) => { base.onload = () => ok(); base.onerror = () => bad(); });
    base.src = 'assets/earth/blue-marble-2048.webp';
    const list = fetch('assets/earth/countries.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    Promise.all([baseReady, list]).then(([, data]: [void, any]) => {
      if (this.introEnded) { return; }
      const row = data[code] || data['PH'] || ['Philippines', 122.47, 11.2, 9.62, 15.78];
      const named = (Intl as any).DisplayNames ? new (Intl as any).DisplayNames([navigator.language || 'en'], { type: 'region' }).of(code) : '';
      const country: IntroCountry = { code, name: (data[code] && named) || row[0], lon: row[1], lat: row[2], w: row[3], h: row[4] };
      this.zone.run(() => { this.introCountry = country.name; this.cdr.markForCheck(); });
      this.zone.runOutsideAngular(() => {
        try {
          this.intro = new EarthIntro(canvas, country, () => this.zone.run(() => this.endIntro(false)));
          this.intro.setBase(base);
          this.intro.loadDetail();
          this.intro.play();
          try { sessionStorage.setItem(INTRO_SEEN, '1'); } catch { /* storage blocked */ }
        } catch { this.zone.run(() => this.endIntro(true)); }
      });
    }).catch(() => this.zone.run(() => this.endIntro(true)));
  }

  /** Skip button: straight to the page */
  skipIntro(): void { this.endIntro(true); }

  /** scrolling (or a scroll key) during the intro: zoom back out to the Earth, then hand over */
  private introScroll = (e: Event) => {
    if (!this.introShown || this.introFading) { return; }
    if (e.type !== 'keydown' || this.introKeys.includes((e as KeyboardEvent).key)) {
      if (e.cancelable) { e.preventDefault(); }
      if (this.intro) { this.intro.exit(); } else { this.zone.run(() => this.endIntro(true)); }
    }
  };

  private endIntro(quick: boolean): void {
    if (this.introEnded) { return; }
    this.introEnded = true;
    this.introTimers.forEach(t => clearTimeout(t));
    this.removeIntroListeners();
    this.introFading = true;                                  // overlay fades; the hero's own entrance starts under it
    this.introTimers.push(setTimeout(() => { this.intro?.stop(); this.introShown = false; this.cdr.markForCheck(); }, quick ? 450 : 1000));
    this.cdr.markForCheck();
  }

  private removeIntroListeners(): void {
    window.removeEventListener('wheel', this.introScroll);
    window.removeEventListener('touchmove', this.introScroll);
    window.removeEventListener('keydown', this.introScroll);
  }

  @HostListener('mouseenter') onEnter(): void { this.hover = true; }
  @HostListener('mouseleave') onLeave(): void { this.hover = false; }
  @HostListener('window:resize') onResize(): void { this.size(); if (this.reduced) { this.draw(); } }

  ngAfterViewInit(): void {
    if (this.introShown) {
      window.addEventListener('wheel', this.introScroll, { passive: false });
      window.addEventListener('touchmove', this.introScroll, { passive: false });
      window.addEventListener('keydown', this.introScroll);
      this.startIntro();
    }
    const canvas = this.earthRef?.nativeElement;
    if (!canvas || !canvas.getContext) { return; }
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.build();
    this.size();
    this.scrollEl = this.host.nativeElement.closest('.page-content');
    this.scrollEl?.addEventListener('scroll', this.onScroll, { passive: true });
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(e => { this.visible = e[0]?.isIntersecting ?? true; });
      this.io.observe(canvas);
    }
    if (this.reduced) { this.draw(); return; }
    this.zone.runOutsideAngular(() => { this.raf = requestAnimationFrame(t => this.frame(t)); });
  }

  ngOnDestroy(): void {
    this.introEnded = true;
    this.introTimers.forEach(t => clearTimeout(t));
    this.removeIntroListeners();
    this.intro?.stop();
    cancelAnimationFrame(this.raf);
    this.io?.disconnect();
    this.scrollEl?.removeEventListener('scroll', this.onScroll);
  }

  private static toXYZ(lon: number, lat: number): [number, number, number] {
    const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
    return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
  }

  private static inside(lon: number, lat: number, poly: LonLat[]): boolean {
    let inn = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) { inn = !inn; }
    }
    return inn;
  }

  /** one dot every ~2.4 degrees on land, evenly spaced on the sphere */
  private build(): void {
    const step = 2.4;
    for (let lat = -58; lat <= 82; lat += step) {
      const lonStep = step / Math.max(0.25, Math.cos(lat * Math.PI / 180));
      for (let lon = -180; lon < 180; lon += lonStep) {
        if (LAND.some(p => HomesectionComponent.inside(lon, lat, p))) { this.dots.push(HomesectionComponent.toXYZ(lon, lat)); }
      }
    }
    this.cities = CITIES.map(([lo, la]) => HomesectionComponent.toXYZ(lo, la));
  }

  private size(): void {
    const c = this.earthRef?.nativeElement; if (!c) { return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
  }

  private frame(t: number): void {
    const dt = this.last ? Math.min(t - this.last, 50) : 16; this.last = t;
    this.speed += ((this.hover ? 3 : 1) - this.speed) * 0.05;
    this.spin += dt * 0.00006 * this.speed;
    if (this.visible) { this.draw(t); }
    this.raf = requestAnimationFrame(n => this.frame(n));
  }

  private draw(t = 0): void {
    const c = this.earthRef?.nativeElement; const ctx = c?.getContext('2d'); if (!c || !ctx) { return; }
    const w = c.width, h = c.height, dpr = c.clientWidth ? w / c.clientWidth : 1;
    ctx.clearRect(0, 0, w, h);
    // full width: the globe is as wide as the hero, its upper half rising behind the content
    const r = (c.clientWidth < 768 ? w * 0.75 : w * 0.5);
    const cx = w / 2, cy = h / 2 + r * 0.62;
    const rot = this.spin + this.scrollTurn - 1.9;            // start with Asia-Pacific facing the visitor
    const tilt = -0.32 - Math.min(this.scrollTurn * 0.15, 0.2);
    const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
    const project = (p: [number, number, number]): [number, number, number] => {
      const x = p[0] * cr + p[2] * sr, z0 = -p[0] * sr + p[2] * cr;
      const y = p[1] * ct - z0 * st, z = p[1] * st + z0 * ct;
      return [cx + x * r, cy - y * r, z];
    };
    const glow = this.hover ? 1 : 0.8;

    // rim and soft atmosphere (white only)
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * glow})`; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r + 10 * dpr, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 14 * dpr; ctx.stroke();

    // land dots (front side only, brighter towards the centre)
    const s = 2.6 * dpr;
    for (const d of this.dots) {
      const [x, y, z] = project(d); if (z <= 0) { continue; }
      ctx.fillStyle = `rgba(255,255,255,${(0.28 + z * 0.62) * glow})`;
      ctx.beginPath(); ctx.arc(x, y, s / 2, 0, Math.PI * 2); ctx.fill();
    }

    // network links as arcs above the surface, with a travelling pulse
    const pts = this.cities.map(project);
    ctx.lineWidth = 1.3 * dpr;
    LINKS.forEach(([a, b], i) => {
      const A = this.cities[a], B = this.cities[b];
      let prev: [number, number, number] | null = null;
      const pulse = ((t * 0.00035 * this.speed + i * 0.17) % 1);
      for (let k = 0; k <= 24; k++) {
        const f = k / 24, lift = 1 + Math.sin(Math.PI * f) * 0.12;
        let v: [number, number, number] = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f];
        const len = Math.hypot(v[0], v[1], v[2]) || 1; v = [v[0] / len * lift, v[1] / len * lift, v[2] / len * lift];
        const q = project(v);
        if (prev && q[2] > 0 && prev[2] > 0) {
          ctx.strokeStyle = `rgba(255,255,255,${0.25 * glow + (Math.abs(f - pulse) < 0.06 ? 0.6 : 0)})`;
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        }
        prev = q;
      }
    });

    // professionals: glowing points with a pulse ring
    pts.forEach(([x, y, z], i) => {
      if (z <= 0) { return; }
      const ph = ((t * 0.0006 + i * 0.37) % 1);
      ctx.beginPath(); ctx.arc(x, y, (4 + ph * 14) * dpr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${(1 - ph) * 0.5 * z})`; ctx.lineWidth = 1.2 * dpr; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, (this.hover ? 4.5 : 3.2) * dpr, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.6 + z * 0.4})`; ctx.fill();
    });
  }
}
