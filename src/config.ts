// Empresas que no quieres ver: se leen de la variable EXCLUIR_EMPRESAS
// (Settings → Secrets and variables → Actions → Secrets), separadas por comas.
const excluir = (process.env.EXCLUIR_EMPRESAS ?? '')
  .split(',').map(s => s.trim()).filter(Boolean);

export const config = {
  // Prioridad: puestos junior de datos e IA
  keywords: [
    'junior data engineer', 'data engineer junior', 'ingeniero de datos junior',
    'junior ai engineer', 'ai engineer junior', 'ingeniero ia junior', 'junior machine learning',
    'data engineer', 'ingeniero de datos', 'ai engineer', 'ETL', 'SQL',
    'automatización', 'RPA', 'Playwright', 'Python',
  ],
  excludeCompanies: excluir,
  locations: ['Madrid', 'Remoto', 'Remote'],
  minScore: 25,        // nota mínima para entrar en el resumen
  maxPerDay: 40,       // ofertas como máximo en el resumen diario
};
