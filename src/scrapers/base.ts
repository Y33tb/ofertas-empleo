import { Browser, Page } from 'playwright';
import { Oferta } from '../types';

export interface Scraper {
  portal: string;
  buscar(browser: Browser, keyword: string): Promise<Oferta[]>;
}

export async function textoSeguro(page: Page, selector: string): Promise<string> {
  const el = await page.$(selector);
  return el ? (await el.innerText()).trim() : '';
}

export const pausa = (ms: number) => new Promise(r => setTimeout(r, ms));
