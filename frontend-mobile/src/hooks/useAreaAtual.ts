import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import { REGIAO_PADRAO } from '../config/api';
import type { Bbox } from '../services/types';

export interface AreaAtual {
  latitude: number;
  longitude: number;
  /** true quando a posição veio do GPS; false quando é a região padrão (Recife). */
  doGps: boolean;
}

/** Caixa (bbox) de `grau` graus de lado em volta do ponto. O backend aceita até 5°. */
export function bboxAoRedor(latitude: number, longitude: number, grau = 0.2): Bbox {
  return {
    minLon: longitude - grau / 2,
    minLat: latitude - grau / 2,
    maxLon: longitude + grau / 2,
    maxLat: latitude + grau / 2,
  };
}

/**
 * Posição usada pelas telas de consulta (painel, lista, mapa de calor). Usa o GPS só se a permissão JÁ foi
 * concedida (não abre pedido de permissão sozinho); caso contrário cai na região padrão. `pedirLocalizacao`
 * abre o pedido quando o usuário toca no botão de localização.
 */
export function useAreaAtual() {
  const [area, setArea] = useState<AreaAtual>({
    latitude: REGIAO_PADRAO.latitude,
    longitude: REGIAO_PADRAO.longitude,
    doGps: false,
  });
  const [pronta, setPronta] = useState(false);

  const ler = useCallback(async (pedir: boolean): Promise<boolean> => {
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted && pedir) perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return false;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setArea({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, doGps: true });
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    ler(false).finally(() => setPronta(true));
  }, [ler]);

  return { area, pronta, pedirLocalizacao: () => ler(true) };
}
