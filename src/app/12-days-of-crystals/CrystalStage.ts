/**
 * The crystal, in three.js (Andre 2026-12-07). Our own faceted hex crystal
 * (the MakersForge hexagon, drawn out into a gem) in heat and spectrum
 * colours, on a deep heat-glow stage.
 *
 *   idle      floats and turns, embers rise, a warm heart inside the glass
 *   start()   the first tap: it spins up slowly, the light builds, it cracks
 *   release() once the reel lands: the heart turns the reward's colour, then
 *             it shatters in that colour (shards, sparks, a hex shockwave)
 *
 * Andre 2026-12-07: one sharp cut (no edge lines), warm glass not white,
 * softer light, no white flash.
 *
 * Two crystals on arrival (choose()): theirs (amber) and a gift one (violet),
 * side by side. focusOwn() sends the gift one away and brings theirs to the
 * centre for the opening; focusGift() does the opposite for gifting;
 * giftSent() lifts the gift one away and brings theirs back.
 *   opened()  straight to the after-state (a returning visitor)
 *
 * Reduced motion: no shake or spin, release() fades straight to the after-state.
 */
import * as THREE from "three";
import { spinUp } from "@/lib/crystalEvent";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";

type Opts = { reduced?: boolean; onFlash?: () => void; compact?: boolean };
type Shard = { obj: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3 };

/** The gem's profile, turned through six steps: a hex prism drawn to a point at both ends. */
const PROFILE: [number, number][] = [
  [0, -1.72],
  [0.62, -0.92],
  [0.8, 0.42],
  [0.56, 1.1],
  [0, 1.92],
];
const WARM = new THREE.Color("#ffb347");

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function stageTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(256, 230, 10, 256, 256, 360);
  r.addColorStop(0, "#b83600");
  r.addColorStop(0.45, "#6e1c00");
  r.addColorStop(1, "#2a0a00");
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A thin prism from one face of the gem, so shards have some depth. */
function prism(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, depth: number) {
  const centre = a.clone().add(b).add(c).divideScalar(3);
  const n = new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()).multiplyScalar(-depth);
  const [A, B, C] = [a, b, c].map((p) => p.clone().sub(centre));
  const [D, E, F] = [A, B, C].map((p) => p.clone().add(n).multiplyScalar(0.7));
  const tri = [A, B, C, F, E, D, A, D, E, A, E, B, B, E, F, B, F, C, C, F, D, C, D, A];
  const g = new THREE.BufferGeometry().setFromPoints(tri);
  g.computeVertexNormals();
  return { g, centre };
}

/**
 * A red ribbon round the crystal's waist and a bow on the front (Andre
 * 2026-12-07: festive, both crystals). Hex band matches the cut; the bow is
 * two loops, a knot and two tails.
 */
function ribbonAndBow(mat: THREE.Material) {
  const g = new THREE.Group();
  // The waist: the profile runs from r 0.62 at y -0.92 to r 0.8 at y 0.42
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * 1.035, 0.768 * 1.035, 0.26, 6, 1, true), mat);
  band.position.y = 0.27;
  g.add(band);
  const bow = new THREE.Group();
  const loop = new THREE.TorusGeometry(0.17, 0.05, 10, 28);
  for (const side of [-1, 1]) {
    const l = new THREE.Mesh(loop, mat);
    l.position.set(side * 0.17, 0.05, 0);
    l.rotation.z = side * -0.45;
    l.scale.set(1.15, 0.72, 0.6);
    bow.add(l);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.32, 0.025), mat);
    tail.position.set(side * 0.08, -0.19, 0.01);
    tail.rotation.z = side * 0.32;
    bow.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), mat);
  knot.scale.set(1, 0.85, 0.8);
  bow.add(knot);
  bow.position.set(0, 0.27, 0.8 * 1.035 + 0.05);
  g.add(bow);
  return g;
}

export class CrystalStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private clock = new THREE.Clock();
  private glow = glowTexture();
  private disposables: { dispose: () => void }[] = [];

  private gem = new THREE.Group();
  /** The gift crystal (violet), shown side by side with theirs on arrival. */
  private giftGem = new THREE.Group();
  /** The personal gift tag (setTag), following the gem without its spin. */
  private tagHolder: THREE.Group | null = null;
  private layout: "single" | "choose" | "gift" | "sent" = "single";
  private lay = { ownX: 0, ownS: 1, giftX: 8, giftY: 0, giftS: 0, moons: 1 };
  private visW = 4;
  private crystal: THREE.Mesh;
  private core: THREE.Mesh;
  private coreLight: THREE.PointLight;
  private halo: THREE.Sprite;
  private rings: THREE.Mesh[] = [];
  /** The standing hex frames behind the reward, after the shatter. */
  private crown: THREE.Mesh[] = [];
  private crownT = 0;
  private moons: { m: THREE.Mesh; r: number; a: number; y: number; s: number }[] = [];
  private embers: THREE.Points;
  private emberSpeed: Float32Array;
  private tris: THREE.Triangle[] = [];
  private cracks: Line2[] = [];
  private crackMat: LineMaterial;

  private shards: Shard[] = [];
  private shardMat: THREE.MeshStandardMaterial;
  private burst: { pts: THREE.Points; vel: Float32Array; t: number } | null = null;
  private waves: { m: THREE.Mesh; t: number; d: number }[] = [];

  private tint = WARM.clone();
  private target = WARM.clone();
  private spin = 0.45;
  private spinTarget = 0.45;
  private charge = 0;
  private chargeTarget = 0;
  private punch = 0;
  private punchV = 0;
  private shake = 0;
  private bloomBase = 0.62;
  private dist = 9;
  private phase: "idle" | "charging" | "landing" | "release" | "open" = "idle";
  private landAt = 0;
  private landDur = 3;
  private chargeAt = 0;
  private releaseAt = 0;
  private releaseDone: (() => void) | null = null;
  private raf = 0;
  private ro: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: Opts = {},
  ) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.75 : 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(r);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    const bg = stageTexture();
    this.scene.background = bg;
    this.disposables.push(bg, this.glow);

    // Lights: warm key, a cool violet rim from behind (a hint of the spectrum)
    const key = new THREE.DirectionalLight("#ffd2a1", 1.3);
    key.position.set(-3, 4, 5);
    const rim = new THREE.DirectionalLight("#9b7bff", 1.5);
    rim.position.set(4, 1, -4);
    const rim2 = new THREE.DirectionalLight("#3bb3ff", 1.1);
    rim2.position.set(-4, -2, -3);
    this.scene.add(key, rim, rim2, new THREE.AmbientLight("#ff8a4a", 0.25));

    // The gem
    const geo = new THREE.LatheGeometry(
      PROFILE.map(([x, y]) => new THREE.Vector2(x, y)),
      6,
    ).toNonIndexed();
    geo.computeVertexNormals();
    const glass = new THREE.MeshPhysicalMaterial({
      // The holiday crystal: dark forest green glass, a warm gold heart (Andre 2026-12-07)
      color: "#5cc98a",
      metalness: 0,
      roughness: 0.09,
      transmission: 0.94,
      thickness: 2.2,
      ior: 2.0,
      dispersion: 0.4,
      attenuationColor: new THREE.Color("#0b5d33"),
      attenuationDistance: 0.85,
      emissive: new THREE.Color("#06341d"),
      emissiveIntensity: 0.5,
      iridescence: 1,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [180, 720],
      // Glints kept warm and soft (Andre 2026-12-07: bright white flashes were jarring)
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.45,
      specularColor: new THREE.Color("#ffcf9a"),
      flatShading: true,
      specularIntensity: 0.6,
    });
    this.crystal = new THREE.Mesh(geo, glass);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i += 3) {
      const t = new THREE.Triangle(
        new THREE.Vector3().fromBufferAttribute(pos, i),
        new THREE.Vector3().fromBufferAttribute(pos, i + 1),
        new THREE.Vector3().fromBufferAttribute(pos, i + 2),
      );
      if (t.getArea() > 1e-4) this.tris.push(t);
    }
    this.core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.36, 1),
      new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.coreLight = new THREE.PointLight(WARM, 8, 2.1, 2);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: WARM, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.halo.scale.setScalar(6.5);
    this.halo.position.z = -1.2;
    const ribbon = new THREE.MeshPhysicalMaterial({ color: "#a8001a", roughness: 0.42, metalness: 0, sheen: 0.6, sheenColor: new THREE.Color("#ff3b3b"), sheenRoughness: 0.5, clearcoat: 0.25, envMapIntensity: 0.8 });
    this.disposables.push(ribbon);
    this.gem.add(this.crystal, this.core, this.coreLight, ribbonAndBow(ribbon));
    this.scene.add(this.halo, this.gem);

    // The gift crystal: the same cut in violet glass (the spectrum's cool end), its own glowing heart
    const violet = glass.clone();
    // Its own violet glow, so the orange stage behind doesn't turn the glass grey
    violet.color.set("#c9b2ff");
    violet.attenuationColor.set("#7c3aed");
    violet.attenuationDistance = 0.7;
    violet.emissive.set("#6d28d9");
    violet.emissiveIntensity = 0.45;
    violet.specularColor.set("#a68bff");
    violet.specularIntensity = 0.4;
    violet.envMapIntensity = 1.1;
    violet.clearcoat = 0.15;
    const giftCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#8b5cf6").multiplyScalar(0.9), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.giftGem.add(new THREE.Mesh(geo, violet), giftCore, new THREE.PointLight("#a78bfa", 2.2, 2.1, 2), ribbonAndBow(ribbon));
    this.giftGem.scale.setScalar(0.001);
    this.giftGem.position.x = 8;
    this.scene.add(this.giftGem);
    this.disposables.push(violet);

    // Small gems orbiting the base
    const moonGlass = glass.clone();
    moonGlass.envMapIntensity = 0.85;
    this.disposables.push(moonGlass);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(geo, moonGlass);
      const s = 0.2 + Math.random() * 0.16;
      m.scale.setScalar(s);
      this.moons.push({ m, r: 1.55 + Math.random() * 0.5, a: (i / 5) * Math.PI * 2, y: -1.3 + Math.random() * 0.9, s });
      this.scene.add(m);
    }

    // Two hex rings on the floor (the MakersForge hexagon)
    for (const [rad, w, op] of [
      [1.8, 0.09, 0.85],
    ] as const) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rad - w, rad, 6, 1),
        new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(2.5), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -2.05;
      this.rings.push(ring);
      this.scene.add(ring);
    }
    this.makeCandles();

    // Embers rising through the stage
    const N = opts.compact ? 140 : 240;
    const ep = new Float32Array(N * 3);
    const ec = new Float32Array(N * 3);
    this.emberSpeed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 0.8 + Math.random() * 3.6;
      ep.set([Math.cos(a) * rr, -3 + Math.random() * 6.5, Math.sin(a) * rr - 0.5], i * 3);
      const c = WARM.clone().lerp(new THREE.Color("#ff5d00"), Math.random()).multiplyScalar(1.6);
      ec.set([c.r, c.g, c.b], i * 3);
      this.emberSpeed[i] = 0.15 + Math.random() * 0.45;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.BufferAttribute(ep, 3));
    eg.setAttribute("color", new THREE.BufferAttribute(ec, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ size: 0.11, map: this.glow, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.embers);

    this.crackMat = new LineMaterial({ color: 0xffffff, linewidth: 1.8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.crackMat.color.copy(WARM).multiplyScalar(3);
    this.shardMat = new THREE.MeshStandardMaterial({ color: "#fff1e2", emissive: WARM, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, flatShading: true, transparent: true, side: THREE.DoubleSide });
    this.disposables.push(this.crackMat, this.shardMat, glass, geo);

    // Post: bloom makes the light feel hot
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), this.bloomBase, 0.5, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    this.resize();
    if (opts.reduced) this.spin = this.spinTarget = 0.12;
    this.loop();
  }

  private resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // Fit the gem and its moons: by height on wide screens, by width on phones.
    // Sized so the title sits above the gem and the reel below it (Andre 2026-12-07).
    const visH = Math.max(this.opts.compact ? 9.6 : 8.2, (this.opts.compact ? 5.6 : 4.6) / this.camera.aspect);
    this.visW = visH * this.camera.aspect;
    this.dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.updateProjectionMatrix();
    const px = this.renderer.getPixelRatio();
    this.crackMat.resolution.set(w * px, h * px);
  }

  /** A point on the gem's surface in the direction dir (local space), and its face normal. */
  private surface(dir: THREE.Vector3) {
    const ray = new THREE.Ray(dir.clone().multiplyScalar(5), dir.clone().negate());
    const hit = new THREE.Vector3();
    let best: { p: THREE.Vector3; n: THREE.Vector3; d: number } | null = null;
    for (const t of this.tris) {
      if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) {
        const d = hit.distanceTo(ray.origin);
        if (!best || d < best.d) best = { p: hit.clone(), n: t.getNormal(new THREE.Vector3()), d };
      }
    }
    return best;
  }

  private addCrack(len = 8) {
    let dir = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 1.4, Math.random() - 0.5).normalize();
    const pts: number[] = [];
    for (let i = 0; i < len; i++) {
      const s = this.surface(dir);
      if (s) {
        const p = s.p.add(s.n.multiplyScalar(0.014));
        pts.push(p.x, p.y, p.z);
      }
      dir = dir.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.32)).normalize();
    }
    if (pts.length < 6) return;
    const g = new LineGeometry();
    g.setPositions(pts);
    const line = new Line2(g, this.crackMat);
    line.computeLineDistances();
    this.cracks.push(line);
    this.crystal.add(line);
    this.disposables.push(g);
  }

  private sparks(n: number, speed: number, color: THREE.Color, life = 1.4) {
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const origin = new THREE.Vector3();
    this.gem.getWorldPosition(origin);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.35 + Math.random()));
      pos.set([origin.x, origin.y, origin.z], i * 3);
      vel.set([v.x, v.y, v.z], i * 3);
      const c = color.clone().multiplyScalar(1.1 + Math.random() * 0.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: this.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(pts);
    if (this.burst) this.dropBurst();
    this.burst = { pts, vel, t: life };
  }

  private dropBurst() {
    if (!this.burst) return;
    this.scene.remove(this.burst.pts);
    this.burst.pts.geometry.dispose();
    (this.burst.pts.material as THREE.Material).dispose();
    this.burst = null;
  }

  private wave(color: THREE.Color, delay = 0, hex = true) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, hex ? 6 : 48, 1),
      new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.position.copy(this.gem.position);
    m.rotation.z = Math.PI / 6;
    this.scene.add(m);
    this.waves.push({ m, t: 0, d: delay });
  }

  /** Arrival: their crystal and the gift crystal side by side. */
  /**
   * A gift tag on the holiday crystal's bow, "To: Kabam" (Andre 2026-12-09: personal pages).
   * Cream card on a string, hanging off the knot, turning with the crystal.
   */
  setTag(studio: string) {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 300;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const draw = () => {
      const x = c.getContext("2d")!;
      x.clearRect(0, 0, c.width, c.height);
      // The card: a point on the left with the string hole, rounded on the right
      x.fillStyle = "#f3e6cf";
      x.beginPath();
      x.moveTo(8, 150);
      x.lineTo(96, 22);
      x.lineTo(590, 22);
      x.quadraticCurveTo(626, 22, 626, 58);
      x.lineTo(626, 242);
      x.quadraticCurveTo(626, 278, 590, 278);
      x.lineTo(96, 278);
      x.closePath();
      x.fill();
      x.strokeStyle = "#c9a46a";
      x.lineWidth = 6;
      x.stroke();
      x.globalCompositeOperation = "destination-out";
      x.beginPath();
      x.arc(70, 150, 18, 0, Math.PI * 2);
      x.fill();
      x.globalCompositeOperation = "source-over";
      x.strokeStyle = "#b08850";
      x.lineWidth = 5;
      x.stroke();
      // "To:" then the studio, sized to fit
      x.fillStyle = "#a8001a";
      x.font = '700 58px Figtree, system-ui, sans-serif';
      x.textBaseline = "alphabetic";
      x.fillText("To:", 132, 112);
      let px = 104;
      do {
        x.font = `400 ${px}px "Cal Sans", system-ui, sans-serif`;
        px -= 4;
      } while (x.measureText(studio).width > 460 && px > 40);
      x.fillStyle = "#3a1406";
      x.fillText(studio, 132, 222);
      tex.needsUpdate = true;
    };
    draw();
    // Redraw once Cal Sans has loaded, so the canvas doesn't keep the fallback font
    document.fonts?.load('400 100px "Cal Sans"').then(draw).catch(() => {});

    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, color: new THREE.Color(0.86, 0.86, 0.86) });
    const geo = new THREE.PlaneGeometry(0.82, 0.384);
    const card = new THREE.Mesh(geo, mat);
    const tag = new THREE.Group();
    // Hangs off the front of the ribbon band (which looks the same from every side), so it stays
    // facing the viewer while the crystal turns behind it: its holder follows the gem but not its spin.
    card.position.set(0.35, -0.04, 0.0);
    tag.add(card);
    tag.position.set(0.12, 0.05, 0.92);
    tag.rotation.z = -0.22;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), new THREE.MeshBasicMaterial({ color: "#d9c39a" }));
    s.position.set(0.16, 0.09, 0.88);
    s.rotation.z = -0.1;
    this.tagHolder = new THREE.Group();
    this.tagHolder.add(tag, s);
    this.scene.add(this.tagHolder);
    this.disposables.push(tex, mat, geo, s.geometry, s.material as THREE.Material);
  }

  /**
   * Candles for the RNG gods (Andre 2026-12-09, picked from three mockups): three candles on the
   * floor ring in front of the Holiday crystal. Tap each to light it; all three lit and the crystal
   * glows a little brighter. Purely for fun, the odds don't change (the page says so).
   */
  private candles: { group: THREE.Group; hit: THREE.Mesh; flame: THREE.Sprite; light: THREE.PointLight; lit: boolean; on: number }[] = [];
  private candleRoot = new THREE.Group();
  private blessed = 0;
  private blessTarget = 0;
  private ray = new THREE.Raycaster();

  private makeCandles() {
    const wax = new THREE.MeshStandardMaterial({ color: "#a8977a", roughness: 0.8, envMapIntensity: 0.35 });
    const wick = new THREE.MeshBasicMaterial({ color: "#2b1a0c" });
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const body = new THREE.CylinderGeometry(0.09, 0.1, 0.42, 18);
    const wickGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6);
    const hitGeo = new THREE.BoxGeometry(0.5, 0.9, 0.5);
    this.disposables.push(wax, wick, hitMat, body, wickGeo, hitGeo);
    // Wide apart; the middle one in front of the ring so its flame sits inside it, off the glowing line (Andre 2026-12-09)
    for (const [x, z] of [[-1.9, 0.9], [0, 2.2], [1.9, 0.9]]) {
      // The middle one is shorter, so its flame stays under the ring's far edge rather than on it
      const h = x === 0 ? 0.62 : 1;
      const group = new THREE.Group();
      const b = new THREE.Mesh(body, wax);
      b.scale.y = h;
      b.position.y = 0.21 * h;
      const w = new THREE.Mesh(wickGeo, wick);
      w.position.y = 0.42 * h + 0.03;
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: "#ffc04a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.position.y = 0.42 * h + 0.18;
      flame.scale.set(0.22, 0.36, 1);
      const light = new THREE.PointLight("#ffb347", 0, 2.2, 2);
      light.position.y = flame.position.y;
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.y = 0.35;
      group.add(b, w, flame, light, hit);
      group.position.set(x, -2.05, z);
      this.candleRoot.add(group);
      this.candles.push({ group, hit, flame, light, lit: false, on: 0 });
    }
    this.candleRoot.visible = false;
    this.scene.add(this.candleRoot);
  }

  /** Light one candle (the "Light the candles" button lights them in turn). True when that was the last one. */
  lightCandle(i: number): boolean {
    const c = this.candles[i];
    if (!c || c.lit) return false;
    c.lit = true;
    this.punchV += 0.8;
    if (this.candles.every((x) => x.lit)) {
      this.blessTarget = 1;
      this.punchV += 2.2;
      return true;
    }
    return false;
  }

  /** Skipped the ritual: the candles step aside. */
  hideCandles() {
    this.candlesOff = true;
  }
  private candlesOff = false;

  /** A tap at screen x/y: lights the candle under it. -1 none hit, 0-2 the candle lit, 3 when that lit the last one. */
  tapCandle(clientX: number, clientY: number): number {
    if (!this.candles.length || !this.candleRoot.visible || this.phase !== "idle") return -1;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hits = this.ray.intersectObjects(this.candles.map((c) => c.hit), false);
    const i = hits.length ? this.candles.findIndex((c) => c.hit === hits[0].object) : -1;
    if (i < 0) return -1;
    if (this.candles[i].lit) return i;
    this.candles[i].lit = true;
    if (this.candles.every((c) => c.lit)) {
      this.blessTarget = 1;
      this.punchV += 3;
      return 3;
    }
    return i;
  }

  choose() {
    this.layout = "choose";
  }
  /** "Open yours": the gift crystal leaves, theirs comes to the centre. */
  focusOwn() {
    this.layout = "single";
  }
  /** "Gift it": theirs steps aside, the gift crystal comes to the centre. */
  focusGift() {
    this.layout = "gift";
  }
  /** The gift's gone: it lifts away, and theirs comes back to the centre. */
  giftSent() {
    this.layout = "sent";
    setTimeout(() => {
      if (this.layout === "sent") this.layout = "single";
    }, 700);
  }

  /** The first tap: spins up to full speed with the reel (spinUp), while the light builds and the glass cracks. */
  start() {
    if (this.phase !== "idle" || this.layout !== "single") return;
    this.phase = "charging";
    this.chargeAt = this.clock.elapsedTime;
    if (navigator.vibrate) navigator.vibrate(20);
    if (this.opts.reduced) return;
    this.punchV += 1.6;
    this.addCrack(8);
  }

  /** The second tap: a burst of extra speed, then it slows with the reel and comes to rest as the reel lands. */
  land(seconds: number) {
    if (this.phase !== "charging") return;
    this.phase = "landing";
    this.landAt = this.clock.elapsedTime;
    this.landDur = Math.max(0.2, seconds);
    if (!this.opts.reduced) this.punchV += 1.4;
  }

  /** The reveal: the heart takes the reward's colour, spins up and the gem shatters. Resolves on the shatter. */
  release(color: string) {
    const c = new THREE.Color(color);
    return new Promise<void>((done) => {
      this.target.copy(c);
      if (this.opts.reduced) {
        this.tint.copy(c);
        this.shatter(true);
        done();
        return;
      }
      this.phase = "release";
      this.releaseAt = this.clock.elapsedTime;
      this.releaseDone = done;
      this.spinTarget = 0.3;
      this.chargeTarget = 0.85;
      this.punchV += 2;
    });
  }

  /** Straight to the after-state, for a crystal that's already open. */
  opened(color: string) {
    this.target.set(color);
    this.tint.set(color);
    this.shatter(true);
  }

  private shatter(quiet = false) {
    this.phase = "open";
    const c = this.tint.clone();
    this.gem.updateMatrixWorld(true);
    this.gem.visible = false;
    for (const m of this.moons) m.m.visible = false;
    this.halo.material.opacity = 0.35;
    for (const [i, [rad, w, op]] of ([[1.65, 0.055, 1], [1.95, 0.022, 0.55], [1.35, 0.018, 0.5]] as const).entries()) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(rad - w, rad, 6, 1),
        new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.position.set(0, this.opts.compact ? 1.75 : 0.2, -0.4); // centred on screen, behind the amount
      m.rotation.z = Math.PI / 6 + i * 0.3;
      m.userData.op = op;
      this.crown.push(m);
      this.scene.add(m);
    }
    this.crownT = quiet ? 1 : 0;
    this.spin = this.spinTarget = 0.25;
    this.charge = this.chargeTarget = 0;
    if (quiet) return;

    this.shardMat.emissive.copy(c);
    this.shardMat.emissiveIntensity = 0.28;
    this.shardMat.color.copy(c).lerp(new THREE.Color("#ffffff"), 0.12);
    this.shardMat.opacity = 0.9;
    const q = new THREE.Quaternion();
    this.gem.getWorldQuaternion(q);
    for (const t of this.tris) {
      const { g, centre } = prism(t.a, t.b, t.c, 0.16);
      const m = new THREE.Mesh(g, this.shardMat);
      m.position.copy(centre).applyMatrix4(this.gem.matrixWorld);
      m.quaternion.copy(q);
      const out = centre.clone().applyQuaternion(q).normalize();
      out.z += 0.12;
      this.scene.add(m);
      this.shards.push({ obj: m, v: out.normalize().multiplyScalar(2.4 + Math.random() * 3), w: new THREE.Vector3().randomDirection().multiplyScalar(4 + Math.random() * 8) });
    }
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.05 + Math.random() * 0.12), this.shardMat);
      m.position.copy(this.gem.position);
      this.scene.add(m);
      const v = new THREE.Vector3().randomDirection();
      v.z = Math.abs(v.z) * 0.3;
      this.shards.push({ obj: m, v: v.multiplyScalar(3 + Math.random() * 4.5), w: new THREE.Vector3().randomDirection().multiplyScalar(10) });
    }
    for (const mo of this.moons) {
      const out = mo.m.position.clone().normalize();
      this.shards.push({ obj: mo.m, v: out.multiplyScalar(5 + Math.random() * 3), w: new THREE.Vector3().randomDirection().multiplyScalar(6) });
      mo.m.visible = true;
    }
    this.sparks(this.opts.compact ? 320 : 560, 7.5, c, 2.4);
    this.wave(c, 0);
    this.wave(c, 0.12, false);
    this.wave(c, 0.26);
    this.bloom.strength = 0.85;
    this.shake = 0.22;
    this.opts.onFlash?.();
    if (navigator.vibrate) navigator.vibrate([30, 40, 80]);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const ease = (k: number) => 1 - Math.exp(-dt * k);

    if (this.phase === "charging" && !this.opts.reduced) {
      // Full speed in step with the reel; the light keeps building after that, and cracks spread.
      const p = Math.min(1, (t - this.chargeAt) / 2.6);
      this.spinTarget = this.spin = 0.45 + spinUp(t - this.chargeAt) * 7;
      this.chargeTarget = p * 0.75;
      this.shake = Math.max(this.shake, p * 0.025);
      if (this.cracks.length < 12 && Math.random() < dt * (0.25 + p * 0.8)) this.addCrack(5 + Math.round(p * 4));
    }
    if (this.phase === "landing") {
      // A burst on the tap, then down on the reel's own curve (its speed is the slope of 1 - (1 - p)^4).
      const p = Math.min(1, (t - this.landAt) / this.landDur);
      const burst = Math.min(1, (t - this.landAt) / 0.25);
      this.spinTarget = this.spin = 0.3 + (7.45 + burst * 4) * Math.pow(1 - p, 3);
      this.chargeTarget = 0.75 + p * 0.15;
      this.shake = Math.max(this.shake, 0.02 * (1 - p));
      if (this.cracks.length < 16 && Math.random() < dt * 1.5) this.addCrack(7);
    }
    if (this.phase === "release") {
      const p = t - this.releaseAt;
      this.shake = 0.03 + p * 0.08;
      if (this.cracks.length < 18 && Math.random() < dt * 5) this.addCrack(7);
      if (p > 0.9) {
        this.shatter();
        this.releaseDone?.();
        this.releaseDone = null;
      }
    }

    this.tint.lerp(this.target, ease(this.phase === "release" ? 2.2 : 4));
    this.spin += (this.spinTarget - this.spin) * ease(1.6);
    this.charge += (this.chargeTarget - this.charge) * ease(5);

    // The gem: float, turn, punch on a spring
    this.punchV += (-this.punch * 140 - this.punchV * 10) * dt;
    this.punch += this.punchV * dt;
    // Where each crystal sits: side by side, one centred, or one away
    const side = Math.min(1.3, this.visW * 0.2); // a little closer together (Andre 2026-12-07); the CSS .choose widths match this
    const small = Math.min(0.78, Math.max(0.5, this.visW * 0.15));
    const goal =
      this.layout === "choose"
        ? { ownX: -side, ownS: small, giftX: side, giftY: 0, giftS: small, moons: 0 }
        : this.layout === "gift"
          ? this.visW > 6.5
            ? { ownX: -this.visW, ownS: 0.001, giftX: -side, giftY: 0, giftS: 0.9, moons: 0 } // wide: crystal left, the form on the right
            : { ownX: -this.visW, ownS: 0.001, giftX: 0, giftY: 1.55, giftS: 0.52, moons: 0 } // phone: small, above the form
          : this.layout === "sent"
            ? { ownX: 0, ownS: 1, giftX: 0, giftY: 7, giftS: 0.001, moons: 0 }
            : { ownX: 0, ownS: 1, giftX: this.visW, giftY: 0, giftS: 0.001, moons: 1 };
    const k = this.opts.reduced ? 1 : ease(5);
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) this.lay[key] += (goal[key] - this.lay[key]) * k;
    const bob = this.opts.reduced ? 0 : Math.sin(t * 1.1) * 0.09;
    this.gem.position.set(this.lay.ownX, 0.1 + bob, 0);
    this.gem.rotation.y += this.spin * dt;
    this.gem.rotation.z = this.opts.reduced ? 0 : Math.sin(t * 0.7) * 0.05;
    this.gem.scale.setScalar(this.lay.ownS * (1 + this.punch * 0.06 + this.charge * 0.04));
    this.gem.visible = this.phase !== "open" && this.lay.ownS > 0.01;
    if (this.tagHolder) {
      this.tagHolder.position.copy(this.gem.position);
      this.tagHolder.scale.copy(this.gem.scale);
      this.tagHolder.rotation.z = this.gem.rotation.z;
      this.tagHolder.visible = this.gem.visible;
    }
    this.giftGem.position.set(this.lay.giftX, 0.1 + this.lay.giftY + (this.opts.reduced ? 0 : Math.sin(t * 1.1 + 1.7) * 0.09), 0);
    this.giftGem.rotation.y -= 0.5 * dt;
    this.giftGem.rotation.z = this.opts.reduced ? 0 : Math.sin(t * 0.7 + 1) * 0.05;
    this.giftGem.scale.setScalar(this.lay.giftS);
    this.giftGem.visible = this.lay.giftS > 0.01;
    for (const r of this.rings) r.position.x = this.layout === "gift" ? this.lay.giftX : this.layout === "choose" ? 0 : this.lay.ownX;
    this.halo.position.y = this.layout === "gift" ? this.lay.giftY * 0.8 : 0;
    this.halo.position.x = this.layout === "gift" ? this.lay.giftX : this.layout === "choose" ? 0 : this.lay.ownX;

    // The candles: on the floor in front of the Holiday crystal, once it's the one in focus
    if (this.candles.length) {
      this.candleRoot.visible = !this.candlesOff && this.layout === "single" && this.phase !== "open" && this.lay.ownS > 0.6;
      this.candleRoot.position.x = this.lay.ownX;
      for (const [i, c] of this.candles.entries()) {
        c.on += ((c.lit ? 1 : 0) - c.on) * Math.min(1, dt * 6);
        const flick = 1 + (this.opts.reduced ? 0 : Math.sin(t * 17 + i * 2.1) * 0.08 + Math.sin(t * 29 + i) * 0.05);
        (c.flame.material as THREE.SpriteMaterial).opacity = c.on * 0.95;
        c.flame.scale.set(0.22 * flick, 0.36 * (2 - flick), 1);
        c.light.intensity = c.on * 0.9 * flick;
      }
    }
    this.blessed += (this.blessTarget - this.blessed) * Math.min(1, dt * 2);

    const hot = this.tint.clone();
    const pulse = 1 + Math.sin(t * 3.2) * 0.06;
    this.core.scale.setScalar((0.85 + this.charge * 0.35 + this.blessed * 0.12) * pulse);
    (this.core.material as THREE.MeshBasicMaterial).color.copy(hot).multiplyScalar(0.8 + this.charge * 0.6 + this.blessed * 0.25);
    this.coreLight.color.copy(hot);
    this.coreLight.intensity = (2.2 + this.charge * 2.5 + this.blessed * 1.6) * pulse;
    this.crackMat.color.copy(hot).multiplyScalar(1.15 + this.charge * 0.5);
    this.halo.material.color.copy(hot);
    if (this.phase !== "open") this.halo.material.opacity = 0.28 + this.charge * 0.08 + this.blessed * 0.12;
    for (const [i, r] of this.rings.entries()) {
      r.rotation.z += dt * (i ? -0.12 : 0.18) * (this.opts.reduced ? 0.2 : 1);
      const rm = r.material as THREE.MeshBasicMaterial;
      rm.color.copy(hot).multiplyScalar(2.2 + this.charge * 0.8);
      // Fades back while the reel is up, so its lines don't run through the reel.
      const reelUp = this.phase === "charging" || this.phase === "landing" || this.phase === "release" || this.layout === "choose";
      rm.opacity += ((reelUp ? 0.12 : 0.85) - rm.opacity) * ease(4);
    }
    if (this.phase !== "open")
      for (const mo of this.moons) {
        mo.a += dt * (0.35 + this.spin * 0.08);
        mo.m.position.set(this.lay.ownX + Math.cos(mo.a) * mo.r, mo.y + Math.sin(t * 1.3 + mo.a) * 0.12, Math.sin(mo.a) * mo.r - 0.2);
        mo.m.scale.setScalar(mo.s * this.lay.moons);
        mo.m.visible = this.lay.moons > 0.02;
        mo.m.rotation.y += dt * 0.8;
        mo.m.rotation.z = 0.35;
      }

    // The reward's frame: grows in, then turns slowly
    if (this.crown.length) {
      this.crownT = Math.min(1, this.crownT + dt * 1.2);
      const k = 1 - Math.pow(1 - this.crownT, 3);
      for (const [i, m] of this.crown.entries()) {
        m.scale.setScalar(0.4 + k * 0.6 + Math.sin(t * 1.4 + i) * 0.012);
        m.rotation.z += dt * (i % 2 ? -0.1 : 0.14) * (this.opts.reduced ? 0.2 : 1);
        (m.material as THREE.MeshBasicMaterial).opacity = k * m.userData.op;
        (m.material as THREE.MeshBasicMaterial).color.copy(this.tint).multiplyScalar(2.6);
      }
    }

    // Embers
    const ep = this.embers.geometry.getAttribute("position") as THREE.BufferAttribute;
    const ec = this.embers.geometry.getAttribute("color") as THREE.BufferAttribute;
    const lift = this.opts.reduced ? 0.2 : 1 + this.charge * 1.5;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) + this.emberSpeed[i] * dt * lift;
      if (y > 3.8) y = -3.2;
      ep.setY(i, y);
      ep.setX(i, ep.getX(i) + Math.sin(t * 0.8 + i) * dt * 0.05);
    }
    ep.needsUpdate = true;
    if (this.phase === "open" && (t * 10) % 1 < dt * 10) {
      const c = this.tint.clone().multiplyScalar(1.7);
      for (let i = 0; i < ec.count; i++) if (Math.random() < 0.05) ec.setXYZ(i, c.r, c.g, c.b);
      ec.needsUpdate = true;
    }

    // Sparks
    if (this.burst) {
      const b = this.burst;
      b.t -= dt;
      const p = b.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      const drag = Math.exp(-dt * 2.4);
      for (let i = 0; i < p.count; i++) {
        b.vel[i * 3] *= drag;
        b.vel[i * 3 + 1] = b.vel[i * 3 + 1] * drag - dt * 1.4;
        b.vel[i * 3 + 2] *= drag;
        p.setXYZ(i, p.getX(i) + b.vel[i * 3] * dt, p.getY(i) + b.vel[i * 3 + 1] * dt, p.getZ(i) + b.vel[i * 3 + 2] * dt);
      }
      p.needsUpdate = true;
      (b.pts.material as THREE.PointsMaterial).opacity = Math.max(0, Math.min(1, b.t / 0.8));
      if (b.t <= 0) this.dropBurst();
    }

    // Shards
    if (this.shards.length) {
      for (const s of this.shards) {
        s.v.multiplyScalar(Math.exp(-dt * 1.1));
        s.v.y -= dt * 3.2;
        s.obj.position.addScaledVector(s.v, dt);
        s.obj.rotation.x += s.w.x * dt;
        s.obj.rotation.y += s.w.y * dt;
        s.obj.rotation.z += s.w.z * dt;
      }
      this.shardMat.opacity = Math.max(0, this.shardMat.opacity - dt * 0.55);
      if (this.shardMat.opacity <= 0) {
        for (const s of this.shards) this.scene.remove(s.obj);
        this.shards = [];
      }
    }

    // Shockwaves
    for (const w of this.waves) {
      w.d -= dt;
      if (w.d > 0) continue;
      w.t += dt;
      const k = w.t / 1.1;
      w.m.scale.setScalar(1 + k * 9);
      (w.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k) * 0.5;
    }
    this.waves = this.waves.filter((w) => {
      if (w.t < 1.1) return true;
      this.scene.remove(w.m);
      w.m.geometry.dispose();
      (w.m.material as THREE.Material).dispose();
      return false;
    });

    this.bloom.strength += (this.bloomBase + this.charge * 0.12 - this.bloom.strength) * ease(2.2);

    // Camera: gentle drift, plus shake
    this.shake *= Math.exp(-dt * (this.phase === "release" ? 0.5 : 6));
    const sh = this.opts.reduced ? 0 : this.shake;
    this.camera.position.set(Math.sin(t * 0.25) * 0.25 + (Math.random() - 0.5) * sh, (this.opts.compact ? 1.9 : 0.55) + (Math.random() - 0.5) * sh, this.dist);
    // Look a little above the gem so it sits lower, under the title.
    this.camera.lookAt(0, this.opts.compact ? 1.75 : 0.2, 0);

    this.composer.render();
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.dropBurst();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.disposables.forEach((d) => d.dispose());
    this.scene.environment?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
