/**
 * Decodifica bytes como UTF-8; se o arquivo não for UTF-8 válido, cai para
 * Latin-1 / Windows-1252 (formato comum em extratos de bancos brasileiros).
 */
export function decodificar(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  let invalido = false;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b < 0x80) {
      out += String.fromCharCode(b);
      i++;
    } else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length && (bytes[i + 1] & 0xc0) === 0x80) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
      i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length && (bytes[i + 1] & 0xc0) === 0x80 && (bytes[i + 2] & 0xc0) === 0x80) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f));
      i += 3;
    } else if (b >= 0xf0 && b < 0xf5 && i + 3 < bytes.length && (bytes[i + 1] & 0xc0) === 0x80) {
      const cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      out += String.fromCodePoint(cp);
      i += 4;
    } else {
      invalido = true;
      break;
    }
  }
  if (!invalido) return out.replace(/^﻿/, '');
  let latin = '';
  for (let k = 0; k < bytes.length; k++) latin += String.fromCharCode(bytes[k]);
  return latin;
}
