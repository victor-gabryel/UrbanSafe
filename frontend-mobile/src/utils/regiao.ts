import * as Location from 'expo-location';

const cache = new Map<string, string>();

/** Nome legível (bairro, cidade) de uma coordenada. Melhor esforço: sem rede/serviço, devolve as coordenadas. */
export async function nomeDaRegiao(latitude: number, longitude: number): Promise<string> {
  const chave = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const guardado = cache.get(chave);
  if (guardado) return guardado;
  let nome = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (a) {
      const bairro = a.district ?? a.subregion ?? a.street;
      const partes = [bairro, a.city].filter(Boolean);
      if (partes.length > 0) nome = partes.join(', ');
    }
  } catch {
    /* sem geocodificação reversa disponível */
  }
  cache.set(chave, nome);
  return nome;
}

export function saudacao(agora = new Date()): string {
  const h = agora.getHours();
  if (h < 12) return 'Bom dia,';
  if (h < 18) return 'Boa tarde,';
  return 'Boa noite,';
}
