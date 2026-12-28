#!/usr/bin/env node
/**
 * Verifica arquivos JS do app antes do build.
 * - Falha se houver caracteres de substitui??o/corrup??o de acento comuns (ex.: "Refrigera??es", "vers?o", "N?o").
 * - Falha se houver problemas de encoding UTF-8 (U+FFFD).
 * - Executa `node --check` em cada JS.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = process.cwd();
const jsDirs = [
  path.join(root, 'app', 'src', 'main', 'assets', 'www', 'js'),
  path.join(root, 'js'),
].filter(p => fs.existsSync(p));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && full.endsWith('.js')) out.push(full);
  }
  return out;
}

const files = [...new Set(jsDirs.flatMap(walk))].sort();
if (files.length === 0) {
  console.error('ERRO: nenhum arquivo JS encontrado para verificar.');
  process.exit(1);
}

const badPatterns = [
  { name: 'replacement-char U+FFFD', re: /\uFFFD/g },
  { name: 'mojibake ?/?', re: /[??][\u0080-\u00BF]/g },
  { name: 'sequ?ncia de interroga??o tripla (???)', re: /\?{3,}/g },
  // Palavras cr?ticas do app que n?o podem aparecer corrompidas
  { name: 'Refrigera??es corrompido', re: /Refrigera\?\?es/g },
  { name: 'Climatiza??o corrompido', re: /Climatiza\?\?o/g },
  { name: 'localiza??o corrompido', re: /localiza\?\?o/g },
  { name: 'vers?o corrompido', re: /vers\?o/g },
  { name: 'atualiza??o corrompido', re: /atualiza\?\?o/g },
  { name: 'configura??es corrompido', re: /configura\?\?es/g },
  { name: 'N?o corrompido', re: /\bN\?o\b/g },
  { name: 'n?o corrompido', re: /\bn\?o\b/g },
  { name: 'Servi?o(s) corrompido', re: /\bServi\?o/g },
  { name: 'n?mero corrompido', re: /n\?mero/gi },
  { name: 'fun??o corrompido', re: /fun\?\?o/g },
  { name: 'r?pido corrompido', re: /r\?pido/gi },
  { name: 'in?cio corrompido', re: /in\?cio/gi },
  { name: 'or?amento corrompido', re: /or\?amento/gi },
  { name: 'observa??es corrompido', re: /observa\?\?es/gi },
  { name: 'manuten??o corrompido', re: /manuten\?\?o/gi },
  { name: 'instala??o corrompido', re: /instala\?\?o/gi },
  { name: 'endere?o corrompido', re: /endere\?o/gi },
  { name: 'usu?rio corrompido', re: /usu\?rio/gi },
  { name: 'informa??es corrompido', re: /informa\?\?es/gi },
  { name: 'obrigat?rio corrompido', re: /obrigat\?rio/gi },
  { name: 'dispon?vel corrompido', re: /dispon\?vel/gi },
  { name: 'relat?rio corrompido', re: /relat\?rio/gi },
  { name: 'hist?rico corrompido', re: /hist\?rico/gi },
  { name: 'conclu?do corrompido', re: /conclu\?do/gi },
  { name: 'descri??o corrompido', re: /descri\?\?o/gi },
  { name: 'pend?ncia corrompido', re: /pend\?ncia/gi },
];

let failed = false;

for (const file of files) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const buf = fs.readFileSync(file);

  // UTF-8 validity check by round-trip
  const text = buf.toString('utf8');
  const round = Buffer.from(text, 'utf8');
  if (!round.equals(buf)) {
    console.error(`[ERRO] ${rel}: arquivo n?o ? UTF-8 v?lido (round-trip falhou).`);
    failed = true;
  }

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of badPatterns) {
      rule.re.lastIndex = 0;
      const m = rule.re.exec(line);
      if (m) {
        console.error(`[ERRO] ${rel}:${i + 1}: poss?vel acentua??o/corrup??o (${rule.name})`);
        console.error(`  ${line.trim().slice(0, 220)}`);
        failed = true;
      }
    }
  }

  // Syntax check
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`[ERRO] ${rel}: falha no node --check`);
    if (r.stderr) console.error(r.stderr.trim());
    failed = true;
  } else {
    console.log(`[OK] ${rel}`);
  }
}

if (failed) {
  console.error('\nFalha na verifica??o de JS/acentua??o.');
  process.exit(1);
}

console.log(`\nVerifica??o OK (${files.length} arquivos JS).`);
