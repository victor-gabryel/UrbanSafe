import type { Region } from 'react-native-maps';

import type { Bbox } from '../services/types';

/** O backend aceita até 5° de lado; ficamos um pouco abaixo. */
export const MAX_LADO_BBOX = 4.5;

export function bboxDe(r: Region): Bbox {
  return {
    minLon: r.longitude - r.longitudeDelta / 2,
    minLat: r.latitude - r.latitudeDelta / 2,
    maxLon: r.longitude + r.longitudeDelta / 2,
    maxLat: r.latitude + r.latitudeDelta / 2,
  };
}

/** Escala do mapa de calor: amarelo -> laranja -> vermelho. */
export function corCalor(i: number): string {
  const g = Math.round(210 - 170 * i);
  return `rgb(230, ${g}, 40)`;
}

export const PERIODOS: { label: string; dias: number | null }[] = [
  { label: 'Todo o período', dias: null },
  { label: '7 dias', dias: 7 },
  { label: '30 dias', dias: 30 },
  { label: '90 dias', dias: 90 },
];
