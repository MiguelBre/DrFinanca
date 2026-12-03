import { File } from 'expo-file-system';

import { decodificar } from './decodificar';

/** Lê um arquivo local (escolhido pelo DocumentPicker) como texto. */
export async function lerArquivo(uri: string): Promise<string> {
  const buffer = await new File(uri).arrayBuffer();
  return decodificar(new Uint8Array(buffer));
}
