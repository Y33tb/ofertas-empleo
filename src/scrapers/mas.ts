import { Browser } from 'playwright';
import { Scraper, pausa } from './base';
import { Oferta } from '../types';
import { json, limpiar } from './remoto';

// ---------- Portales públicos (sin clave) ----------

// Himalayas: empleo remoto, búsqueda filtrada a puestos abiertos a España
export const himalayas: Scraper = {
  portal: 'himalayas',
  async buscar(_b, kw) {
    const data = await json(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(kw)}&country=Spain&limit=50`);
    return (data.jobs ?? []).map((j: any) => ({
      id: `himalayas:${j.guid}`, portal: 'himalayas', titulo: j.title, empresa: j.companyName ?? '',
      ubicacion: j.locationRestrictions?.length ? `Remoto (${j.locationRestrictions.join(', ')})` : 'Remoto (mundial)',
      url: j.applicationLink || j.guid,
      descripcion: limpiar(`${(j.seniority ?? []).join(', ')} ${j.description ?? ''}`),
    }));
  },
};

// Jobicy: empleo remoto con filtro geográfico España
export const jobicy: Scraper = {
  portal: 'jobicy',
  async buscar(_b, kw) {
    const data = await json(`https://jobicy.com/api/jobs?count=50&geo=spain&tag=${encodeURIComponent(kw)}`);
    return (data.jobs ?? []).map((j: any) => ({
      id: `jobicy:${j.id}`, portal: 'jobicy', titulo: limpiar(j.jobTitle), empresa: j.companyName ?? '',
      ubicacion: `Remoto (${j.jobGeo ?? 'España'})`, url: j.url,
      descripcion: limpiar(`${j.jobLevel ?? ''} ${j.jobDescription ?? ''}`),
    }));
  },
};

// Manfred: ofertas tech en España (pocas y de calidad). Se descargan todas una vez por ejecución.
let manfredCache: Promise<Oferta[]> | null = null;
async function manfredTodas(): Promise<Oferta[]> {
  const lista: any[] = await json('https://www.getmanfred.com/api/v2/public/offers?lang=ES&onlyActive=true&currency=%E2%82%AC&limit=100');
  const out: Oferta[] = [];
  for (const o of lista) {
    let d: any = o;
    try { d = await json(`https://www.getmanfred.com/api/v2/public/offers/${o.id}?lang=ES`); } catch { /* se usa el resumen */ }
    const texto = [d.introduction, d.responsibilities, d.whatWillYouDo, d.whatTheyAskFor, d.howWillYouDoIt,
      JSON.stringify(d.techs ?? ''), JSON.stringify(d.languages ?? '')].filter(Boolean).join(' ');
    out.push({
      id: `manfred:${o.id}`, portal: 'manfred', titulo: o.position, empresa: o.company?.name ?? '',
      ubicacion: `${(o.locations ?? []).join(', ')}${o.remotePercentage ? ` · ${o.remotePercentage}% remoto` : ''}`,
      url: `https://www.getmanfred.com/ofertas-empleo/${o.id}/${o.slug}`,
      descripcion: limpiar(texto),
      salario: o.salaryFrom ? `${o.salaryFrom}-${o.salaryTo} ${o.currency ?? '€'}` : undefined,
    });
    await pausa(300);
  }
  return out;
}
export const manfred: Scraper = {
  portal: 'manfred',
  async buscar() {
    manfredCache ??= manfredTodas();
    const todas = await manfredCache;
    // Solo Madrid o con teletrabajo
    return todas.filter(o => /madrid|remoto/i.test(o.ubicacion));
  },
};

// JobFluent: startups en España (Madrid y remoto). HTML, con navegador.
export const jobfluent: Scraper = {
  portal: 'jobfluent',
  async buscar(browser: Browser, kw) {
    const ctx = await browser.newContext({ locale: 'es-ES' });
    const page = await ctx.newPage();
    try {
      const enlaces = new Set<string>();
      for (const zona of ['empleos-madrid', 'empleos-remoto']) {
        await page.goto(`https://www.jobfluent.com/es/${zona}?q=${encodeURIComponent(kw)}`, { waitUntil: 'domcontentloaded' });
        for (const h of await page.$$eval('a[href*="/es/empleos/"]', as => as.map(a => (a as HTMLAnchorElement).href.split('?')[0])))
          enlaces.add(h);
      }
      const ofertas: Oferta[] = [];
      for (const href of [...enlaces].slice(0, 15)) {
        await page.goto(href, { waitUntil: 'domcontentloaded' });
        const h1 = ((await page.textContent('h1')) ?? '').trim();   // "<puesto> en <ciudad>"
        const m = h1.match(/^(.*)\s+en\s+(.+)$/);
        const meta = (await page.getAttribute('meta[name=description]', 'content').catch(() => '')) ?? '';
        const empresa = meta.split(' está buscando')[0].trim();      // "<empresa> está buscando un Empleo ..."
        const desc = await page.$eval('[class*=description]', e => (e as HTMLElement).innerText).catch(() => '');
        ofertas.push({
          id: `jobfluent:${href.split('/').pop()}`, portal: 'jobfluent', url: href,
          titulo: m ? m[1] : h1, empresa, ubicacion: m ? m[2] : '',
          descripcion: limpiar(desc),
        });
        await pausa(1000 + Math.random() * 1000);
      }
      return ofertas;
    } finally {
      await ctx.close();
    }
  },
};

// ---------- Portales con clave gratuita (se activan al añadir el secreto en GitHub) ----------

// Adzuna (agregador grande en España): secretos ADZUNA_APP_ID y ADZUNA_APP_KEY
export const adzuna: Scraper = {
  portal: 'adzuna',
  async buscar(_b, kw) {
    const id = process.env.ADZUNA_APP_ID, key = process.env.ADZUNA_APP_KEY;
    if (!id || !key) return [];
    const out: Oferta[] = [];
    for (const where of ['Madrid', 'teletrabajo']) {
      const q = where === 'Madrid' ? `&where=Madrid` : `&what_or=remoto%20teletrabajo`;
      const data = await json(`https://api.adzuna.com/v1/api/jobs/es/search/1?app_id=${id}&app_key=${key}&results_per_page=50&what=${encodeURIComponent(kw)}${q}&max_days_old=7`);
      for (const j of data.results ?? []) out.push({
        id: `adzuna:${j.id}`, portal: 'adzuna', titulo: limpiar(j.title), empresa: j.company?.display_name ?? '',
        ubicacion: j.location?.display_name ?? '', url: j.redirect_url, descripcion: limpiar(j.description),
      });
    }
    return out;
  },
};

// Jooble (agrega InfoJobs, Indeed y muchos más): secreto JOOBLE_KEY
export const jooble: Scraper = {
  portal: 'jooble',
  async buscar(_b, kw) {
    const key = process.env.JOOBLE_KEY;
    if (!key) return [];
    const out: Oferta[] = [];
    for (const location of ['Madrid', 'Remoto']) {
      const data = await json(`https://es.jooble.org/api/${key}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords: kw, location }),
      });
      for (const j of data.jobs ?? []) out.push({
        id: `jooble:${j.id}`, portal: 'jooble', titulo: limpiar(j.title), empresa: j.company ?? '',
        ubicacion: j.location ?? location, url: j.link, descripcion: limpiar(j.snippet),
      });
    }
    return out;
  },
};

// InfoJobs (API oficial): secretos INFOJOBS_CLIENT_ID e INFOJOBS_CLIENT_SECRET
export const infojobs: Scraper = {
  portal: 'infojobs',
  async buscar(_b, kw) {
    const id = process.env.INFOJOBS_CLIENT_ID, secret = process.env.INFOJOBS_CLIENT_SECRET;
    if (!id || !secret) return [];
    const auth = 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64');
    const out: Oferta[] = [];
    for (const filtro of ['province=madrid', 'teleworking=solo-teletrabajo']) {
      const data = await json(`https://api.infojobs.net/api/9/offer?q=${encodeURIComponent(kw)}&${filtro}&maxResults=50&sinceDate=_7_DAYS`, { headers: { Authorization: auth } });
      for (const o of data.offers ?? []) out.push({
        id: `infojobs:${o.id}`, portal: 'infojobs', titulo: o.title, empresa: o.author?.name ?? '',
        ubicacion: `${o.city ?? o.province?.value ?? ''}${o.teleworking?.value ? ` · ${o.teleworking.value}` : ''}`,
        url: o.link, descripcion: limpiar(`Experiencia mínima: ${o.experienceMin?.value ?? 'sin dato'}. ${o.requirementMin ?? ''}`),
        salario: o.salaryDescription,
      });
    }
    return out;
  },
};
