import { config } from './config';
import { Oferta, OfertaPuntuada } from './types';

const PESOS: [string, number][] = [
  ['data engineer', 30], ['ingeniero de datos', 30], ['ingeniera de datos', 30],
  ['etl', 15], ['sql', 15], ['python', 15], ['typescript', 10],
  ['playwright', 20], ['automatizacion', 20], ['automation', 20], ['rpa', 15],
  ['scraping', 15], ['airflow', 10], ['dbt', 10], ['olap', 10], ['epm', 10],
  ['llm', 10], ['seguros', 10], ['insurance', 10],
];

// Señales de que piden más experiencia de la que tienes
const PENALIZA: [RegExp, number][] = [
  [/\b(senior|lead|principal)\b/, 30],
  [/\b([4-9]|1\d)\+?\s*(anos|years)\b/, 30],
];

const norm = (s: string) =>
  (s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function puntuar(oferta: Oferta): OfertaPuntuada | null {
  const empresa = norm(oferta.empresa);
  if (config.excludeCompanies.some(e => empresa.includes(norm(e)))) return null;

  const titulo = norm(oferta.titulo);
  const texto = `${titulo} ${norm(oferta.descripcion)}`;
  const encontradas: string[] = [];
  let score = 0;

  for (const [kw, peso] of PESOS) {
    if (new RegExp(`\\b${kw}\\b`).test(texto)) {
      encontradas.push(kw);
      score += titulo.includes(kw) ? peso * 2 : peso;
    }
  }
  // Primero se limita a 100 y luego se penaliza, para que la penalización cuente siempre
  score = Math.min(100, score);
  const avisos = PENALIZA.filter(([re]) => re.test(texto));
  for (const [, resta] of avisos) score -= resta;
  score = Math.max(0, score);

  const motivo = `Coincide: ${encontradas.join(', ') || 'nada'}` +
    (avisos.length ? ' · Ojo: pide perfil senior o más años' : '');
  return { ...oferta, score, motivo };
}
