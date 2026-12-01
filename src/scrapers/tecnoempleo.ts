import { Browser } from 'playwright';
import { Scraper, pausa } from './base';
import { Oferta } from '../types';

// Tecnoempleo publica cada oferta con un bloque JSON-LD (schema.org JobPosting):
// es más estable que los selectores CSS.
export const tecnoempleo: Scraper = {
  portal: 'tecnoempleo',
  async buscar(browser: Browser, keyword: string): Promise<Oferta[]> {
    // Navegador con aspecto normal (algunos portales bloquean el user-agent "HeadlessChrome")
    const ctx = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'es-ES',
    });
    const page = await ctx.newPage();
    try {
      const url = `https://www.tecnoempleo.com/ofertas-trabajo/?te=${encodeURIComponent(keyword)}`;
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded' });

      // Enlaces a ofertas: terminan en /rf-<id>
      const enlaces = await page.$$eval('a[href*="/rf-"]', as =>
        [...new Set(as.map(a => (a as HTMLAnchorElement).href.split('?')[0]))].slice(0, 20));
      if (enlaces.length === 0) {
        // Se lanza como error para que aparezca en el resumen y se vea si el portal nos bloquea
        throw new Error(`listado sin ofertas (HTTP ${resp?.status()}, título: "${await page.title()}")`);
      }

      const ofertas: Oferta[] = [];
      for (const href of enlaces) {
        await page.goto(href, { waitUntil: 'domcontentloaded' });
        const ld = await page.$$eval('script[type="application/ld+json"]', ss => ss.map(s => s.textContent ?? ''));
        let job: any = null;
        for (const raw of ld) {
          try {
            const o = JSON.parse(raw);
            if (o['@type'] === 'JobPosting') { job = o; break; }
          } catch { /* JSON-LD mal formado: se ignora */ }
        }
        if (!job) continue;

        const dir = job.jobLocation?.address ?? {};
        const remoto = job.jobLocationType === 'TELECOMMUTE';
        const ciudad = dir.addressLocality || dir.addressRegion || '';
        // Solo Madrid o 100 % remoto
        if (!remoto && !/madrid/i.test(`${dir.addressLocality} ${dir.addressRegion}`)) continue;

        ofertas.push({
          id: `tecnoempleo:${href.split('/').filter(Boolean).pop()}`,
          portal: 'tecnoempleo',
          url: href,
          titulo: job.title ?? '',
          empresa: job.hiringOrganization?.name ?? '',
          ubicacion: remoto ? 'Remoto (España)' : ciudad,
          descripcion: String(job.description ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
          fecha: job.datePosted,
        });
        await pausa(1500 + Math.random() * 1500); // ritmo humano, evita bloqueos
      }
      return ofertas;
    } finally {
      await ctx.close();
    }
  },
};
