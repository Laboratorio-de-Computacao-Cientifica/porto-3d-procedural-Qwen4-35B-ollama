// Captura screenshots reais da aplicação para o README.
// Uso: node scripts/capture-screenshots.mjs
// Requer: build de produção (npm run build) e chromium do Playwright instalado.
import { chromium } from "playwright";
import { createServer } from "http";
import { readFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  console.error("Execute 'npm run build' antes de capturar os screenshots.");
  process.exit(1);
}
const outDir = join(dist, "screenshots");
mkdirSync(outDir, { recursive: true });

const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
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
await new Promise((r) => server.listen(5174, r));

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto("http://localhost:5174/", { waitUntil: "networkidle" });
await page.waitForTimeout(4000);

// helper: reposiciona câmera diretamente no objeto three.js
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

await pose(118, 48, 128, -5, 12, 5);
await shot("01-visao-geral.png");

await pose(60, 18, 78, -25, 14, 40);
await shot("02-navio.png");

await pose(45, 32, 72, 20, 30, 30);
await shot("03-guindaste.png");

await pose(-60, 45, 15, -70, 4, -55);
await shot("04-patio.png");

await pose(30, 12, -5, -20, 3, -30);
await shot("05-veiculos.png");

// Clique para seleção (interage com o painel)
await page.mouse.click(640, 360);
await page.waitForTimeout(600);
await shot("07-interacao.png");

// Pôr do sol
await page.evaluate(() => window.__portoApp.dayNightCycle.setHour(18.4));
await pose(150, 30, 90, -30, 10, 30);
await shot("06-por-do-sol.png");

// Noturno
await page.evaluate(() => window.__portoApp.dayNightCycle.setHour(22));
await pose(120, 55, 130, -5, 12, 0);
await shot("08-modo-noturno.png");

// Aérea
await page.evaluate(() => { window.__portoApp.dayNightCycle.setHour(10); });
await pose(20, 230, 90, -10, 0, -25);
await shot("09-vista-aerea.png");

console.log(errors.length ? `ERROS DE CONSOLE (${errors.length}):\n${errors.slice(0, 10).join("\n")}` : "Nenhum erro de console.");
await browser.close();
server.close();
