/**
 * Cinematic intro for the home hero: Earth from space flies in to the visitor's country, then hands over to the page.
 *
 * Imagery: NASA Blue Marble Next Generation through NASA GIBS (no key; CORS allowed). The whole-Earth picture is a
 * 2048 px Web Mercator copy kept in assets (GIBS tiles are sent "no-store", so the browser would refetch them on every
 * visit); sharper tiles for the chosen country are fetched live from GIBS (zoom 3..8, ~600 m per pixel at most).
 * Country positions: Natural Earth (public domain), reduced to assets/earth/countries.json.
 *
 * Plain WebGL 1, one full-screen shader: ray-traced sphere, day lighting, blue atmosphere, faint stars.
 */

export interface IntroCountry { code: string; name: string; lon: number; lat: number; w: number; h: number; }

const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/default/GoogleMapsCompatible_Level8';

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uDist; uniform float uLon; uniform float uLat; uniform float uFov; uniform float uTime;
uniform sampler2D uBase;
// two sharper layers of NASA tiles: the region around the country (mid) and what the camera sees at the end (near)
uniform sampler2D uMid; uniform vec4 uMidRect; uniform float uMidOn;
uniform sampler2D uNear; uniform vec4 uNearRect; uniform float uNearOn;
const float PI = 3.14159265;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, v.y * c + v.z * s, -v.y * s + v.z * c); }
vec3 layer(vec3 tex, vec2 uv, sampler2D s, vec4 r, float on){
  if (on <= 0.0) { return tex; }
  vec2 dq = (uv - r.xy) / (r.zw - r.xy);
  if (dq.x <= 0.0 || dq.x >= 1.0 || dq.y <= 0.0 || dq.y >= 1.0) { return tex; }
  float edge = smoothstep(0.0, 0.06, min(min(dq.x, 1.0 - dq.x), min(dq.y, 1.0 - dq.y)));
  return mix(tex, texture2D(s, dq).rgb, on * edge);
}
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
void main(){
  vec2 q = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec3 ro = vec3(0.0, 0.0, uDist);
  vec3 rd = normalize(vec3(q * tan(uFov * 0.5), -1.0));
  // space: deep navy with faint stars that fade as the camera comes close
  vec3 col = mix(vec3(0.004, 0.012, 0.035), vec3(0.01, 0.03, 0.08), gl_FragCoord.y / uRes.y);
  float star = step(0.9975, hash(floor(gl_FragCoord.xy / 1.5)));
  col += star * vec3(0.8) * clamp((uDist - 1.6) / 1.5, 0.0, 1.0);
  float b = dot(ro, rd); float c = dot(ro, ro) - 1.0; float h = b * b - c;
  // closest approach of the ray to the centre: atmosphere glow around the limb
  float dmin = length(ro - rd * b);
  vec3 atm = vec3(0.30, 0.62, 1.0);
  if (h > 0.0) {
    float t = -b - sqrt(h);
    vec3 n = normalize(ro + rd * t);                       // camera space normal
    vec3 e = rotY(rotX(n, uLat), uLon);                    // earth space (target faces the camera)
    float lat = asin(clamp(e.y, -1.0, 1.0)); float lon = atan(e.x, e.z);
    float u = (lon + PI) / (2.0 * PI);
    float ml = clamp(lat, -1.4844, 1.4844);
    float v = (1.0 - log(tan(PI * 0.25 + ml * 0.5)) / PI) * 0.5;
    vec3 tex = texture2D(uBase, vec2(u, v)).rgb;
    tex = layer(tex, vec2(u, v), uMid, uMidRect, uMidOn);
    tex = layer(tex, vec2(u, v), uNear, uNearRect, uNearOn);
    tex += vec3(0.0, 0.02, 0.06) * (1.0 - smoothstep(0.0, 0.12, length(tex)));   // oceans: a touch of blue
    vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
    float diff = 0.32 + 1.0 * max(dot(n, L), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    col = tex * diff + atm * rim * 0.75;
  } else {
    col += atm * exp(-(dmin - 1.0) * 26.0) * 0.85;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mercX = (lon: number) => (lon + 180) / 360;
const mercY = (lat: number) => { const r = Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180; return (1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2; };

export class EarthIntro {
  private gl: WebGLRenderingContext;
  private prog!: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  /** fade-in amount of each sharper layer once its tiles are in (0 = not loaded) */
  private ready = { mid: false, near: false };
  private on = { mid: 0, near: 0 };
  private raf = 0;
  private start = 0;
  private exitAt = 0;               // time the zoom-out started (scroll / skip), 0 while flying in
  private exitFrom = { lon: 0, lat: 0, dist: 3 };
  private cur = { lon: 0, lat: 0, dist: 4 };
  private readonly fov = 40 * Math.PI / 180;
  private readonly endDist: number;
  readonly duration = 6400;         // ms until the fly-in settles

  constructor(private canvas: HTMLCanvasElement, private country: IntroCountry, private onDone: () => void) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) as WebGLRenderingContext | null;
    if (!gl) { throw new Error('no webgl'); }
    this.gl = gl;
    // how close to come: the country (with some margin) fills about 60 % of the screen height
    const span = Math.max(country.h, country.w * Math.cos(country.lat * Math.PI / 180), 1.2) * Math.PI / 180;
    this.endDist = Math.min(2.6, Math.max(1.06, 1 + (span * 0.5) / (0.6 * Math.tan(this.fov / 2))));
    this.build();
  }

  static supported(): boolean {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl')); } catch { return false; }
  }

  private build(): void {
    const gl = this.gl;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(s) || 'shader'); } return s; };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error('link'); }
    this.prog = p; gl.useProgram(p);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uDist', 'uLon', 'uLat', 'uFov', 'uTime', 'uBase', 'uMid', 'uMidRect', 'uMidOn', 'uNear', 'uNearRect', 'uNearOn'].forEach(n => this.u[n] = gl.getUniformLocation(p, n));
    gl.uniform1i(this.u['uBase'], 0); gl.uniform1i(this.u['uMid'], 1); gl.uniform1i(this.u['uNear'], 2);
  }

  private texture(unit: number, img: TexImageSource, repeat: boolean): WebGLTexture {
    const gl = this.gl; const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  setBase(img: HTMLImageElement): void { this.texture(0, img, true); }

  /** Sharper NASA tiles, best effort (the intro never waits for them): the region around the country, then the final view. */
  loadDetail(): void {
    const c = this.country;
    const coslat = Math.max(0.3, Math.cos(c.lat * Math.PI / 180));
    const aspect = Math.max(1, (this.canvas.clientWidth || 16) / (this.canvas.clientHeight || 9));
    // near: everything the camera sees when the fly-in settles, plus a margin
    const halfH = (this.endDist - 1) * Math.tan(this.fov / 2) * 180 / Math.PI;
    const nearH = Math.max(halfH * 2 * 1.35, c.h * 1.4, 1.5);
    const nearW = Math.max(nearH * aspect / coslat, c.w * 1.4, 1.5);
    // mid: the wider region seen half-way through the dive
    const midH = Math.min(70, Math.max(nearH * 4, 24)), midW = Math.min(110, midH * aspect / coslat);
    this.loadLayer('mid', 1, midW, midH, 2048, 6);
    this.loadLayer('near', 2, nearW, nearH, 2048, 8);
  }

  private loadLayer(name: 'mid' | 'near', unit: number, wDeg: number, hDeg: number, px: number, maxZ: number): void {
    const c = this.country;
    const x0 = mercX(c.lon - wDeg / 2), x1 = mercX(c.lon + wDeg / 2);
    const y0 = mercY(c.lat + hDeg / 2), y1 = mercY(c.lat - hDeg / 2);
    if (x0 < 0 || x1 > 1) { return; }                              // across the date line: the base picture is enough
    const z = Math.max(3, Math.min(maxZ, Math.floor(Math.log2(px / ((x1 - x0) * 256)))));
    const n = 2 ** z;
    const tx0 = Math.floor(x0 * n), tx1 = Math.floor(x1 * n), ty0 = Math.floor(y0 * n), ty1 = Math.min(n - 1, Math.floor(y1 * n));
    const cols = tx1 - tx0 + 1, rows = ty1 - ty0 + 1;
    if (z <= 3 || cols * rows > 80) { return; }                    // nothing to gain over the base picture
    const cv = document.createElement('canvas'); cv.width = cols * 256; cv.height = rows * 256;
    const ctx = cv.getContext('2d'); if (!ctx) { return; }
    let left = cols * rows, failed = 0;
    const done = () => {
      if (--left > 0 || failed > 0 || !this.raf) { return; }       // only a complete picture, and only while playing
      this.texture(unit, cv, false);
      this.gl.useProgram(this.prog);
      this.gl.uniform4f(this.u[name === 'mid' ? 'uMidRect' : 'uNearRect'], tx0 / n, ty0 / n, (tx1 + 1) / n, (ty1 + 1) / n);
      this.ready[name] = true;
    };
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = () => { ctx.drawImage(img, (tx - tx0) * 256, (ty - ty0) * 256); done(); };
        img.onerror = () => { failed++; done(); };
        img.src = `${GIBS}/${z}/${ty}/${tx}.jpeg`;
      }
    }
  }
  play(): void { this.start = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); }

  /** zoom back out to the whole Earth (scroll / skip), then finish */
  exit(): void {
    if (this.exitAt || !this.raf) { return; }
    this.exitAt = performance.now();
    this.exitFrom = { ...this.cur };
  }

  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }

  private frame(now: number): void {
    const c = this.country;
    const t = now - this.start;
    if (this.exitAt) {
      const k = ease(clamp01((now - this.exitAt) / 900));
      this.cur = { lon: this.exitFrom.lon - k * 25, lat: this.exitFrom.lat * (1 - k * 0.6), dist: this.exitFrom.dist + (4.2 - this.exitFrom.dist) * k };
      if (k >= 1) { this.stop(); this.onDone(); return; }
    } else {
      const turn = ease(clamp01(t / 4800));                          // the Earth turns the country towards us
      const zoom = ease(clamp01((t - 1100) / 4300));                 // then the camera dives in
      this.cur = { lon: c.lon - 150 * (1 - turn), lat: c.lat * turn, dist: 4.0 + (this.endDist - 4.0) * zoom };
      if (this.ready.mid) { this.on.mid = Math.min(1, this.on.mid + 0.03); }
      if (this.ready.near) { this.on.near = Math.min(1, this.on.near + 0.03); }
      if (t > this.duration) { this.stop(); this.onDone(); return; }
    }
    this.draw(now);
    this.raf = requestAnimationFrame(n => this.frame(n));
  }

  private draw(now: number): void {
    const gl = this.gl, cv = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u['uRes'], w, h);
    gl.uniform1f(this.u['uDist'], this.cur.dist);
    gl.uniform1f(this.u['uLon'], this.cur.lon * Math.PI / 180);
    gl.uniform1f(this.u['uLat'], this.cur.lat * Math.PI / 180);
    gl.uniform1f(this.u['uFov'], this.fov);
    gl.uniform1f(this.u['uTime'], now / 1000);
    gl.uniform1f(this.u['uMidOn'], this.on.mid);
    gl.uniform1f(this.u['uNearOn'], this.on.near);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
