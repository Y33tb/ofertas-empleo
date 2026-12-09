import { Scraper } from './base';
import { tecnoempleo } from './tecnoempleo';
import { remoteok, remotive, arbeitnow, getonboard, weworkremotely } from './remoto';
import { himalayas, jobicy, manfred, jobfluent, adzuna, jooble, infojobs } from './mas';

export const scrapers: Scraper[] = [
  // España
  tecnoempleo, manfred, jobfluent, infojobs, adzuna, jooble,
  // Remoto
  remoteok, remotive, arbeitnow, getonboard, weworkremotely, himalayas, jobicy,
];
