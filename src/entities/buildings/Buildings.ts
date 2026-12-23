import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import { makeSelectable, SelectableInfo } from "../../core/InteractionManager";

/** Armazém industrial com telhado inclinado, docas e portões. */
export function buildWarehouse(
  mats: MaterialFactory, geos: GeometryFactory, w: number, d: number, h: number
): THREE.Group {
  const group = new THREE.Group();
  const wallMat = mats.paintedSteel(0x9aa5ad, 0.7);
  const roofMat = mats.paintedSteel(0x5b6b76, 0.6);

  const walls = new THREE.Mesh(geos.box(w, h, d), wallMat);
  walls.position.y = h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Telhado de duas águas
  const roofGeo = new THREE.ConeGeometry(1, 1, 2, 1);
  const roof = new THREE.Mesh(geos.box(w + 1, 0.5, d + 1), roofMat);
  roof.position.y = h + 0.8;
  group.add(roof);
  const ridge = new THREE.Mesh(geos.box(w + 1, 1.2, d * 0.3), roofMat);
  ridge.position.y = h + 1.4;
  group.add(ridge);
  void roofGeo;

  // Portões industriais na fachada frontal
  const doorMat = mats.paintedSteel(0x6e7c86, 0.65);
  const doorCount = Math.max(2, Math.floor(w / 12));
  for (let i = 0; i < doorCount; i++) {
    const door = new THREE.Mesh(geos.box(5, 5.5, 0.3), doorMat);
    door.position.set(-w / 2 + 6 + i * (w - 8) / Math.max(1, doorCount - 1), 2.75, d / 2 + 0.16);
    group.add(door);
    // Doca
    const dock = new THREE.Mesh(geos.box(6, 0.8, 2.4), mats.concrete());
    dock.position.set(door.position.x, 0.4, d / 2 + 1.4);
    group.add(dock);
  }

  // Faixa de janelas alta
  const winBand = new THREE.Mesh(geos.box(w + 0.1, 1.2, d + 0.1), mats.windowGrid(12, 1));
  winBand.position.y = h - 2;
  group.add(winBand);

  // Ventiladores de cobertura
  for (let i = 0; i < 3; i++) {
    const vent = new THREE.Mesh(geos.cylinder(0.8, 0.8, 1.2, 8), mats.galvanized());
    vent.position.set(-w / 3 + i * (w / 3), h + 2, 0);
    group.add(vent);
  }

  // Tubulação externa
  const pipe = new THREE.Mesh(geos.cylinder(0.25, 0.25, w, 8), mats.galvanized());
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0, h - 0.6, -d / 2 - 0.3);
  group.add(pipe);

  return group;
}

/** Prédio administrativo de 2–3 pavimentos. */
export function buildOffice(
  mats: MaterialFactory, geos: GeometryFactory, w: number, d: number, floors: number
): THREE.Group {
  const group = new THREE.Group();
  const h = floors * 3.4;
  const facade = mats.windowGrid(Math.round(w / 3), floors);
  const body = new THREE.Mesh(geos.box(w, h, d), facade);
  body.position.y = h / 2;
  body.castShadow = true;
  group.add(body);
  const roofSlab = new THREE.Mesh(geos.box(w + 0.8, 0.5, d + 0.8), mats.concrete());
  roofSlab.position.y = h + 0.25;
  group.add(roofSlab);
  // Entrada principal
  const entrance = new THREE.Mesh(geos.box(4, 3, 0.4), mats.glass());
  entrance.position.set(0, 1.5, d / 2 + 0.2);
  group.add(entrance);
  const canopy = new THREE.Mesh(geos.box(6, 0.3, 3), mats.paintedSteel(0xd8b021, 0.5));
  canopy.position.set(0, 3.4, d / 2 + 1.4);
  group.add(canopy);
  return group;
}

/** Portaria com guarita, cancela animada e cerca perimetral. */
export function buildGatehouse(
  mats: MaterialFactory, geos: GeometryFactory
): { group: THREE.Group; barrier: THREE.Group } {
  const group = new THREE.Group();
  const booth = new THREE.Mesh(geos.box(3, 3, 3), mats.paintedSteel(0xd8d4cc, 0.6));
  booth.position.y = 1.5;
  booth.castShadow = true;
  group.add(booth);
  const boothWin = new THREE.Mesh(geos.box(3.05, 1, 3.05), mats.glass());
  boothWin.position.y = 2.0;
  group.add(boothWin);
  const roofBox = new THREE.Mesh(geos.box(3.6, 0.3, 3.6), mats.paintedSteel(0xb8452c, 0.5));
  roofBox.position.y = 3.2;
  group.add(roofBox);

  // Cancela animada (braço listrado que gira)
  const barrierPivot = new THREE.Group();
  const arm = new THREE.Mesh(geos.box(7, 0.18, 0.18), mats.hazard());
  arm.position.x = 3.5;
  barrierPivot.add(arm);
  const post = new THREE.Mesh(geos.box(0.5, 1.2, 0.5), mats.paintedSteel(0xd8b021, 0.5));
  post.position.y = 0.6;
  group.add(post);
  barrierPivot.position.set(0, 1.1, 0);
  group.add(barrierPivot);

  // Semáforo da portaria
  const poleMat = mats.paintedSteel(0x30343a, 0.6);
  const pole = new THREE.Mesh(geos.cylinder(0.12, 0.12, 5, 6), poleMat);
  pole.position.set(4, 2.5, 2);
  group.add(pole);
  const redLight = new THREE.Mesh(geos.sphere(0.25, 6), mats.emissive(0xff2222, 0));
  redLight.position.set(4, 5.2, 2.35);
  const greenLight = new THREE.Mesh(geos.sphere(0.25, 6), mats.emissive(0x22ff44, 0));
  greenLight.position.set(4, 4.6, 2.35);
  group.add(redLight, greenLight);

  // Cerca perimetral estilizada (postes + trilhos) ao fundo
  const fenceMat = mats.galvanized();
  for (let i = 0; i < 14; i++) {
    const post2 = new THREE.Mesh(geos.box(0.12, 2.2, 0.12), fenceMat);
    post2.position.set(-20 + i * 3.2, 1.1, -8);
    group.add(post2);
  }
  for (const hy of [0.8, 1.6, 2.1]) {
    const rail = new THREE.Mesh(geos.box(42, 0.06, 0.06), fenceMat);
    rail.position.set(0.8, hy, -8);
    group.add(rail);
  }

  const info: SelectableInfo = {
    name: "PORTARIA PRINCIPAL",
    kind: "Acesso controlado",
    details: () => [["Estado", "Operacional"]],
  };
  makeSelectable(group, info);
  return { group, barrier: barrierPivot };
}

/** Torre de iluminação industrial com refletores emissivos. */
export function buildLightTower(
  mats: MaterialFactory, geos: GeometryFactory, height: number
): { group: THREE.Group; lamps: THREE.Mesh[] } {
  const group = new THREE.Group();
  const base = new THREE.Mesh(geos.box(2.4, 1.2, 2.4), mats.concrete());
  base.position.y = 0.6;
  group.add(base);
  const mast = new THREE.Mesh(geos.cylinder(0.35, 0.5, height, 8), mats.galvanized());
  mast.position.y = height / 2 + 1.2;
  mast.castShadow = true;
  group.add(mast);
  const platform = new THREE.Mesh(geos.box(3, 0.25, 3), mats.galvanized());
  platform.position.y = height + 1.2;
  group.add(platform);

  const lamps: THREE.Mesh[] = [];
  const lampMat = mats.emissive(0xfff2c0, 0);
  for (let i = 0; i < 4; i++) {
    const lamp = new THREE.Mesh(geos.box(0.9, 0.7, 0.5), lampMat);
    const a = (i / 4) * Math.PI * 2;
    lamp.position.set(Math.cos(a) * 1.2, height + 2.0, Math.sin(a) * 1.2);
    lamp.lookAt(0, height + 2.0, 0);
    group.add(lamp);
    lamps.push(lamp);
  }
  // Luz de advertência vermelha
  const beacon = new THREE.Mesh(geos.sphere(0.2, 6), mats.emissive(0xff2222, 2));
  beacon.position.y = height + 2.8;
  group.add(beacon);
  lamps.push(beacon);

  const info: SelectableInfo = {
    name: "TORRE DE ILUMINAÇÃO",
    kind: "Iluminação industrial",
    details: () => [["Altura", `${height} m`]],
  };
  makeSelectable(group, info);
  return { group, lamps };
}

/**
 * Gera sinalização horizontal do pátio (faixas, setas, zebrado)
 * como decalques planos levemente acima do piso.
 */
export function buildYardMarkings(
  mats: MaterialFactory, geos: GeometryFactory, rng: SeededRandom
): THREE.Group {
  const group = new THREE.Group();
  const yellowMat = mats.plastic(0xd8b021);
  const whiteMat = mats.plastic(0xd8d8d2);
  const decalGeo = new THREE.PlaneGeometry(1, 1);
  decalGeo.rotateX(-Math.PI / 2);

  // Faixas de via (duplas)
  const laneY = 0.06;
  for (let i = 0; i < 8; i++) {
    const stripe = new THREE.Mesh(decalGeo, yellowMat);
    stripe.scale.set(6, 1, 0.35);
    stripe.position.set(-95 + i * 9, laneY, -30);
    group.add(stripe);
  }
  // Áreas de stacking demarcadas
  for (let i = 0; i < 6; i++) {
    const outline = new THREE.Mesh(decalGeo, whiteMat);
    outline.scale.set(14, 1, 0.25);
    outline.position.set(-100 + i * 22, laneY, -70);
    group.add(outline);
  }
  // Faixa zebrada de pedestres
  for (let i = 0; i < 7; i++) {
    const zebra = new THREE.Mesh(decalGeo, whiteMat);
    zebra.scale.set(0.8, 1, 5);
    zebra.position.set(-30 + i * 1.4, laneY, -12);
    group.add(zebra);
  }
  void rng;
  void geos;
  return group;
}