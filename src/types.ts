export interface Oferta {
  id: string;          // portal + id de la oferta
  portal: string;
  titulo: string;
  empresa: string;
  ubicacion: string;
  url: string;
  descripcion: string;
  salario?: string;
  fecha?: string;
}

export interface OfertaPuntuada extends Oferta {
  score: number;       // 0-100
  motivo: string;      // por qué encaja o no
}
