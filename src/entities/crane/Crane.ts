import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory, barGeometry } from "../../procedural/GeometryFactory";
import { makeSelectable, SelectableInfo } from "../../core/InteractionManager";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type CranePhase =
  | "AGUARDANDO" | "POSICIONAR" | "DESCER" | "ACORLAR" | "ELETVAR"
  | "TRANSPORTAR" | "DEPOSITAR" | "DESCORLAR" | "RECOLHER";

interface CraneOptions {
  height: number;
  boomReach: number;
  seed: number;
}

interface CycleTargets {
  shipX: number;
  yardX: number;
  shipDeckY: number;
  yardDeckY: number;
}

/**
 * Guindaste portuário STS (ship-to-shore) procedural com máquina de
 * estados para o ciclo de movimentação de contêineres.
 *
 * Hierarquia: base (portal) -> lança -> trolley -> cabos -> spreader -> carga.
 */
export class Crane {
  readonly group: THREE.Group;
  private trolley: THREE.Group;
  private spreader: THREE.Group;
  private cables: THREE.Mesh[] = [];
  private warningLight: THREE.Mesh;
  private wheels: THREE.Mesh[] = [];
  private trolleyCab: THREE.Group;

  phase: CranePhase = "AGUARDANDO";
  enabled = true;
  cyclesCompleted = 0;
  currentContainerId = "—";

  // Estado da animação
  private phaseTime = 0;
  private trolleyX = 0;
  private spreaderY = 0;
  private targets: CycleTargets = { shipX: 0, yardX: 0, shipDeckY: 8.5, yardDeckY: 8.5 };
  private time = 0;

  onPicked?: (id: string) => void;
  onDropped?: (id: string) => void;

  constructor(
    mats: MaterialFactory, geos: GeometryFactory, opts: CraneOptions
  ) {
    this.group = new THREE.Group();
    this.group.name = "crane";

    const H = opts.height;
    const R = opts.boomReach;
    const frameMat = mats.paintedSteel(0xe8e4da, 0.5);
    const accentMat = mats.paintedSteel(0x2b6cb0, 0.45);
    const hazardMat = mats.hazard();

    // ---------- Portal (4 pernas + treliça mesclada) ----------
    const legGaugeX = 14; // distância entre pernas ao longo do trilho (X)
    const legGaugeZ = 16; // distância entre pernas transversal (Z, sobre o cais)
    const portalGeos: THREE.BufferGeometry[] = [];
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // Pernas principais (4), convergindo levemente para o topo
    const legTop = 0.75; // fator de convergência
    const cornersBottom = [
      v(-legGaugeX / 2, 0, -legGaugeZ / 2), v(legGaugeX / 2, 0, -legGaugeZ / 2),
      v(legGaugeX / 2, 0, legGaugeZ / 2), v(-legGaugeX / 2, 0, legGaugeZ / 2),
    ];
    const cornersTop = cornersBottom.map((p) => v(p.x * legTop, H * 0.72, p.z * legTop));
    for (let i = 0; i < 4; i++) {
      portalGeos.push(barGeometry(cornersBottom[i], cornersTop[i], 0.55));
      const n = (i + 1) % 4;
      // travamentos X entre pernas em cada face
      const bays = 6;
      for (let b = 0; b < bays; b++) {
        const t0 = b / bays, t1 = (b + 1) / bays;
        const bl = cornersBottom[i].clone().lerp(cornersTop[i], t0);
        const bn = cornersBottom[n].clone().lerp(cornersTop[n], t0);
        const tl = cornersBottom[i].clone().lerp(cornersTop[i], t1);
        const tn = cornersBottom[n].clone().lerp(cornersTop[n], t1);
        portalGeos.push(barGeometry(bl, tl, 0.18));
        portalGeos.push(barGeometry(bn, tn, 0.18));
        if (b % 2 === 0) {
          portalGeos.push(barGeometry(bl, tn, 0.14));
          portalGeos.push(barGeometry(bn, tl, 0.14));
        }
      }
    }
    const portalGeo = mergeGeometries(portalGeos)!;
    portalGeos.forEach((g) => g.dispose());
    const portal = new THREE.Mesh(portalGeo, frameMat);
    portal.castShadow = true;
    this.group.add(portal);

    // Viga superior (sill beam) onde o trolley corre
    const girder = new THREE.Mesh(geos.box(legGaugeX * legTop + 6, 1.6, legGaugeZ * legTop + 2), accentMat);
    girder.position.y = H * 0.72 + 0.8;
    girder.castShadow = true;
    this.group.add(girder);

    // ---------- Lança horizontal (boom) ----------
    // Estende-se sobre o mar (-Z) até o navio e em direção ao pátio (+X parcial)
    const boomLength = R + legGaugeZ / 2 + 12;
    const boomGeoParts: THREE.BufferGeometry[] = [];
    const boomY = H * 0.72 + 2.4;
    const boomZStart = -legGaugeZ / 2 - 2;
    // Duas longas vigas longitudinais da lança + treliço inferior
    for (const sx of [-1, 1]) {
      boomGeoParts.push(barGeometry(v(sx * 3, boomY, boomZStart), v(sx * 3, boomY, boomZStart - boomLength), 0.4));
      boomGeoParts.push(barGeometry(v(sx * 3, boomY - 2.2, boomZStart), v(sx * 3, boomY - 2.2, boomZStart - boomLength * 0.7), 0.3));
      const segments = 10;
      for (let s = 0; s < segments; s++) {
        const z0 = boomZStart - (boomLength * 0.7) * (s / segments);
        const z1 = boomZStart - (boomLength * 0.7) * ((s + 1) / segments);
        if (s % 2 === 0) boomGeoParts.push(barGeometry(v(sx * 3, boomY, z0), v(sx * 3, boomY - 2.2, z1), 0.12));
        else boomGeoParts.push(barGeometry(v(sx * 3, boomY - 2.2, z0), v(sx * 3, boomY, z1), 0.12));
      }
    }
    // Travessa da extremidade da lança
    boomGeoParts.push(barGeometry(v(-3, boomY, boomZStart - boomLength), v(3, boomY, boomZStart - boomLength), 0.3));
    const boomGeo = mergeGeometries(boomGeoParts)!;
    boomGeoParts.forEach((g) => g.dispose());
    const boom = new THREE.Mesh(boomGeo, frameMat);
    boom.castShadow = true;
    this.group.add(boom);

    // Apendagem (A-frame) + tirantes de sustentação da lança
    const apex = v(0, H + 8, legGaugeZ * 0.2);
    const apexGeos: THREE.BufferGeometry[] = [];
    apexGeos.push(barGeometry(v(-legGaugeX * 0.4, H * 0.72, 0), apex, 0.4));
    apexGeos.push(barGeometry(v(legGaugeX * 0.4, H * 0.72, 0), apex, 0.4));
    apexGeos.push(barGeometry(apex, v(0, boomY + 1, boomZStart - boomLength * 0.85), 0.22));
    apexGeos.push(barGeometry(apex, v(0, boomY + 1, boomZStart + 8), 0.22));
    const apexGeo = mergeGeometries(apexGeos)!;
    apexGeos.forEach((g) => g.dispose());
    this.group.add(new THREE.Mesh(apexGeo, frameMat));

    // Contrapeso na extremidade traseira da lança
    const cw = new THREE.Mesh(geos.box(7, 3.4, 5), mats.paintedSteel(0x3a3f44, 0.8));
    cw.position.set(0, boomY - 1, boomZStart + 7);
    cw.castShadow = true;
    this.group.add(cw);

    // ---------- Casa de máquinas + cabine do operador ----------
    const machinery = new THREE.Mesh(geos.box(8, 3.2, 6), accentMat);
    machinery.position.set(0, H * 0.72 + 3.4, legGaugeZ * 0.3);
    this.group.add(machinery);
    const cab = new THREE.Group();
    const cabBody = new THREE.Mesh(geos.box(3, 2.6, 3), frameMat);
    cabBody.position.y = -1.3;
    const cabGlass = new THREE.Mesh(geos.box(3.05, 1.1, 3.05), mats.glass());
    cabGlass.position.y = -1.0;
    cab.add(cabBody, cabGlass);
    cab.position.set(0, boomY - 2.4, boomZStart - 4);
    this.group.add(cab);
    this.trolleyCab = cab;

    // Faixas de segurança na base das pernas
    for (const [bx, bz] of [[-legGaugeX / 2, -legGaugeZ / 2], [legGaugeX / 2, legGaugeZ / 2]]) {
      const band = new THREE.Mesh(geos.box(2, 1.2, 2), hazardMat);
      band.position.set(bx, 0.6, bz);
      this.group.add(band);
    }

    // Luz de advertência intermitente
    this.warningLight = new THREE.Mesh(geos.sphere(0.45, 8), mats.emissive(0xffaa00, 4));
    this.warningLight.position.set(0, H + 9.4, legGaugeZ * 0.2);
    this.group.add(this.warningLight);

    // ---------- Trilhos e rodas ----------
    const railMat = mats.paintedSteel(0x555a60, 0.4);
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(geos.box(legGaugeX * legTop + 4, 0.3, 0.5), railMat);
      rail.position.set(0, 0.15, sx * legGaugeZ / 2);
      this.group.add(rail);
    }
    for (const sx of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const wheel = new THREE.Mesh(geos.cylinder(0.7, 0.7, 0.6, 12), mats.rubber());
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(i * legGaugeX * 0.3, 0.7, sx * legGaugeZ / 2);
        this.group.add(wheel);
        this.wheels.push(wheel);
      }
    }

    // ---------- Trolley + spreader + cabos ----------
    this.trolley = new THREE.Group();
    const trolleyBody = new THREE.Mesh(geos.box(4.5, 1.4, 3.4), mats.paintedSteel(0xd8b021, 0.5));
    trolleyBody.position.y = -0.2;
    this.trolley.add(trolleyBody);
    this.group.add(this.trolley);

    this.spreader = new THREE.Group();
    const spreaderBody = new THREE.Mesh(geos.box(12.4, 0.5, 2.7), mats.paintedSteel(0xd8b021, 0.5));
    spreaderBody.position.y = -0.25;
    this.spreader.add(spreaderBody);
    for (const sx of [-1, 1]) {
      const twistlock = new THREE.Mesh(geos.box(0.5, 0.8, 0.5), mats.paintedSteel(0x333333, 0.6));
      twistlock.position.set(sx * 5.9, -0.7, 0);
      this.spreader.add(twistlock);
    }
    this.group.add(this.spreader);

    // 4 cabos (cilindros finos re-escalados por frame)
    for (let i = 0; i < 4; i++) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 4), mats.paintedSteel(0x222222, 0.6));
      cable.castShadow = false;
      this.group.add(cable);
      this.cables.push(cable);
    }

    // Estado inicial do trolley
    this.trolleyX = -R * 0.4;
    this.spreaderY = H * 0.72;

    // Seleção
    const info: SelectableInfo = {
      name: "GUINDASTE PORTUÁRIO STS-01",
      kind: "Ship-to-Shore",
      details: () => [
        ["Altura", `${opts.height} m`],
        ["Alcance da lança", `${opts.boomReach} m`],
        ["Estado", this.enabled ? this.phase : "Pausado"],
        ["Ciclos concluídos", `${this.cyclesCompleted}`],
        ["Contêiner", this.currentContainerId],
      ],
    };
    makeSelectable(this.group, info);
  }

  /** Define os alvos do ciclo: X do trolley sobre navio/pátio e alturas de pousada. */
  setCycleTargets(shipX: number, yardX: number, shipDeckY = 8.5, yardDeckY = 8.5): void {
    this.targets = { shipX, yardX, shipDeckY, yardDeckY };
  }

  /** Avança a máquina de estados. dt já escalado pela simulação. */
  update(dt: number): void {
    this.time += dt;
    // Luz de advertência intermitente
    const blink = Math.sin(this.time * 5) > 0;
    (this.warningLight.material as THREE.MeshStandardMaterial).emissiveIntensity = blink ? 5 : 0.4;

    if (!this.enabled) {
      this.updateCablesAndSpreader();
      return;
    }

    const H = 60; // usado apenas para limites; valores reais nos alvos
    this.phaseTime += dt;
    const smooth = (from: number, to: number, k: number) => from + (to - from) * easeInOutQuad(Math.min(1, k));

    switch (this.phase) {
      case "AGUARDANDO": {
        this.trolleyX = smooth(this.trolleyX, this.targets.shipX, dt * 0.8);
        this.spreaderY = smooth(this.spreaderY, H * 0.72, dt * 0.8);
        if (this.phaseTime > 1.2) this.enter("POSICIONAR");
        break;
      }
      case "POSICIONAR": {
        this.trolleyX = smooth(this.trolleyX, this.targets.shipX, dt * 2.2);
        if (Math.abs(this.trolleyX - this.targets.shipX) < 0.3) this.enter("DESCER");
        break;
      }
      case "DESCER": {
        this.spreaderY -= dt * 9;
        const lowest = this.targets.shipDeckY; // topo dos contêineres no navio
        if (this.spreaderY <= lowest) {
          this.spreaderY = lowest;
          this.enter("ACORLAR");
        }
        break;
      }
      case "ACORLAR": {
        if (this.phaseTime > 0.8) {
          this.currentContainerId = randomContainerId();
          this.onPicked?.(this.currentContainerId);
          this.enter("ELETVAR");
        }
        break;
      }
      case "ELETVAR": {
        this.spreaderY += dt * 11;
        const clearHeight = H * 0.72 - 6;
        if (this.spreaderY >= clearHeight) {
          this.spreaderY = clearHeight;
          this.enter("TRANSPORTAR");
        }
        break;
      }
      case "TRANSPORTAR": {
        this.trolleyX = smooth(this.trolleyX, this.targets.yardX, dt * 1.1);
        if (Math.abs(this.trolleyX - this.targets.yardX) < 0.4) this.enter("DEPOSITAR");
        break;
      }
      case "DEPOSITAR": {
        this.spreaderY -= dt * 9;
        const deckY = this.targets.yardDeckY; // topo das pilhas do pátio
        if (this.spreaderY <= deckY) {
          this.spreaderY = deckY;
          this.enter("DESCORLAR");
        }
        break;
      }
      case "DESCORLAR": {
        if (this.phaseTime > 0.8) {
          this.onDropped?.(this.currentContainerId);
          this.cyclesCompleted++;
          this.enter("RECOLHER");
        }
        break;
      }
      case "RECOLHER": {
        this.spreaderY = smooth(this.spreaderY, H * 0.72, dt * 1.4);
        if (this.phaseTime > 1.5) this.enter("AGUARDANDO");
        break;
      }
    }

    this.trolley.position.set(this.trolleyX, H * 0.72 + 1.6, 0);
    this.spreader.position.set(this.trolleyX, this.spreaderY, 0);
    if (this.trolleyCab) this.trolleyCab.position.x = this.trolleyX;

    this.updateCablesAndSpreader();
  }

  private enter(phase: CranePhase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  /** Mantém cabos conectados entre trolley e spreader, escalando por frame. */
  private updateCablesAndSpreader(): void {
    const topY = 60 * 0.72 + 1.2;
    const botY = this.spreaderY;
    const len = Math.max(0.2, topY - botY);
    const midY = (topY + botY) / 2;
    const offs = [[-5.5, -1.1], [5.5, -1.1], [-5.5, 1.1], [5.5, 1.1]];
    for (let i = 0; i < this.cables.length; i++) {
      const c = this.cables[i];
      c.scale.set(1, len, 1);
      c.position.set(this.trolleyX + offs[i][0], midY, offs[i][1]);
    }
  }

  /** Move as rodas conforme deslocamento simulado do guindaste (opcional). */
  rollWheels(distance: number): void {
    for (const w of this.wheels) w.rotation.y += distance * 0.5;
  }
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

let containerCounter = 42;
function randomContainerId(): string {
  const prefixes = ["PRTU", "MSCU", "TGHU", "HLXU"];
  const p = prefixes[containerCounter % prefixes.length];
  containerCounter++;
  return `${p}-${String(containerCounter).padStart(4, "0")}`;
}