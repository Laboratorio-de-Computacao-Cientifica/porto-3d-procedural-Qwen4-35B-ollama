// Captura screenshots reais da aplicação para o README.
// Uso: node scripts/capture-screenshots.mjs
// Requer: build de produção (npm run build) e chromium do Playwright instalado.
import { chromium } from "playwright";
import { createServer } from "http";
import { readFileSync, existsSync, mkdirSync, rmSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  console.error("Execute 'npm run build' antes de capturar os screenshots.");
  process.exit(1);
}
const outDir = join(root, "public", "screenshots");
mkdirSync(outDir, { recursive: true });
// Remove capturas antigas para o README refletir apenas imagens atuais
for (const f of readFileSync ? [] : []) void f;
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const PORT = 5174;
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const path = join(dist, req.url === "/" ? "index.html" : req.url.split("?")[0]);
  try {
    const data = readFileSync(path);
    const ext = path.slice(path.lastIndexOf("."));
    res.writeHead(200, { "Content-Type": mime[ext] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
// Horário 12:00, céu limpo (config padrão); garante estado inicial conhecido
await page.evaluate(() => {
  const app = window.__portoApp;
  app.dayNightCycle.setHour(12);
  app.dayNightCycle.cycleSpeed = 0;
});
await page.waitForTimeout(4000);

async function pose(px, py, pz, tx, ty, tz) {
  await page.evaluate(([px, py, pz, tx, ty, tz]) => {
    window.__portoApp.cameraManager.setPose(
      { x: px, y: py, z: pz },
      { x: tx, y: ty, z: tz }
    );
  }, [px, py, pz, tx, ty, tz]);
}

async function shot(name) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(outDir, name) });
  console.log(`capturado: ${name}`);
}

// 01 — Visão geral (12h, céu limpo)
await pose(118, 48, 128, -5, 12, 5);
await shot("01-visao-geral.png");

// 02 — Vista aérea completa do terminal
await pose(20, 230, 90, -10, 0, -25);
await shot("02-vista-aerea.png");

// 03 — Navio ancorado no mar (perspectiva do cais)
await pose(70, 14, 95, -30, 8, 58);
await shot("03-navio-no-mar.png");

// 04 — Navio visto do mar aberto
await pose(-120, 10, 140, -10, 8, 58);
await shot("04-navio-do-mar.png");

// 05 — Proa do navio
await pose(95, 8, 80, 60, 8, 58);
await shot("05-proa.png");

// 06 — Superestrutura de popa
await pose(-95, 22, 85, -70, 16, 58);
await shot("06-popa.png");

// 07 — Contêineres no convés
await pose(10, 20, 88, -5, 12, 58);
await shot("07-conves.png");

// 08 — Guindaste em close (estrutura treliçada)
await pose(38, 30, 68, 20, 34, 34);
await shot("08-guindaste.png");

// 09 — Guindaste visto do pátio
await pose(-15, 16, -5, 20, 26, 30);
await shot("09-guindaste-do-patio.png");

// 10 — Ciclo de carga: trolley/spreader (vista lateral do portal)
await pose(55, 12, 20, 15, 10, 34);
await shot("10-ciclo-de-carga.png");

// 11 — Pátio de contêineres (bloco oeste)
await pose(-60, 30, 0, -80, 4, -55);
await shot("11-patio-oeste.png");

// 12 — Pátio de contêineres (bloco leste)
await pose(-10, 26, -20, 35, 4, -60);
await shot("12-patio-leste.png");

// 13 — Veículos em circulação (via principal)
await pose(20, 8, -8, -40, 2, -14);
await shot("13-veiculos.png");

// 14 — Caminhão + reach stacker próximos
await pose(-55, 6, -25, -75, 2, -38);
await shot("14-veiculos-patio.png");

// 15 — Armazéns e portaria
await pose(-70, 18, -70, -40, 6, -105);
await shot("15-armazens.png");

// 16 — Torres de iluminação e cerca
await pose(95, 14, -25, 105, 6, -50);
await shot("16-torres.png");

// 17 — Rebocador em manobra (mar aberto)
await pose(30, 12, 170, -40, 1, 140);
await shot("17-rebocador.png");

// 18 — Seleção de objeto (interação)
await page.mouse.click(560, 340);
await page.waitForTimeout(700);
await shot("18-interacao.png");

// 19 — Vista isométrica (câmera ortográfica)
await page.evaluate(() => window.__portoApp.cameraManager.setMode("isometric"));
await page.waitForTimeout(700);
await shot("19-isometrica.png");

// 20 — Visão do mar para o terminal (horizonte)
await pose(-40, 6, 200, 0, 10, 0);
await shot("20-horario.png");

console.log(errors.length ? `ERROS DE CONSOLE (${errors.length}):\n${errors.slice(0, 10).join("\n")}` : "Nenhum erro de console.");
await browser.close();
server.close();
