import { Scraper } from './base';
import { tecnoempleo } from './tecnoempleo';
import { remoteok, remotive, arbeitnow, weworkremotely } from './remoto';
import { himalayas, jobicy, manfred, jobfluent, adzuna, jooble, infojobs } from './mas';

export const scrapers: Scraper[] = [
  // España
  tecnoempleo, manfred, jobfluent, infojobs, adzuna, jooble,
  // Remoto
  // Get on Board bloquea las peticiones desde GitHub (403), por eso no está
  remoteok, remotive, arbeitnow, weworkremotely, himalayas, jobicy,
];
