import { Scraper } from './base';
import { tecnoempleo } from './tecnoempleo';
import { remoteok, remotive, arbeitnow, getonboard, weworkremotely } from './remoto';

export const scrapers: Scraper[] = [
  tecnoempleo, remoteok, remotive, arbeitnow, getonboard, weworkremotely,
];
