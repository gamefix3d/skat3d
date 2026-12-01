import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RANK_LABEL, SUIT_SYMBOL } from './skat-engine.js';

function drawCardFace(card) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 268;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fafaf9'; ctx.fillRect(0, 0, 192, 268);
  ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 188, 264);
  ctx.fillStyle = card.suit === 'hearts' || card.suit === 'diamonds' ? '#dc2626' : '#18181b';
  const r = RANK_LABEL[card.rank], s = SUIT_SYMBOL[card.suit];
  ctx.font = '800 32px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(r, 14, 38);
  ctx.font = '700 28px Inter, sans-serif'; ctx.fillText(s, 14, 68);
  ctx.font = '700 68px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, 96, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function drawCardBack(canvas, style = { primary: '#0c4a6e', accent: '#7dd3fc' }) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 192, 268);
  ctx.fillStyle = style.primary; ctx.fillRect(10, 10, 172, 248);
  ctx.strokeStyle = style.accent; ctx.lineWidth = 3; ctx.strokeRect(18, 18, 156, 232);
  ctx.fillStyle = style.accent; ctx.font = '800 44px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('♣', 96, 134);
}

export class SkatRenderer {
  constructor(canvas, { onCardClick } = {}) {
    this.canvas = canvas;
    this.onCardClick = onCardClick;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 7.6, 6.2);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true; this.controls.enablePan = false;
    this.controls.minDistance = 4.5; this.controls.maxDistance = 14; this.controls.maxPolarAngle = Math.PI / 2.25;

    this.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.85));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.8); key.position.set(4, 10, 6); key.castShadow = true;
    this.scene.add(key);

    this.backCanvas = document.createElement('canvas'); this.backCanvas.width = 192; this.backCanvas.height = 268;
    drawCardBack(this.backCanvas);
    this.backTex = new THREE.CanvasTexture(this.backCanvas); this.backTex.colorSpace = THREE.SRGBColorSpace;
    this.faceCache = new Map();
    this.cardsGroup = new THREE.Group();
    this.scene.add(this.cardsGroup);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = null;

    this.feltMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.85 });
    this.railMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.45 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.65 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.9, 0.3, 48), this.railMat); base.position.y = -0.18; base.receiveShadow = true; this.scene.add(base);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(4.55, 0.06, 12, 48), this.trimMat); trim.rotation.x = Math.PI / 2; trim.position.y = -0.02; this.scene.add(trim);
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.06, 48), this.feltMat); felt.position.y = -0.03; felt.receiveShadow = true; this.scene.add(felt);

    this._bindEvents();
    this.resize();
  }

  setTableTheme(t) { if (!t) return; this.feltMat.color.setHex(t.felt); this.railMat.color.setHex(t.rail); this.trimMat.color.setHex(t.trim); }
  setCardBack(s) { if (!s) return; drawCardBack(this.backCanvas, s); this.backTex.needsUpdate = true; }

  _makeCard(card, faceUp, userData = {}) {
    const key = `${card.rank}-${card.suit}`;
    if (!this.faceCache.has(key)) this.faceCache.set(key, drawCardFace(card));
    const geo = new THREE.BoxGeometry(0.68, 0.015, 0.96);
    const side = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });
    const top = new THREE.MeshStandardMaterial({ map: faceUp ? this.faceCache.get(key) : this.backTex, roughness: 0.35 });
    const bot = new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.35 });
    const m = new THREE.Mesh(geo, [side, side, top, bot, side, side]);
    m.castShadow = true; m.receiveShadow = true; m.userData = userData;
    return m;
  }

  sync(game, selectedIds = new Set()) {
    this.cardsGroup.clear();
    const h0 = game.hands[0];
    h0.forEach((c, i) => {
      const sel = selectedIds.has(c.id);
      const m = this._makeCard(c, true, { kind: 'hand', cardId: c.id });
      m.position.set((i - (h0.length - 1) / 2) * 0.56, (sel ? 0.22 : 0.03) + i * 0.002, 2.3 - (sel ? 0.16 : 0));
      this.cardsGroup.add(m);
    });

    // Opponent 1 (top-left) & Opponent 2 (top-right)
    game.hands[1].forEach((c, i) => {
      const m = this._makeCard(c, false);
      m.position.set(-2.2 + (i - (game.hands[1].length - 1) / 2) * 0.3, 0.02 + i * 0.002, -2.2);
      this.cardsGroup.add(m);
    });
    game.hands[2].forEach((c, i) => {
      const m = this._makeCard(c, false);
      m.position.set(2.2 + (i - (game.hands[2].length - 1) / 2) * 0.3, 0.02 + i * 0.002, -2.2);
      this.cardsGroup.add(m);
    });

    // Skat pile during bidding
    if (game.phase === 'bid' && game.skat.length > 0) {
      game.skat.forEach((c, i) => {
        const m = this._makeCard(c, false);
        m.position.set(-0.4 + i * 0.8, 0.04, 0);
        this.cardsGroup.add(m);
      });
    }

    const trickOffsets = [[0, 0.75], [-0.85, -0.35], [0.85, -0.35]];
    for (const t of game.trick) {
      const [ox, oz] = trickOffsets[t.player];
      const m = this._makeCard(t.card, true);
      m.position.set(ox, 0.04, oz);
      this.cardsGroup.add(m);
    }
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => { this.pointerDownPos = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.pointerDownPos) return;
      const d = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      this.pointerDownPos = null;
      if (d > 6) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.cardsGroup.children, false);
      if (hits.length && hits[0].object.userData?.kind === 'hand') {
        this.onCardClick?.(hits[0].object.userData.cardId);
      }
    });
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p || !p.clientWidth || !p.clientHeight) return;
    this.camera.aspect = p.clientWidth / p.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(p.clientWidth, p.clientHeight, false);
  }

  renderLoop() {
    const tick = () => { requestAnimationFrame(tick); this.controls.update(); this.renderer.render(this.scene, this.camera); };
    requestAnimationFrame(tick);
  }
}
