import * as THREE from "three";
import { sceneConfig, layout } from "../config/sceneConfig";
import { RenderManager } from "../core/RenderManager";
import { CameraManager } from "../core/CameraManager";
import { SimulationManager } from "../core/SimulationManager";
import { InteractionManager } from "../core/InteractionManager";
import { EventBus } from "../core/EventBus";
import { MaterialFactory } from "../procedural/MaterialFactory";
import { SceneManager } from "../core/SceneManager";
import { GeometryFactory } from "../procedural/GeometryFactory";
import { SeededRandom } from "../procedural/SeededRandom";
import { Ship } from "../entities/ship/Ship";
import { Crane } from "../entities/crane/Crane";
import { ContainerStack } from "../entities/container/ContainerStack";
import {
  buildTruck, buildReachStacker, buildTugboat, VehicleController,
} from "../entities/vehicles/Vehicles";
import {
  buildWarehouse, buildOffice, buildGatehouse, buildLightTower, buildYardMarkings,
} from "../entities/buildings/Buildings";
import { Quay, buildGround } from "../entities/infrastructure/Quay";
import { Water } from "../environment/Water";
import { DayNightCycle } from "../environment/DayNightCycle";
import { WeatherSystem } from "../environment/Weather";
import { ControlPanel } from "../ui/ControlPanel";
import { ObjectInspector } from "../ui/ObjectInspector";
import { PerformanceMonitor } from "../ui/PerformanceMonitor";
import { HelpPanel } from "../ui/HelpPanel";

/**
 * Application Controller: inicialização, integração de módulos
 * e ciclo de vida da aplicação (seção 18.1).
 */
export class Application {
  private eventBus = new EventBus();
  private sim!: SimulationManager;
  private mats = new MaterialFactory();
  private geos = new GeometryFactory();
  private rng: SeededRandom;
  private sceneMgr!: SceneManager;
  private renderMgr!: RenderManager;
  private camMgr!: CameraManager;
  private interaction!: InteractionManager;
  private water!: Water;
  private dayNight!: DayNightCycle;
  private weather!: WeatherSystem;
  private vehicles = new VehicleController();
  private ship!: Ship;
  private crane!: Crane;
  trucksPaused = false;
  private tugPathT = 0;
  private tugCurve!: THREE.CatmullRomCurve3;
  private tugGroup: THREE.Group | null = null;

  private reachBoom: THREE.Group | null = null;
  private barrierArm: THREE.Group | null = null;
  private barrierPhase = 0;
  private nightLampMats: THREE.MeshStandardMaterial[] = [];
  private selectedObject: THREE.Object3D | null = null;
  private containersMoved = 0;
  private containersPicked = 0;
  private disposed = false;

  constructor(private container: HTMLElement) {
    this.rng = new SeededRandom(sceneConfig.seed);
  }

  /** Ponto de entrada real (evita require; usado pelo main.ts). */
  static bootstrap(container: HTMLElement): Application {
    const app = new Application(container);
    app.init();
    return app;
  }

  private init(): void {
    try {
      this.renderMgr = new RenderManager(this.container);
    } catch (err) {
      this.showFatalError("WebGL indisponível neste navegador.", err);
      return;
    }

    this.sceneMgr = new SceneManager();
    this.camMgr = new CameraManager(this.container);
    this.sim = new SimulationManager(sceneConfig.simulation.autoStart);

    // Água
    this.water = new Water(this.mats);
    this.sceneMgr.group("water").add(this.water.mesh);

    // Terreno + cais
    const ground = buildGround(this.mats, 900, 440, 0.02, -200); // z de -420 a 20 (borda do cais)
    this.sceneMgr.group("ground").add(ground);
    const quay = new Quay(this.mats, this.geos, layout.quay.width, layout.quay.depth, layout.quay.height, layout.quay.edgeZ);
    this.sceneMgr.group("quay").add(quay.group);

    // Navio atracado ao lado do cais (eixo X paralelo à borda)
    this.ship = new Ship(this.mats, this.geos, {
      length: sceneConfig.ship.length,
      beam: sceneConfig.ship.beam,
      levels: sceneConfig.ship.containerLevels,
      hullColor: sceneConfig.ship.hullColor,
      bottomColor: sceneConfig.ship.bottomColor,
      name: sceneConfig.ship.name,
    }, sceneConfig.seed);
    this.ship.group.position.set(-10, layout.water.y + 1.2, layout.ship.mooredZ);
    this.ship.group.rotation.y = Math.PI; // proa (+X) para leste, borda de bombordo encostada no cais
    this.sceneMgr.group("ship").add(this.ship.group);

    // Guindaste STS sobre o cais
    this.crane = new Crane(this.mats, this.geos, {
      height: sceneConfig.crane.height,
      boomReach: sceneConfig.crane.boomReach,
      seed: sceneConfig.seed,
    });
    this.crane.group.position.set(20, layout.quay.height, layout.quay.edgeZ + 14);
    // Alvos do ciclo: trolley sobre a fileira de contêineres do navio (mar,
    // z>20) e sobre a pilha do pátio (terra, z<-20). Alturas de pousada
    // referem-se ao topo das cargas em cada área (Y mundial).
    this.crane.setCycleTargets(
      10,      // X relativo ao guindaste: sobre a carga do navio
      55,      // X relativo ao guindaste: sobre a pilha do pátio
      10.7,    // topo dos contêineres no convés (world Y)
      10.5,    // topo da pilha do pátio (world Y, ~4 níveis)
    );
    this.crane.onPicked = () => { this.containersPicked++; };
    this.crane.onDropped = () => { this.containersMoved++; this.eventBus.emit("CONTAINER_DROPPED"); };
    this.sceneMgr.group("crane").add(this.crane.group);

    // Pátio de contêineres (duas áreas, atrás do cais)
    const yardStack = new ContainerStack(this.mats, this.geos, this.rng, {
      width: 70, depth: 40, levels: sceneConfig.yard.maxStackHeight,
      bayLength: 12.19, cellWidth: 13, cellDepth: 3, height: 2.6, gap: 0.15,
    });
    yardStack.group.position.set(-80, 0.05, -55);
    this.sceneMgr.group("containers").add(yardStack.group);

    const yardStack2 = new ContainerStack(this.mats, this.geos, this.rng, {
      width: 55, depth: 28, levels: sceneConfig.yard.maxStackHeight - 1,
      bayLength: 12.19, cellWidth: 13, cellDepth: 3, height: 2.6, gap: 0.15,
    });
    yardStack2.group.position.set(35, 0.05, -60);
    this.sceneMgr.group("containers").add(yardStack2.group);

    // Sinalização horizontal
    this.sceneMgr.group("markings").add(buildYardMarkings(this.mats, this.geos, this.rng));

    // Edificações
    const wh1 = buildWarehouse(this.mats, this.geos, 45, 22, 11);
    wh1.position.set(-95, 0, -105);
    this.sceneMgr.group("buildings").add(wh1);
    const wh2 = buildWarehouse(this.mats, this.geos, 35, 18, 9);
    wh2.position.set(-40, 0, -110);
    this.sceneMgr.group("buildings").add(wh2);
    const office = buildOffice(this.mats, this.geos, 18, 12, 3);
    office.position.set(60, 0, -20);
    this.sceneMgr.group("buildings").add(office);
    const gate = buildGatehouse(this.mats, this.geos);
    gate.group.position.set(105, 0, -35);
    this.sceneMgr.group("buildings").add(gate.group);
    this.barrierArm = gate.barrier;

    // Torres de iluminação
    const towerSpots: Array<[number, number]> = [[-120, -20], [-20, -95], [70, -85], [115, -60]];
    for (const [tx, tz] of towerSpots) {
      const tower = buildLightTower(this.mats, this.geos, 28);
      tower.group.position.set(tx, 0, tz);
      this.sceneMgr.group("lights").add(tower.group);
      this.nightLampMats.push(...(tower.lamps as THREE.Mesh[]).map((m) => m.material as THREE.MeshStandardMaterial));
    }

    // Veículos: caminhões em rota fechada pelo pátio
    const truckRoute: Array<[number, number]> = [
      [100, -12], [40, -12], [-40, -12], [-95, -14], [-108, -40],
      [-60, -88], [0, -92], [55, -88], [100, -60], [112, -30],
    ];
    const vehiclesGroup = this.sceneMgr.group("vehicles");
    for (let i = 0; i < sceneConfig.vehicles.trucks; i++) {
      const pv = this.vehicles.add(
        { waypoints: truckRoute, speed: 8 + i * 1.5, closed: true },
        () => {
          const t = buildTruck(this.mats, this.geos, () => this.rng.next(), i % 2 === 0);
          vehiclesGroup.add(t.group);
          return t;
        },
        `CAMINHÃO PRT-${String(i + 1).padStart(2, "0")}`,
        8 + i * 1.5
      );
      pv.distance = i * 40;
    }

    // Reach stacker operando no pátio (rota curta + braço animado)
    const reach = buildReachStacker(this.mats, this.geos);
    this.reachBoom = reach.boom;
    const reachRoute: Array<[number, number]> = [[-70, -38], [-30, -40], [10, -38], [-20, -36]];
    this.vehicles.add(
      { waypoints: reachRoute, speed: 4, closed: true },
      () => {
        vehiclesGroup.add(reach.group);
        return { group: reach.group, wheels: reach.wheels };
      },
      "REACH STACKER RS-01", 4
    );

    // Empilhadeira (rota curta)
    const forkliftRoute: Array<[number, number]> = [[50, -50], [70, -48], [60, -66], [40, -64]];
    this.vehicles.add(
      { waypoints: forkliftRoute, speed: 3, closed: true },
      () => {
        const fk = buildTruck(this.mats, this.geos, () => this.rng.next(), false);
        fk.group.scale.setScalar(0.35);
        vehiclesGroup.add(fk.group);
        return { group: fk.group, wheels: fk.wheels };
      },
      "EMPILHADEIRA FK-01", 3
    );

    // Rebocador em percurso marítimo
    const tug = buildTugboat(this.mats, this.geos);
    this.tugGroup = tug.group;
    this.tugCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-160, layout.water.y + 0.8, 130),
      new THREE.Vector3(-40, layout.water.y + 0.8, 160),
      new THREE.Vector3(90, layout.water.y + 0.8, 140),
      new THREE.Vector3(180, layout.water.y + 0.8, 100),
      new THREE.Vector3(60, layout.water.y + 0.8, 110),
      new THREE.Vector3(-80, layout.water.y + 0.8, 105),
    ], true, "catmullrom", 0.4);
    this.sceneMgr.group("maritime").add(tug.group);

    // Boias
    this.buildBuoys();

    // Ambientes: ciclo dia/noite + clima
    this.dayNight = new DayNightCycle(this.sceneMgr.scene, this.mats, this.water, this.camMgr);
    this.dayNight.setHour(sceneConfig.environment.hour);
    this.weather = new WeatherSystem(this.sceneMgr);
    this.weather.setWeather(sceneConfig.environment.weather);

    // Interatividade
    this.interaction = new InteractionManager(this.sceneMgr.scene, this.renderMgr.renderer.domElement, this.camMgr.perspective);
    this.interaction.onSelect = (obj) => {
      this.inspector?.show(obj);
      this.selectedObject = obj;
      this.eventBus.emit("OBJECT_SELECTED", obj);
    };
    this.interaction.onDeselect = () => {
      this.inspector?.hide();
      this.selectedObject = null;
      this.eventBus.emit("OBJECT_DESELECTED");
    };
    this.interaction.focusCallback = (center, dist) => this.camMgr.focusOn(center, dist);
    // Exposição da câmera para o modo isométrico ortográfico
    this.camMgr.onActiveCameraChanged = (cam) => this.renderMgr.setActiveCamera(cam);
    // Modo isométrico (maquete) não usa neblina
    this.camMgr.onFogSuppressed = (suppressed) => this.weather.setSuppressed(suppressed);
    this.camMgr.attachTo(this.renderMgr.renderer.domElement);
    this.renderMgr.bind(this.sceneMgr.scene, this.camMgr.perspective);
    this.renderMgr.setQuality(sceneConfig.quality);

    // Ciclo dia/noite: exposição do renderer
    this.dayNight.onExposure = (exp) => {
      this.renderMgr.renderer.toneMappingExposure = exp;
    };

    // UI
    this.inspector = new ObjectInspector(this.eventBus);
    this.monitor = new PerformanceMonitor(this.renderMgr);
    this.panel = new ControlPanel(
      this, this.eventBus, this.sceneMgr, this.camMgr, this.dayNight, this.weather,
      (q) => this.renderMgr.setQuality(q)
    );
    this.help = new HelpPanel();

    // Teclado
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("porto:focus", this.onFocusRequest);
    window.addEventListener("porto:SIMULATION_STATE_CHANGED", this.onSimStateRequest);
    this.onResize();

    // Loop
    this.sim.register((dt) => this.onSimTick(dt));
    this.bindSimControls();
    this.loop();

    this.sim.setState(sceneConfig.simulation.autoStart ? "RUNNING" : "READY");
    this.eventBus.emit("SIMULATION_STATE_CHANGED", this.sim.state);
  }

  private inspector!: ObjectInspector;
  private monitor!: PerformanceMonitor;
  private panel: ControlPanel | undefined;
  private help!: HelpPanel;



  // ---------- Laço principal ----------
  private lastTs = performance.now();

  private loop = (): void => {
    if (this.disposed) return;
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const dtReal = Math.min((now - this.lastTs) / 1000, 0.1);
    this.lastTs = now;

    this.sim.update(dtReal);
    this.camMgr.update(dtReal);
    this.water.update(dtReal);
    this.dayNight.update(dtReal);
    this.renderMgr.render();
    this.monitor.tick();
  };

  /** Atualizações ligadas ao relógio da simulação (pausa/velocidade). */
  private onSimTick(dt: number): void {
    this.ship.update(dt, this.dayNight.isNight());
    this.crane.update(dt);
    this.vehicles.update(dt);
    this.weather.update(dt);

    // Rebocador
    if (this.tugGroup && sceneConfig.simulation.tugboatEnabled) {
      this.tugPathT = (this.tugPathT + dt * 4 / this.tugCurve.getLength()) % 1;
      const p = this.tugCurve.getPointAt(this.tugPathT);
      const tan = this.tugCurve.getTangentAt(this.tugPathT);
      this.tugGroup.position.copy(p);
      this.tugGroup.position.y += Math.sin(this.dayNight.time * 0.8) * 0.15;
      this.tugGroup.rotation.y = Math.atan2(-tan.z, tan.x);
      this.tugGroup.rotation.z = Math.sin(this.dayNight.time * 0.6) * 0.02;
    }

    // Braço do reach stacker (oscilação demonstrativa)
    if (this.reachBoom) {
      this.reachBoom.rotation.z = 0.35 + Math.sin(this.dayNight.time * 0.4) * 0.25;
    }

    // Cancela da portaria (abre/fecha em ciclo lento)
    if (this.barrierArm) {
      this.barrierPhase += dt * 0.25;
      const cycle = this.barrierPhase % (Math.PI * 2);
      const target = cycle < Math.PI ? 0 : Math.PI / 2;
      this.barrierArm.rotation.z += (target - this.barrierArm.rotation.z) * Math.min(1, dt * 2);
    }

    // Luminárias noturnas (emissivas) seguem o ciclo de horário
    const night = this.dayNight.isNight();
    for (const m of this.nightLampMats) m.emissiveIntensity = night ? 3.5 : 0;

    // Indicadores
    this.eventBus.emit("STATS_UPDATED", {
      moved: this.containersMoved,
      picked: this.containersPicked,
      cycles: this.crane.cyclesCompleted,
      cranePhase: this.crane.phase,
      simTime: this.sim.virtualTime,
      hour: this.dayNight.hour,
      state: this.sim.state,
    });
  }

  private bindSimControls(): void {
    this.eventBus.on("SIMULATION_STATE_CHANGED", () => {
      this.eventBus.emit("STATS_UPDATED", {
        moved: this.containersMoved,
        picked: this.containersPicked,
        cycles: this.crane.cyclesCompleted,
        cranePhase: this.crane.phase,
        simTime: this.sim.virtualTime,
        hour: this.dayNight.hour,
        state: this.sim.state,
      });
    });
  }

  // ---------- API pública para UI ----------
  get simulation(): SimulationManager { return this.sim; }
  get craneRef(): Crane { return this.crane; }
  get cameraManager(): CameraManager { return this.camMgr; }
  get dayNightCycle(): DayNightCycle { return this.dayNight; }
  get materialFactory(): MaterialFactory { return this.mats; }

  toggleTrucksPaused(): void {
    this.trucksPaused = !this.trucksPaused;
    for (const v of this.vehicles.each()) v.paused = this.trucksPaused;
  }

  focusSelected(): void {
    if (!this.selectedObject) return;
    const box = new THREE.Box3().setFromObject(this.selectedObject);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    this.camMgr.focusOn(center, Math.max(30, size * 1.4));
  }

  private onFocusRequest = (): void => this.focusSelected();

  private onSimStateRequest = (): void => {
    this.eventBus.emit("SIMULATION_STATE_CHANGED", this.sim.state);
  };

  private buildBuoys(): void {
    const g = this.sceneMgr.group("maritime");
    const mat = mats_plastic(this.mats, 0xd4452c);
    const geo = this.geos;
    for (let i = 0; i < 4; i++) {
      const buoy = new THREE.Group();
      const body = new THREE.Mesh(geo.cylinder(0.5, 0.8, 1.6, 8), mat);
      body.position.y = 0.4;
      const top = new THREE.Mesh(geo.cone(0.5, 1, 6), mats_painted(this.mats, 0xd4452c));
      top.position.y = 1.6;
      const light = new THREE.Mesh(geo.sphere(0.18, 6), this.mats.emissive(0xffff44, 0));
      light.position.y = 2.2;
      buoy.add(body, top, light);
      buoy.position.set(-180 + i * 110, layout.water.y, 150 + (i % 2) * 30);
      buoy.userData.buoyPhase = i * 1.7;
      g.add(buoy);
    }
  }

  private onKey = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    switch (e.key.toLowerCase()) {
      case " ":
        e.preventDefault();
        this.sim.togglePause();
        this.eventBus.emit("SIMULATION_STATE_CHANGED", this.sim.state);
        break;
      case "f": {
        const sel = this.interaction.selected;
        if (sel) {
          const box = new THREE.Box3().setFromObject(sel);
          this.camMgr.focusOn(box.getCenter(new THREE.Vector3()), 60);
        }
        break;
      }
      case "r":
        this.camMgr.setMode("orbital");
        this.eventBus.emit("CAMERA_MODE_CHANGED", "orbital");
        break;
      case "h":
        this.help.toggle();
        break;
      case "1": this.camMgr.setMode("orbital"); break;
      case "2": this.camMgr.setMode("aerial"); break;
      case "3": this.camMgr.setMode("isometric"); break;
      case "4": this.camMgr.setMode("cinematic"); break;
      case "escape":
        this.interaction.select(null);
        if (this.camMgr.currentMode === "cinematic") this.camMgr.setMode("orbital");
        break;
      case "p":
        // Modo apresentação: oculta/mostra painéis secundários
        this.panel?.toggleVisible();
        break;
    }
  };

  private onResize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.renderMgr.setSize(w, h, Math.min(window.devicePixelRatio, sceneConfig.rendering.maxPixelRatio));
    this.camMgr.resize(w, h);
  };

  private showFatalError(msg: string, err?: unknown): void {
    const el = document.createElement("div");
    el.className = "fatal-error";
    el.textContent = `${msg}${err ? ` (${String(err)})` : ""}`;
    document.body.appendChild(el);
  }
}

// Helpers locais para manter o bootstrap enxuto
function mats_plastic(mf: MaterialFactory, color: number): THREE.MeshStandardMaterial {
  return mf.plastic(color);
}
function mats_painted(mf: MaterialFactory, color: number): THREE.MeshStandardMaterial {
  return mf.paintedSteel(color, 0.5);
}