/**
 * Gera os ícones do app a partir de assets/icone/icone.svg.
 *
 * Uso (precisa do pacote `sharp`, que NÃO é dependência do app):
 *   npm install --no-save sharp@0.34
 *   node scripts/gerar-icones.mjs [pasta-de-saida]
 *
 * Saída padrão: assets/images/ (sobrescreve os ícones do template do Expo).
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const saida = process.argv[2] ?? join(raiz, 'assets', 'images');
// permite usar um sharp instalado fora do projeto (variável SHARP_DIR)
const require = createRequire(process.env.SHARP_DIR ? join(process.env.SHARP_DIR, 'x.js') : import.meta.url);
const sharp = require('sharp');

const base = readFileSync(join(raiz, 'assets', 'icone', 'icone.svg'), 'utf8');

/** Variações do mesmo desenho. */
const semFundo = base.replace(/<rect id="fundo"[^>]*\/>/, '');
const soFundo = base.replace(/<g transform=[\s\S]*<\/svg>/, '</svg>');
const monocromatico = semFundo
  .replace(/stroke="#0A5C4C"/g, 'stroke="#FFFFFF"') // batimento
  .replace(/fill="url\(#gradMoeda\)"/, 'fill="none"'); // moeda vira só o contorno

async function png(svg, tamanho, arquivo) {
  mkdirSync(saida, { recursive: true });
  await sharp(Buffer.from(svg), { density: 300 }).resize(tamanho, tamanho).png().toFile(join(saida, arquivo));
  console.log('gerado', arquivo, `${tamanho}x${tamanho}`);
}

await png(base, 1024, 'icon.png'); // ícone principal (iOS e Android antigo)
await png(semFundo, 512, 'android-icon-foreground.png'); // ícone adaptável: símbolo
await png(soFundo, 512, 'android-icon-background.png'); // ícone adaptável: fundo
await png(monocromatico, 512, 'android-icon-monochrome.png'); // Android 13+ temático
await png(semFundo, 512, 'splash-icon.png'); // tela de abertura (fundo verde vem do app.json)
await png(base, 48, 'favicon.png'); // versão web
