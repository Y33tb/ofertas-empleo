import { config } from './config';
import { Oferta, OfertaPuntuada } from './types';

const PESOS: [string, number][] = [
  ['data engineer', 30], ['ingeniero de datos', 30], ['ingeniera de datos', 30],
  ['ai engineer', 30], ['ingeniero de ia', 30], ['ingeniera de ia', 30], ['ingeniero ia', 30],
  ['machine learning', 15], ['ml engineer', 25],
  ['etl', 15], ['sql', 15], ['python', 15], ['typescript', 10],
  ['playwright', 20], ['automatizacion', 20], ['automation', 20], ['rpa', 15],
  ['scraping', 15], ['airflow', 10], ['dbt', 10], ['olap', 10], ['epm', 10],
  ['llm', 10], ['seguros', 10], ['insurance', 10],
];

// Señales de que piden más experiencia de la que tienes (llevas ~1,5 años)
const PENALIZA: [RegExp, number][] = [
  [/\b(senior|sr\.?|lead|principal|staff|arquitecto|architect)\b/, 30],
  [/\b([3-9]|1\d)\s*(\+|o mas)?\s*(anos|years)\b/, 35],
];

// Herramientas que las ofertas exigen y que no están en tu CV: restan 10 cada una (máx. 40)
const NO_TENGO = [
  'palantir', 'foundry', 'datastage', 'powercenter', 'informatica', 'snowflake', 'databricks',
  'pyspark', 'spark', 'java', 'selenium', 'cypress', 'scala', 'kafka', 'hadoop', 'sap',
  'golang', 'kubernetes', 'terraform', 'aws', 'gcp', 'bigquery', 'redshift', 'c#', '\\.net',
];

// Lo que más buscas: puesto junior de datos o IA en el título (+40)
const TITULO_JUNIOR = /\b(junior|jr\.?|trainee|entry[ -]level|graduate)\b/;
const TITULO_DATOS_IA = /\b(data|datos|ai|ia|ml|machine learning|llm|analytics|etl)\b/;

// Señales de que es un puesto a tu alcance
const BONUS: [RegExp, number][] = [
  [/\b(junior|jr\.?|trainee|becari[oa]|practicas|recien titulad[oa]|sin experiencia)\b/, 20],
  [/\b(1|2|1-2|1 a 2|1 o 2)\s*(anos|years?)\b/, 15],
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
  // Primero se limita a 100 y luego se ajusta, para que penalizaciones y bonus cuenten siempre
  score = Math.min(100, score);
  const avisos = PENALIZA.filter(([re]) => re.test(texto));
  for (const [, resta] of avisos) score -= resta;
  const faltan = NO_TENGO.filter(t => new RegExp(`(^|[^a-z0-9])${t}([^a-z0-9]|$)`).test(texto));
  score -= Math.min(40, faltan.length * 10);
  const bonus = BONUS.filter(([re]) => re.test(texto));
  for (const [, suma] of bonus) score += suma;
  const juniorDatosIA = TITULO_JUNIOR.test(titulo) && TITULO_DATOS_IA.test(titulo);
  if (juniorDatosIA) score += 40;
  // Solo los puestos junior de datos/IA pueden llegar a 100: así siempre salen primero
  score = Math.max(0, Math.min(juniorDatosIA ? 100 : 90, score));

  const motivo = `Coincide: ${encontradas.join(', ') || 'nada'}` +
    (avisos.length ? ' · Ojo: pide perfil senior o 3+ años' : '') +
    (faltan.length ? ` · No tienes: ${faltan.map(f => f.replace(/\\/g, '')).join(', ')}` : '') +
    (juniorDatosIA ? ' · ★ Junior de datos/IA' : bonus.length ? ' · Junior / poca experiencia' : '');
  return { ...oferta, score, motivo };
}
