import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import { makeSelectable, SelectableInfo } from "../../core/InteractionManager";
import { ContainerStack } from "../container/ContainerStack";

export interface ShipOptions {
  length: number;
  beam: number;
  levels: number;
  hullColor: number;
  bottomColor: number;
  name: string;
}

/**
 * Navio porta-contêineres procedural.
 * O casco é gerado por seções transversais (lofting manual de BufferGeometry),
 * não sendo um simples paralelepípedo.
 */
export class Ship {
  readonly group: THREE.Group;
  private radar: THREE.Object3D | null = null;
  private navLights: THREE.Mesh[] = [];
  private time = 0;

  constructor(mats: MaterialFactory, geos: GeometryFactory, opts: ShipOptions, seed: number) {
    const rng = new SeededRandom(seed + 11);
    this.group = new THREE.Group();
    this.group.name = "ship";

    const L = opts.length;
    const B = opts.beam;

    // ---------- Casco por seções transversais ----------
    const hullTopMat = mats.paintedSteel(opts.hullColor, 0.5);
    const bottomMat = mats.paintedSteel(opts.bottomColor, 0.6);
    const deckMat = mats.paintedSteel(0x37414a, 0.75);

    const hullGeo = buildHullGeometry(L, B, 9, 4, hullTopMat, bottomMat);
    const hull = new THREE.Mesh(hullGeo, [hullTopMat, bottomMat]);
    hull.castShadow = true;
    hull.receiveShadow = true;
    this.group.add(hull);

    // Convés
    const deck = new THREE.Mesh(geos.box(L * 0.96, 0.4, B * 0.92), deckMat);
    deck.position.set(0, 7.6, 0);
    deck.receiveShadow = true;
    this.group.add(deck);

    // Faixa de linha d'água: quatro planos verticais justos ao casco,
    // sem ultrapassar as laterais (evita a "borda branca" visível do mar)
    const waterlineMat = mats.paintedSteel(0xb8b5ac, 0.6);
    for (const sz of [-1, 1]) {
      const stripe = new THREE.Mesh(geos.box(L * 0.97, 0.5, 0.06), waterlineMat);
      stripe.position.set(0, 0.15, sz * (B / 2 - 0.1));
      this.group.add(stripe);
    }
    for (const sx of [-1, 1]) {
      const stripe = new THREE.Mesh(geos.box(0.06, 0.5, B * 0.97), waterlineMat);
      stripe.position.set(sx * (L / 2 - 0.4), 0.15, 0);
      this.group.add(stripe);
    }
    const draftMat = mats.paintedSteel(0xf2f2ee, 0.5);
    for (let i = 0; i < 8; i++) {
      const mark = new THREE.Mesh(geos.box(0.6, 0.5, 0.1), draftMat);
      mark.position.set(-L * 0.42 + i * 2.2, 1.6 + (i % 2) * 1.2, B / 2 + 0.06);
      this.group.add(mark);
    }

    // Nome do navio na proa (placa estilizada)
    const nameplate = new THREE.Mesh(geos.box(14, 2.2, 0.2), mats.plastic(0x101418));
    nameplate.position.set(L * 0.36, 5.2, B / 2 + 0.12);
    this.group.add(nameplate);

    // Guarda-corpos das bordas do convés
    buildRailings(this.group, geos, mats, L * 0.96, B * 0.94, 7.8, 1.2, 8);

    // ---------- Superestrutura de popa (ponte de comando) ----------
    const superstructure = new THREE.Group();
    superstructure.position.set(-L * 0.38, 7.8, 0);
    const whiteMat = mats.paintedSteel(0xe8e6df, 0.55);
    const floors = 5;
    for (let f = 0; f < floors; f++) {
      const shrink = 1 - f * 0.06;
      const floor = new THREE.Mesh(geos.box(16 * shrink, 3.2, B * 0.7 * shrink), whiteMat);
      floor.position.y = 1.6 + f * 3.2;
      floor.castShadow = true;
      superstructure.add(floor);
      // Fileira de janelas em ambos os lados
      const winMat = mats.glass();
      const winRow = new THREE.Mesh(geos.box(15.4 * shrink, 1.1, B * 0.7 * shrink + 0.1), winMat);
      winRow.position.y = 2.2 + f * 3.2;
      superstructure.add(winRow);
    }
    // Ponte de comando (topo, com visão panorâmica)
    const bridge = new THREE.Mesh(geos.box(12, 3, B * 0.55), whiteMat);
    bridge.position.y = floors * 3.2 + 1.5;
    bridge.castShadow = true;
    superstructure.add(bridge);
    const bridgeWin = new THREE.Mesh(geos.box(12.1, 1.4, B * 0.56), mats.glass());
    bridgeWin.position.y = floors * 3.2 + 2.0;
    superstructure.add(bridgeWin);
    // Chaminé
    const funnel = new THREE.Mesh(geos.box(5, 6, B * 0.3), mats.paintedSteel(0x2b2f33, 0.7));
    funnel.position.set(-4, floors * 3.2 + 3, 0);
    superstructure.add(funnel);
    const funnelBand = new THREE.Mesh(geos.box(5.15, 1.4, B * 0.31), mats.paintedSteel(0xb8452c, 0.6));
    funnelBand.position.set(-4, floors * 3.2 + 4.6, 0);
    superstructure.add(funnelBand);
    // Mastro + radar rotativo
    const mast = new THREE.Mesh(geos.cylinder(0.15, 0.25, 8, 6), mats.galvanized());
    mast.position.set(4, floors * 3.2 + 5.5, 0);
    superstructure.add(mast);
    const radar = new THREE.Group();
    const radarBar = new THREE.Mesh(geos.box(3.4, 0.25, 0.5), mats.paintedSteel(0xdadada, 0.4));
    radar.add(radarBar);
    radar.position.set(4, floors * 3.2 + 9.6, 0);
    superstructure.add(radar);
    this.radar = radar;
    // Antenas
    for (let i = 0; i < 3; i++) {
      const ant = new THREE.Mesh(geos.cylinder(0.05, 0.05, 3 + rng.range(0, 1.5), 4), mats.galvanized());
      ant.position.set(-6 + i * 2, floors * 3.2 + 4.5, (i - 1) * 2.5);
      superstructure.add(ant);
    }
    // Luzes de navegação (bombordo/estibordo + tope)
    const redLight = mats.emissive(0xff2222, 3);
    const greenLight = mats.emissive(0x22ff44, 3);
    const whiteLight = mats.emissive(0xffffcc, 3);
    const portLight = new THREE.Mesh(geos.sphere(0.3, 6), redLight);
    portLight.position.set(4, floors * 3.2 + 3.2, B * 0.4);
    const stbdLight = new THREE.Mesh(geos.sphere(0.3, 6), greenLight);
    stbdLight.position.set(4, floors * 3.2 + 3.2, -B * 0.4);
    const topLight = new THREE.Mesh(geos.sphere(0.3, 6), whiteLight);
    topLight.position.set(4, floors * 3.2 + 10.4, 0);
    superstructure.add(portLight, stbdLight, topLight);
    this.navLights.push(portLight, stbdLight, topLight);
    // Escadas externas estilizadas
    for (let i = 0; i < floors; i++) {
      const stair = new THREE.Mesh(geos.box(1.6, 0.3, 2.2), mats.galvanized());
      stair.position.set(8.6, 1 + i * 3.2, B * 0.28 - i * 0.4);
      superstructure.add(stair);
    }
    this.group.add(superstructure);

    // ---------- Contêineres no convés ----------
    const cargo = new ContainerStack(mats, geos, rng, {
      width: opts.length * 0.52,
      depth: opts.beam * 0.8,
      levels: opts.levels,
      bayLength: 12.19,
      cellWidth: 2.6,
      cellDepth: 2.6,
      height: 2.6,
      gap: 0.25,
    });
    cargo.group.position.set(L * 0.06, 8.0, 0);
    this.group.add(cargo.group);

    // Cabeços de amarração no convés
    for (let i = 0; i < 10; i++) {
      const bollard = new THREE.Mesh(geos.cylinder(0.35, 0.4, 1, 6), mats.paintedSteel(0x22262a, 0.8));
      bollard.position.set(-L * 0.44 + i * (L * 0.09), 8.2, B * 0.44);
      this.group.add(bollard);
    }

    // ---------- Estado ----------
    const info: SelectableInfo = {
      name: opts.name,
      kind: "Navio porta-contêineres",
      details: () => [
        ["Comprimento", `${opts.length} m`],
        ["Manga", `${opts.beam} m`],
        ["Níveis de contêineres", `${opts.levels}`],
        ["Estado", "Atracado"],
      ],
    };
    makeSelectable(this.group, info);
  }

  /** Oscilação sutil de navio atracado. */
  update(dt: number, night: boolean): void {
    this.time += dt;
    this.group.position.y = Math.sin(this.time * 0.5) * 0.12;
    this.group.rotation.x = Math.sin(this.time * 0.35) * 0.0035;
    this.group.rotation.z = Math.sin(this.time * 0.27 + 1) * 0.002;
    if (this.radar) this.radar.rotation.y += dt * 0.8;
    // Piscamento de luzes em condição noturna
    const blink = Math.sin(this.time * 4) > 0;
    for (const l of this.navLights) {
      const m = (l.material as THREE.MeshStandardMaterial);
      m.emissiveIntensity = night ? (blink ? 4 : 0.6) : 0;
    }
  }
}

/**
 * Constrói a geometria do casco por lofting de seções transversais.
 * Retorna BufferGeometry com 2 grupos de material: [0]=superior, [1]=inferior.
 */
function buildHullGeometry(
  L: number, B: number, sections: number, bays: number,
  topMat: THREE.MeshStandardMaterial, bottomMat: THREE.MeshStandardMaterial
): THREE.BufferGeometry {
  const ringCount = 13; // pontos por seção transversal
  const rows: Array<THREE.Vector3[]> = [];

  for (let s = 0; s <= sections; s++) {
    const t = s / sections;
    const x = -L / 2 + t * L;
    const halfB = B / 2;
    const wf = widthFactorAt(t, B);
    // Leve "sheer" (corcunda) na proa/popa
    const sheer = Math.pow(Math.abs(t - 0.5) * 2, 3) * 1.2;
    const yBottom = -2;
    const ySide = 7.4 + sheer;
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < ringCount; i++) {
      const a = Math.PI * (i / (ringCount - 1)); // 0..pi
      const z = -Math.cos(a) * halfB * wf; // -B/2 .. +B/2
      ring.push(new THREE.Vector3(x, lerpRingY(a, yBottom, ySide), z));
    }
    rows.push(ring);
  }

  // Malha: conecta anéis com triângulos; dois grupos de material por altura
  const idxTop: number[] = [];
  const idxBottom: number[] = [];
  const posArr: number[] = [];
  const uvArr: number[] = [];
  const vertRingMap: number[][] = rows.map((ring) =>
    ring.map((v) => {
      posArr.push(v.x, v.y, v.z);
      uvArr.push(0, 0);
      return posArr.length / 3 - 1;
    })
  );

  for (let s = 0; s < rows.length - 1; s++) {
    for (let i = 0; i < ringCount - 1; i++) {
      const a = vertRingMap[s][i];
      const b = vertRingMap[s][i + 1];
      const c = vertRingMap[s + 1][i];
      const d = vertRingMap[s + 1][i + 1];
      const yMid = (posArr[a * 3 + 1] + posArr[c * 3 + 1]) / 2;
      const target = yMid > 1.0 ? idxTop : idxBottom;
      target.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex([...idxTop, ...idxBottom]);
  geo.addGroup(0, idxTop.length, 0);
  geo.addGroup(idxTop.length, idxBottom.length, 1);
  geo.computeVertexNormals();
  void topMat; void bottomMat;
  return geo;
}

/** Altura do perfil de seção: fundo chato (bilge só nas quinas), laterais verticais. */
function lerpRingY(a: number, bottom: number, top: number): number {
  const s = Math.abs(Math.sin(a));
  // fundo reto no miolo; sobe abruptamente apenas na bilge (quinas)
  const k = Math.pow(s, 0.02);
  return bottom + (top - bottom) * k;
}

/** Fator de largura da planta: proa afilada, popa quase reta, meio reto. */
function widthFactorAt(t: number, _B: number): number {
  if (t > 0.72) {
    const p = (t - 0.72) / 0.28;
    return Math.max(0.06, Math.cos(p * Math.PI * 0.5) ** 0.9);
  }
  if (t < 0.06) {
    return 0.94 + (t / 0.06) * 0.06;
  }
  return 1.0;
}

/** Guarda-corpo perimetral estilizado (postes + 2 trilhos). */
export function buildRailings(
  parent: THREE.Object3D, geos: GeometryFactory, mats: MaterialFactory,
  length: number, depth: number, y: number, height: number, posts: number
): void {
  const railMat = mats.paintedSteel(0xcfd3d6, 0.5);
  const halfL = length / 2;
  const halfD = depth / 2;
  const corners: Array<[number, number, number, number]> = [
    [-halfL, -halfD, halfL, -halfD],
    [halfL, -halfD, halfL, halfD],
    [halfL, halfD, -halfL, halfD],
    [-halfL, halfD, -halfL, -halfD],
  ];
  for (const [x1, z1, x2, z2] of corners) {
    for (const hy of [height * 0.5, height]) {
      const rail = new THREE.Mesh(
        geos.box(Math.abs(x2 - x1) || 0.08, 0.08, Math.abs(z2 - z1) || 0.08), railMat);
      rail.position.set((x1 + x2) / 2, y + hy, (z1 + z2) / 2);
      parent.add(rail);
    }
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(geos.box(0.07, height, 0.07), railMat);
      post.position.set(x1 + (x2 - x1) * t, y + height / 2, z1 + (z2 - z1) * t);
      parent.add(post);
    }
  }
}