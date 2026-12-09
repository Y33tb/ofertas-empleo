import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { config } from './config';
import { scrapers } from './scrapers';
import { aptoEspana } from './scrapers/remoto';
import { puntuar } from './scorer';
import { yaVista, marcarVista } from './db';
import { Oferta, OfertaPuntuada } from './types';

// Fecha en hora de Madrid (evita desfases cuando se ejecuta en UTC)
const hoyMadrid = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(new Date());

async function main() {
  const hoy = hoyMadrid();
  const dir = `output/${hoy}`;
  mkdirSync(dir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const nuevas = new Map<string, Oferta>();
  const porPortal: Record<string, number> = {};
  const errores: string[] = [];
  for (const s of scrapers) {
    porPortal[s.portal] = 0;
    for (const kw of config.keywords) {
      try {
        const res = await s.buscar(browser, kw);
        porPortal[s.portal] += res.length;
        for (const o of res)
          if (o.url && !yaVista(o.id) && aptoEspana(o)) nuevas.set(o.id, o);
      } catch (e) {
        console.error(`${s.portal}/${kw}:`, e);
        errores.push(`${s.portal}/${kw}: ${String((e as Error)?.message ?? e).split('\n')[0].slice(0, 200)}`);
      }
    }
  }
  await browser.close();

  const puntuadas: OfertaPuntuada[] = [];
  for (const o of nuevas.values()) {
    const p = puntuar(o);
    marcarVista(o.id, p?.score ?? 0);
    if (p && p.score >= config.minScore) puntuadas.push(p);
  }
  puntuadas.sort((a, b) => b.score - a.score);
  const top = puntuadas.slice(0, config.maxPerDay);

  let resumen = `# Ofertas ${hoy}\n\nNuevas: ${nuevas.size} · Encajan: ${puntuadas.length}\n\n`;
  for (const o of top) {
    resumen += `## ${o.score} · ${o.titulo} – ${o.empresa}\n${o.ubicacion} · ${o.portal}\n${o.url}\n${o.motivo}\n\n` +
      `<details><summary>Descripción</summary>\n\n${o.descripcion.slice(0, 3000)}\n\n</details>\n\n`;
  }
  resumen += `---\n\nOfertas encontradas por portal: ${Object.entries(porPortal).map(([p, n]) => `${p} ${n}`).join(' · ')}\n`;
  if (errores.length) resumen += `\nErrores (${errores.length}):\n${errores.slice(0, 20).map(e => `- ${e}`).join('\n')}\n`;
  writeFileSync(`${dir}/resumen.md`, resumen);
  // Fecha del último resumen: la tarea de Claude la usa si GitHub retrasa la ejecución
  writeFileSync('output/ultimo.txt', `${hoy}\n`);
  console.log(`Nuevas: ${nuevas.size} · Encajan: ${puntuadas.length} · En resumen: ${top.length}`);
}

main().catch(e => { console.error(e); process.exit(1); });
