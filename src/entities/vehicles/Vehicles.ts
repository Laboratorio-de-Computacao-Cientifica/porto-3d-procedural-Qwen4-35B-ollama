import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { makeSelectable, SelectableInfo } from "../../core/InteractionManager";
import { buildContainer } from "../container/ContainerStack";

export interface PathVehicle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  speed: number;      // m/s ao longo da curva
  distance: number;   // distância acumulada (m)
  length: number;     // comprimento do veículo (para parar na portaria)
  wheels: THREE.Object3D[];
  name: string;
  paused: boolean;
  onStop?: () => void;
  onDepart?: () => void;
}

/** Caminhão cisterna/transportadora procedural. */
export function buildTruck(
  mats: MaterialFactory, geos: GeometryFactory, rng: () => number, withContainer: boolean
): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const cabColors = [0xb8452c, 0x2b6cb0, 0xd8b021, 0x3f7d4a];
  const cabMat = mats.paintedSteel(cabColors[Math.floor(rng() * cabColors.length)], 0.4);
  const chassisMat = mats.paintedSteel(0x24272b, 0.7);

  // Chassi
  const chassis = new THREE.Mesh(geos.box(15, 0.5, 2.4), chassisMat);
  chassis.position.y = 1.1;
  group.add(chassis);

  // Cabine
  const cab = new THREE.Mesh(geos.box(2.8, 2.4, 2.5), cabMat);
  cab.position.set(6.2, 2.5, 0);
  cab.castShadow = true;
  group.add(cab);
  const windshield = new THREE.Mesh(geos.box(0.15, 1.1, 2.3), mats.glass());
  windshield.position.set(7.65, 3.0, 0);
  group.add(windshield);
  for (const sz of [-1, 1]) {
    const mirror = new THREE.Mesh(geos.box(0.1, 0.5, 0.35), chassisMat);
    mirror.position.set(7.2, 3.2, sz * 1.5);
    group.add(mirror);
  }
  // Para-choque e tanque
  const bumper = new THREE.Mesh(geos.box(0.4, 0.8, 2.5), mats.paintedSteel(0x8a8f94, 0.5));
  bumper.position.set(7.8, 1.1, 0);
  group.add(bumper);
  const tank = new THREE.Mesh(geos.cylinder(0.7, 0.7, 2, 12), mats.galvanized());
  tank.rotation.z = Math.PI / 2;
  tank.position.set(3.6, 1.6, 0);
  group.add(tank);

  // Faróis e lanternas (emissivos, controlados pelo ciclo dia/noite)
  const headlight = mats.emissive(0xfff4c0, 0);
  const taillight = mats.emissive(0xff3322, 0);
  for (const sz of [-0.8, 0.8]) {
    const hl = new THREE.Mesh(geos.box(0.1, 0.35, 0.5), headlight);
    hl.position.set(7.85, 1.9, sz);
    group.add(hl);
    const tl = new THREE.Mesh(geos.box(0.1, 0.35, 0.5), taillight);
    tl.position.set(-7.4, 1.6, sz);
    group.add(tl);
  }

  // Rodas (eixo dianteiro simples + traseiro duplo)
  const wheelGeo = geos.cylinder(0.62, 0.62, 0.5, 12);
  const wheelPositions: Array<[number, number]> = [[5.6, 0], [5.6, 1], [-2.2, 0], [-2.2, 1], [-4.2, 0], [-4.2, 1]];
  for (const [wx, axle] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, mats.rubber());
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.62, (axle === 0 ? 1 : -1) * 1.15);
    group.add(w);
    wheels.push(w);
  }

  // Carreta + contêiner opcional
  const trailer = new THREE.Mesh(geos.box(12.4, 0.3, 2.5), chassisMat);
  trailer.position.set(-1.5, 1.5, 0);
  group.add(trailer);
  if (withContainer) {
    const cont = buildContainer(mats, geos, "40ft", Math.floor(rng() * 10), "TRDL0001");
    cont.position.set(-1.5, 1.7, 0);
    group.add(cont);
  }

  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; }
  });
  return { group, wheels };
}

/** Empilhadeira reach stacker com braço telescópico animado. */
export function buildReachStacker(
  mats: MaterialFactory, geos: GeometryFactory
): { group: THREE.Group; boom: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const bodyMat = mats.paintedSteel(0xc23a2c, 0.45);

  const chassis = new THREE.Mesh(geos.box(8, 1.2, 3.2), bodyMat);
  chassis.position.y = 1.5;
  chassis.castShadow = true;
  group.add(chassis);

  // Cabine alta à frente
  const cab = new THREE.Mesh(geos.box(2.2, 2, 2.6), mats.glass());
  cab.position.set(2.6, 3.2, 0);
  group.add(cab);
  const cabFrame = new THREE.Mesh(geos.box(2.35, 0.3, 2.75), bodyMat);
  cabFrame.position.set(2.6, 4.3, 0);
  group.add(cabFrame);

  // Contrapeso traseiro
  const cw = new THREE.Mesh(geos.box(1.6, 1.8, 3.0), mats.paintedSteel(0x30343a, 0.7));
  cw.position.set(-3.6, 1.9, 0);
  group.add(cw);

  // Pneus industriais grandes
  const tireGeo = geos.cylinder(1.15, 1.15, 0.9, 14);
  for (const [wx, wz] of [[2.8, 1], [2.8, -1], [-2.6, 1], [-2.6, -1]]) {
    const w = new THREE.Mesh(tireGeo, mats.rubber());
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 1.15, wz * 1.5);
    group.add(w);
    wheels.push(w);
  }

  // Braço telescópico (grupo pivô na frente)
  const boom = new THREE.Group();
  const arm = new THREE.Mesh(geos.box(9, 0.9, 1.4), bodyMat);
  arm.position.set(4.5, 0, 0);
  arm.castShadow = true;
  boom.add(arm);
  const armTip = new THREE.Mesh(geos.box(2.4, 0.4, 2.6), mats.paintedSteel(0xd8b021, 0.5));
  armTip.position.set(9.5, -0.4, 0);
  boom.add(armTip);
  // Cilindro hidráulico estilizado
  const cyl = new THREE.Mesh(geos.cylinder(0.18, 0.18, 5, 8), mats.galvanized());
  cyl.rotation.z = Math.PI / 2.6;
  cyl.position.set(2.2, -0.8, 0);
  boom.add(cyl);
  boom.position.set(1.5, 3.4, 0);
  group.add(boom);

  // Luz de advertência
  const beacon = new THREE.Mesh(geos.sphere(0.25, 6), mats.emissive(0xffaa00, 3));
  beacon.position.set(2.6, 4.7, 0);
  group.add(beacon);

  return { group, boom, wheels };
}

/** Rebocador procedural para percurso marítimo lento. */
export function buildTugboat(
  mats: MaterialFactory, geos: GeometryFactory
): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const hullMat = mats.paintedSteel(0x1f2a33, 0.55);
  const redMat = mats.paintedSteel(0x7a2020, 0.6);

  // Casco curto e robusto
  const hull = new THREE.Mesh(geos.box(16, 3.2, 6.4), hullMat);
  hull.position.y = 0.4;
  hull.castShadow = true;
  group.add(hull);
  const stripe = new THREE.Mesh(geos.box(16.1, 1, 6.5), redMat);
  stripe.position.y = -1.0;
  group.add(stripe);
  // Proa inclinada (cone achatado)
  const bow = new THREE.Mesh(geos.cone(3.2, 5, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(10, 0.4, 0);
  group.add(bow);

  // Superestrutura
  const wheelhouse = new THREE.Mesh(geos.box(5, 3, 4.6), mats.paintedSteel(0xe8e6df, 0.5));
  wheelhouse.position.set(-2, 3.4, 0);
  wheelhouse.castShadow = true;
  group.add(wheelhouse);
  const win = new THREE.Mesh(geos.box(5.05, 1, 4.65), mats.glass());
  win.position.set(-2, 4.0, 0);
  group.add(win);
  const funnel = new THREE.Mesh(geos.cylinder(0.7, 0.8, 2.2, 8), mats.paintedSteel(0x24272b, 0.7));
  funnel.position.set(-5.2, 4.6, 0);
  group.add(funnel);
  // Defensas de pneu laterais
  const fenderGeo = geos.torus(0.6, 0.22, 8, 14);
  for (let i = 0; i < 5; i++) {
    for (const sz of [-1, 1]) {
      const f = new THREE.Mesh(fenderGeo, mats.rubber());
      f.position.set(-6 + i * 3, 1.2, sz * 3.4);
      group.add(f);
    }
  }
  // Luzes de navegação
  const navLight = new THREE.Mesh(geos.sphere(0.22, 6), mats.emissive(0x22ff44, 0));
  navLight.position.set(-2, 5.2, 2.2);
  group.add(navLight);
  wheels.push(navLight);

  return { group, wheels };
}

export interface RouteConfig {
  waypoints: Array<[number, number]>;
  speed: number;
  closed?: boolean;
}

/**
 * Controlador de veículos sobre curvas Catmull-Rom, com orientação
 * pela tangente e rotação de rodas proporcional à distância.
 */
export class VehicleController {
  private vehicles: PathVehicle[] = [];
  private tmpPos = new THREE.Vector3();
  private tmpTan = new THREE.Vector3();

  add(config: RouteConfig, build: () => { group: THREE.Group; wheels: THREE.Object3D[] }, name: string, speed: number): PathVehicle {
    const points = config.waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(points, config.closed ?? true, "catmullrom", 0.35);
    const built = build();
    built.group.name = name;
    const pv: PathVehicle = {
      group: built.group,
      curve,
      speed,
      distance: 0,
      length: 16,
      wheels: built.wheels,
      name,
      paused: false,
    };
    const info: SelectableInfo = {
      name,
      kind: "Veículo industrial",
      details: () => [
        ["Velocidade simulada", `${(pv.speed).toFixed(1)} m/s`],
        ["Distância acumulada", `${pv.distance.toFixed(0)} m`],
        ["Estado", pv.paused ? "Pausado" : "Em rota"],
      ],
    };
    makeSelectable(built.group, info);
    this.vehicles.push(pv);
    return pv;
  }

  each(): PathVehicle[] {
    return this.vehicles;
  }

  update(dt: number): void {
    for (const pv of this.vehicles) {
      if (pv.paused) continue;
      pv.distance += pv.speed * dt;
      const t = (pv.distance % pv.curve.getLength()) / pv.curve.getLength();
      pv.curve.getPointAt(t, this.tmpPos);
      pv.curve.getTangentAt(t, this.tmpTan);
      pv.group.position.copy(this.tmpPos);
      pv.group.rotation.y = Math.atan2(-this.tmpTan.z, this.tmpTan.x);
      const wheelSpin = (pv.speed * dt) / 0.62;
      for (const w of pv.wheels) {
        // Rodas cilíndricas rotacionadas em X: giram em torno do eixo local
        w.rotation.y += wheelSpin;
      }
    }
  }
}