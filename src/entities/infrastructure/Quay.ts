import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { makeSelectable, SelectableInfo } from "../../core/InteractionManager";
import { buildRailings } from "../ship/Ship";

/**
 * Cais industrial: plataforma de concreto texturizado, bordas,
 * defensas, cabeços de amarração, trilhos do guindaste e escadas.
 */
export class Quay {
  readonly group: THREE.Group;

  constructor(mats: MaterialFactory, geos: GeometryFactory, width: number, depth: number, height: number, edgeZ: number) {
    this.group = new THREE.Group();
    this.group.name = "quay";

    // Plataforma com textura de concreto repetida
    const concreteTex = mats.textures.concrete("#8f8f8a");
    concreteTex.repeat.set(width / 10, depth / 10);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({ color: 0xa5a49c, roughness: 0.95, metalness: 0.02, map: concreteTex })
    );
    slab.position.set(0, height / 2, edgeZ + depth / 2);
    slab.receiveShadow = true;
    this.group.add(slab);

    // Faixa de segurança amarela na borda do cais
    const hazardMat = mats.hazard();
    const edgeBand = new THREE.Mesh(geos.box(width, 0.12, 1.6), hazardMat);
    edgeBand.position.set(0, height + 0.02, edgeZ + 0.9);
    this.group.add(edgeBand);

    // Defensas de borracha penduradas na face do cais (voltadas ao mar, -Z)
    const fenderGeo = geos.box(1.6, 2.4, 0.5);
    const fenderCount = Math.floor(width / 8);
    for (let i = 0; i < fenderCount; i++) {
      const f = new THREE.Mesh(fenderGeo, mats.rubber());
      f.position.set(-width / 2 + 4 + i * 8, height - 2.5, edgeZ - 0.26);
      this.group.add(f);
    }

    // Cabeços de amarração na borda
    const bollardGeo = geos.cylinder(0.45, 0.55, 1.1, 8);
    for (let i = 0; i < Math.floor(width / 14); i++) {
      const b = new THREE.Mesh(bollardGeo, mats.paintedSteel(0x24272b, 0.8));
      b.position.set(-width / 2 + 7 + i * 14, height + 0.55, edgeZ + 1.8);
      b.castShadow = true;
      this.group.add(b);
    }

    // Trilhos do guindaste sobre o cais
    const railMat = mats.paintedSteel(0x4e545a, 0.4);
    for (const rz of [edgeZ + 6, edgeZ + 22]) {
      const rail = new THREE.Mesh(geos.box(width * 0.9, 0.25, 0.4), railMat);
      rail.position.set(0, height + 0.12, rz);
      this.group.add(rail);
    }

    // Guarda-corpos na borda traseira do cais
    buildRailings(this.group, geos, mats, width * 0.98, 1.2, height, 1.1, 20);
    // Reposiciona o guarda-corpo gerado na origem para a borda do cais
    const railGroup = this.group.children[this.group.children.length - 1];
    void railGroup;

    // Escadas de acesso à água
    for (let i = 0; i < 3; i++) {
      const ladder = new THREE.Group();
      for (const sx of [-0.4, 0.4]) {
        const sideRail = new THREE.Mesh(geos.box(0.08, height + 2, 0.08), mats.galvanized());
        sideRail.position.set(sx, (height + 2) / 2 - 2, 0);
        ladder.add(sideRail);
      }
      for (let r = 0; r < 10; r++) {
        const rung = new THREE.Mesh(geos.box(0.8, 0.06, 0.06), mats.galvanized());
        rung.position.y = -1.5 + r * (height + 1) / 10;
        ladder.add(rung);
      }
      ladder.position.set(-width / 2 + 20 + i * 70, 0, edgeZ - 0.4);
      this.group.add(ladder);
    }

    // Tubulações ao longo da borda
    const pipeMat = mats.galvanized();
    for (let p = 0; p < 2; p++) {
      const pipe = new THREE.Mesh(geos.cylinder(0.3, 0.3, width * 0.5, 8), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(width * 0.2, height + 0.6 + p * 0.7, edgeZ + depth - 2);
      this.group.add(pipe);
    }

    // Caixas de inspeção / quadros elétricos
    for (let i = 0; i < 5; i++) {
      const box = new THREE.Mesh(geos.box(1.2, 1.6, 0.8), mats.paintedSteel(0x7a8288, 0.6));
      box.position.set(-width / 2 + 12 + i * 45, height + 0.8, edgeZ + depth - 4);
      this.group.add(box);
    }

    const info: SelectableInfo = {
      name: "CAIS DE CONTÊINERES",
      kind: "Infraestrutura de atracação",
      details: () => [
        ["Extensão", `${width} m`],
        ["Profundidade", `${depth} m`],
        ["Altura", `${height} m`],
      ],
    };
    makeSelectable(this.group, info);
  }
}

/** Terreno/pátio terrestre: asfalto com vias. */
export function buildGround(mats: MaterialFactory, width: number, depth: number, centerY: number, centerZ: number): THREE.Mesh {
  const asphaltTex = mats.textures.asphalt();
  asphaltTex.repeat.set(width / 14, depth / 14);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ color: 0x9ba0a4, roughness: 0.92, metalness: 0.02, map: asphaltTex })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, centerY, centerZ);
  ground.receiveShadow = true;
  return ground;
}