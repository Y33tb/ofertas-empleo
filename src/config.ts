// Empresas que no quieres ver: se leen de la variable EXCLUIR_EMPRESAS
// (Settings → Secrets and variables → Actions → Variables), separadas por comas.
const excluir = (process.env.EXCLUIR_EMPRESAS ?? '')
  .split(',').map(s => s.trim()).filter(Boolean);

export const config = {
  keywords: [
    'data engineer', 'ingeniero de datos', 'ETL', 'SQL',
    'automatización', 'RPA', 'Playwright', 'Python', 'TypeScript',
  ],
  excludeCompanies: excluir,
  locations: ['Madrid', 'Remoto', 'Remote'],
  minScore: 40,        // nota mínima para entrar en el resumen
  maxPerDay: 15,       // ofertas como máximo en el resumen diario
};
