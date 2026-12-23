import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";

export type ContainerType = "20ft" | "40ft" | "high-cube" | "reefer";

export interface ContainerData {
  id: string;
  type: ContainerType;
  color: number;
  location: "ship" | "yard" | "truck" | "crane";
  position: { x: number; y: number; z: number };
  status: "stored" | "moving" | "loading" | "unloading";
}

interface StackOptions {
  width: number;   // extensão total (eixo X) disponível
  depth: number;   // profundidade total (eixo Z)
  levels: number;
  bayLength: number; // 12.19 (40ft) ou 6.06 (20ft)
  cellWidth: number;
  cellDepth: number;
  height: number;   // 2.59 real; usamos 2.6
  gap: number;
}

const PREFIXES = ["PRTU", "MSCU", "TGHU", "HLXU", "OOLU", "CRGU"];

/**
 * Contêiner unitário procedural: corpo com textura de nervuras,
 * molduras de canto e portas traseiras estilizadas.
 */
export function buildContainer(
  mats: MaterialFactory, geos: GeometryFactory, type: ContainerType, colorIndex: number, id: string
): THREE.Group {
  const g = new THREE.Group();
  const length = type === "20ft" ? 6.06 : 12.19;
  const height = type === "high-cube" ? 2.9 : 2.6;
  const width = 2.44;

  const faceMat = mats.container(colorIndex, id.slice(-4));
  const body = new THREE.Mesh(geos.box(length, height, width), faceMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Reforços de canto (4 colunas verticais)
  const cornerMat = mats.paintedSteel(0x2f3338, 0.7);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const corner = new THREE.Mesh(geos.box(0.22, height, 0.22), cornerMat);
      corner.position.set(sx * (length / 2 - 0.11), height / 2, sz * (width / 2 - 0.11));
      g.add(corner);
    }
  }
  // Moldura superior
  const topFrame = new THREE.Mesh(geos.box(length + 0.1, 0.12, width + 0.1), cornerMat);
  topFrame.position.y = height;
  g.add(topFrame);

  // Portas traseiras: batentes + barras de travamento
  const doorMat = mats.paintedSteel(0x40474e, 0.65);
  for (const sz of [-0.55, 0.55]) {
    const bar = new THREE.Mesh(geos.cylinder(0.05, 0.05, height * 0.92, 5), doorMat);
    bar.position.set(-length / 2 - 0.08, height / 2, sz);
    g.add(bar);
  }
  if (type === "reefer") {
    // Unidade refrigerada: painel de máquina em uma extremidade
    const unit = new THREE.Mesh(geos.box(0.8, height * 0.8, width * 0.9), mats.paintedSteel(0xd8d8d2, 0.5));
    unit.position.set(-length / 2 - 0.3, height / 2, 0);
    g.add(unit);
  }
  return g;
}

/**
 * Preenche uma área com pilhas de contêineres (fileiras × colunas × níveis),
 * usando InstancedMesh por paleta de cores para reduzir draw calls.
 */
export class ContainerStack {
  readonly group: THREE.Group;
  readonly instances: THREE.InstancedMesh[] = [];
  private paletteCount = 10;

  constructor(mats: MaterialFactory, geos: GeometryFactory, rng: SeededRandom, opts: StackOptions) {
    this.group = new THREE.Group();
    this.group.name = "container-stack";

    const { width, depth, levels } = opts;
    const cellsX = Math.max(1, Math.floor(width / opts.cellWidth));
    const cellsZ = Math.max(1, Math.floor(depth / opts.cellDepth));
    const originX = -((cellsX * opts.cellWidth) / 2) + opts.cellWidth / 2;
    const originZ = -((cellsZ * opts.cellDepth) / 2) + opts.cellDepth / 2;

    // Matriz de ocupação para impedir sobreposição e variar alturas
    const heights: number[][] = [];
    for (let x = 0; x < cellsX; x++) {
      heights.push([]);
      for (let z = 0; z < cellsZ; z++) {
        heights[x].push(rng.next() < 0.7 ? rng.int(1, levels) : rng.int(1, Math.max(1, levels - 1)));
      }
    }

    const boxGeo = new THREE.BoxGeometry(
      opts.bayLength - opts.gap, opts.height - opts.gap, 2.44 - opts.gap * 0.5
    );

    // Uma InstancedMesh por cor (material com textura de nervuras)
    const matrices: THREE.Matrix4[][] = [];
    for (let c = 0; c < this.paletteCount; c++) matrices.push([]);

    const m4 = new THREE.Matrix4();
    for (let x = 0; x < cellsX; x++) {
      for (let z = 0; z < cellsZ; z++) {
        const stackN = heights[x][z];
        const colorIdx = rng.int(0, this.paletteCount - 1);
        for (let lv = 0; lv < stackN; lv++) {
          const px = originX + x * opts.cellWidth + (opts.bayLength - 2.44) / 2 * 0;
          const pz = originZ + z * opts.cellDepth;
          const py = lv * opts.height + opts.height / 2;
          m4.makeTranslation(px, py, pz);
          matrices[colorIdx].push(m4.clone());
        }
      }
    }

    for (let c = 0; c < this.paletteCount; c++) {
      const list = matrices[c];
      if (!list.length) continue;
      const mat = mats.container(c, PREFIXES[c % PREFIXES.length]);
      const inst = new THREE.InstancedMesh(boxGeo, mat, list.length);
      list.forEach((mm, i) => inst.setMatrixAt(i, mm));
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instances.push(inst);
    }
    void geos;
  }
}