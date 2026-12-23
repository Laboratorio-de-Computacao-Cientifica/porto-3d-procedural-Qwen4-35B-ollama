/** Configuração centralizada do cenário (seção 29 do memorial). */
export type QualityProfile = "low" | "medium" | "high" | "ultra";
export type Weather = "clear" | "rain" | "fog";

export interface SceneConfig {
  seed: number;
  quality: QualityProfile;
  simulation: {
    autoStart: boolean;
    speed: number;
    craneEnabled: boolean;
    vehiclesEnabled: boolean;
    tugboatEnabled: boolean;
  };
  environment: {
    hour: number;
    weather: Weather;
    windSpeed: number;
    waterAnimation: boolean;
    fogEnabled: boolean;
    fogDensity: number;
  };
  ship: {
    length: number;
    beam: number;
    containerLevels: number;
    hullColor: number;
    bottomColor: number;
    name: string;
  };
  yard: {
    containerCount: number;
    maxStackHeight: number;
  };
  vehicles: {
    trucks: number;
    reachStackers: number;
    forklifts: number;
  };
  crane: {
    height: number;
    boomReach: number;
    cycleEnabled: boolean;
  };
  rendering: {
    shadows: boolean;
    bloom: boolean;
    maxPixelRatio: number;
  };
}

export const sceneConfig: SceneConfig = {
  seed: 2026,
  quality: "medium",
  simulation: {
    autoStart: true,
    speed: 1,
    craneEnabled: true,
    vehiclesEnabled: true,
    tugboatEnabled: true,
  },
  environment: {
    hour: 16.5,
    weather: "clear",
    windSpeed: 0.3,
    waterAnimation: true,
    fogEnabled: true,
    fogDensity: 0.0035,
  },
  ship: {
    length: 160,
    beam: 25,
    containerLevels: 3,
    hullColor: 0x1c3a5e,
    bottomColor: 0x6e1f1f,
    name: "MV PRT BRILHANTE",
  },
  yard: {
    containerCount: 150,
    maxStackHeight: 4,
  },
  vehicles: {
    trucks: 4,
    reachStackers: 1,
    forklifts: 1,
  },
  crane: {
    height: 60,
    boomReach: 55,
    cycleEnabled: true,
  },
  rendering: {
    shadows: true,
    bloom: false,
    maxPixelRatio: 1.5,
  },
};

/** Parâmetros geométricos derivados, em metros. Eixo Y é vertical. */
export const layout = {
  ground: { width: 260, depth: 190, y: 0 },
  quay: { width: 230, depth: 38, height: 6.5, edgeZ: 20 },
  water: { y: -1.2 },
  ship: { mooredZ: 42 },
  yard: { originX: -115, originZ: -95 },
  buildings: { originX: -125, originZ: -55 },
} as const;