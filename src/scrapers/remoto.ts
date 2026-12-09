import { Scraper } from './base';
import { Oferta } from '../types';

// Algunas APIs (p. ej. RemoteOK) devuelven UTF-8 mal decodificado ("Weâve")
const arreglarCodificacion = (s: string) =>
  /[ÃÂâ][\u0080-\u00bf]/.test(s) ? Buffer.from(s, 'latin1').toString('utf8') : s;

export const limpiar = (html = '') =>
  arreglarCodificacion(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

export function aptoEspana(o: Oferta): boolean {
  const t = `${o.ubicacion} ${o.descripcion}`.toLowerCase();
  const soloFuera = /(us only|usa only|us-based|must reside in the (us|united states)|canada only|latam only)/;
  if (soloFuera.test(t)) return false;
  // Ofertas solo para Latinoamérica (por título o ubicación), salvo que también admitan Europa/España
  const cab = `${o.titulo} ${o.ubicacion}`.toLowerCase();
  const latam = /\b(latam|latinoam[eé]rica|latin america|south america)\b/.test(cab);
  const europa = /(europe|europa|spain|espa[ñn]a|emea|worldwide|anywhere)/.test(cab);
  return !(latam && !europa);
}

// Petición JSON con reintentos (429/403/5xx suelen ser límites temporales)
export async function json(url: string, init: RequestInit = {}, intentos = 3): Promise<any> {
  let ultimo = '';
  for (let i = 0; i < intentos; i++) {
    const r = await fetch(url, { ...init, headers: { 'User-Agent': 'job-agent (uso personal)', Accept: 'application/json', ...(init.headers ?? {}) } });
    if (r.ok) return r.json();
    ultimo = `${url.split('?')[0]} -> ${r.status}`;
    if (![403, 429, 500, 502, 503, 504].includes(r.status)) break;
    await new Promise(res => setTimeout(res, 5000 * (i + 1)));
  }
  throw new Error(ultimo);
}

// Arbeitnow devuelve siempre el mismo listado: se descarga una sola vez por ejecución
let arbeitnowCache: Promise<any> | null = null;

export const remoteok: Scraper = {
  portal: 'remoteok',
  async buscar(_b, kw) {
    const data: any[] = await json(`https://remoteok.com/api?tag=${encodeURIComponent(kw)}`);
    return data.filter(j => j.id).map(j => ({
      id: `remoteok:${j.id}`, portal: 'remoteok',
      titulo: arreglarCodificacion(j.position ?? ''), empresa: arreglarCodificacion(j.company ?? ''),
      ubicacion: j.location || 'Remote', url: j.url, descripcion: limpiar(j.description),
    }));
  },
};

export const remotive: Scraper = {
  portal: 'remotive',
  async buscar(_b, kw) {
    const data = await json(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(kw)}`);
    return data.jobs.map((j: any) => ({
      id: `remotive:${j.id}`, portal: 'remotive', titulo: j.title, empresa: j.company_name,
      ubicacion: j.candidate_required_location, url: j.url, descripcion: limpiar(j.description),
      salario: j.salary,
    }));
  },
};

export const arbeitnow: Scraper = {
  portal: 'arbeitnow',
  async buscar(_b, kw) {
    arbeitnowCache ??= json('https://www.arbeitnow.com/api/job-board-api');
    const data = await arbeitnowCache;
    const k = kw.toLowerCase();
    return data.data
      .filter((j: any) => j.remote && `${j.title} ${j.description}`.toLowerCase().includes(k))
      .map((j: any) => ({
        id: `arbeitnow:${j.slug}`, portal: 'arbeitnow', titulo: j.title, empresa: j.company_name,
        ubicacion: j.location, url: j.url, descripcion: limpiar(j.description),
      }));
  },
};

export const getonboard: Scraper = {
  portal: 'getonboard',
  async buscar(_b, kw) {
    const data = await json(`https://www.getonbrd.com/api/v0/search/jobs?query=${encodeURIComponent(kw)}&per_page=50&expand=${encodeURIComponent('["company"]')}`);
    return data.data
      // 'remote_local' = remoto solo dentro de un país latinoamericano; nos quedamos con 'fully_remote'
      .filter((j: any) => j.attributes.remote && j.attributes.remote_modality === 'fully_remote')
      .map((j: any) => ({
        id: `getonboard:${j.id}`, portal: 'getonboard', titulo: j.attributes.title,
        empresa: j.attributes.company?.data?.attributes?.name ?? '',
        ubicacion: 'Remote', url: j.links?.public_url ?? '',
        descripcion: limpiar(`${j.attributes.description} ${j.attributes.functions}`),
      }));
  },
};

export const weworkremotely: Scraper = {
  portal: 'weworkremotely',
  async buscar(_b, kw) {
    const feeds = ['remote-programming-jobs', 'remote-back-end-programming-jobs', 'remote-devops-sysadmin-jobs'];
    const k = kw.toLowerCase();
    const out: Oferta[] = [];
    for (const f of feeds) {
      const xml = await (await fetch(`https://weworkremotely.com/categories/${f}.rss`)).text();
      for (const item of xml.split('<item>').slice(1)) {
        const tag = (n: string) =>
          item.match(new RegExp(`<${n}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${n}>`))?.[1] ?? '';
        const [empresa, ...resto] = tag('title').split(': ');
        const desc = limpiar(tag('description'));
        if (!`${tag('title')} ${desc}`.toLowerCase().includes(k)) continue;
        out.push({
          id: `wwr:${tag('guid') || tag('link')}`, portal: 'weworkremotely',
          titulo: resto.join(': '), empresa, ubicacion: tag('region') || 'Remote',
          url: tag('link'), descripcion: desc,
        });
      }
    }
    return out;
  },
};
