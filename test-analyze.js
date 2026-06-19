/**
 * LOKALER TEST für die Gesichtsdiagnose-Analyse
 *
 * Aufruf im Terminal:
 *   ANTHROPIC_API_KEY=sk-ant-... node test-analyze.js foto1.jpg foto2.jpg foto3.jpg foto4.jpg
 *
 * Oder API-Key direkt hier eintragen (nur zum Testen, danach löschen!):
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// ─────────────────────────────────────────────────────────────
// API-KEY: Entweder als Umgebungsvariable oder hier eintragen
// ─────────────────────────────────────────────────────────────
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || 'HIER_DEINEN_KEY_EINTRAGEN';

// ─────────────────────────────────────────────────────────────
// System-Prompt (identisch mit analyze.js)
// ─────────────────────────────────────────────────────────────
const { execSync } = require('child_process');
const analyzeJs = fs.readFileSync(path.join(__dirname, 'netlify/functions/analyze.js'), 'utf8');
const promptMatch = analyzeJs.match(/const SYSTEM_PROMPT = `([\s\S]*?)`;/);
if (!promptMatch) { console.error('SYSTEM_PROMPT nicht gefunden in analyze.js'); process.exit(1); }
const SYSTEM_PROMPT = promptMatch[1];

// ─────────────────────────────────────────────────────────────
// Fotos einlesen
// ─────────────────────────────────────────────────────────────
const fotoPfade = process.argv.slice(2);
const labels = ['vorne ernst', 'vorne lachend', 'linkes Profil', 'rechtes Profil'];

if (fotoPfade.length === 0) {
  console.log('\n❌ Keine Fotos angegeben.\n');
  console.log('Aufruf:');
  console.log('  ANTHROPIC_API_KEY=sk-ant-... node test-analyze.js foto1.jpg foto2.jpg foto3.jpg foto4.jpg\n');
  console.log('Tipp: 1 Foto reicht auch zum ersten Test:');
  console.log('  ANTHROPIC_API_KEY=sk-ant-... node test-analyze.js meinFoto.jpg\n');
  process.exit(1);
}

if (!ANTHROPIC_API_KEY || ANTHROPIC_API_KEY === 'HIER_DEINEN_KEY_EINTRAGEN') {
  console.log('\n❌ Kein API-Key gefunden.\n');
  console.log('Aufruf:');
  console.log('  ANTHROPIC_API_KEY=sk-ant-... node test-analyze.js deinFoto.jpg\n');
  process.exit(1);
}

console.log(`\n📸 ${fotoPfade.length} Foto(s) werden analysiert...`);

const imageContent = fotoPfade.map((fotoPfad, i) => {
  if (!fs.existsSync(fotoPfad)) {
    console.error(`\n❌ Datei nicht gefunden: ${fotoPfad}`);
    process.exit(1);
  }
  const data = fs.readFileSync(fotoPfad);
  const base64 = data.toString('base64');
  const ext = path.extname(fotoPfad).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const label = labels[i] || `Foto ${i + 1}`;
  console.log(`  ✓ ${label}: ${fotoPfad} (${Math.round(data.length / 1024)} KB)`);
  return [
    { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
    { type: 'text', text: `Foto ${i + 1}: ${label}` }
  ];
}).flat();

imageContent.push({
  type: 'text',
  text: 'Bitte analysiere diese Gesichtsfotos und bestimme meinen TCM-Konstitutionstyp nach der Merkmals-Matrix.'
});

const requestBody = JSON.stringify({
  model: 'claude-sonnet-4-6',
  max_tokens: 1024,
  system: SYSTEM_PROMPT,
  messages: [{ role: 'user', content: imageContent }]
});

console.log('\n⏳ Analyse läuft (5-15 Sekunden)...\n');

const options = {
  hostname: 'api.anthropic.com',
  path: '/v1/messages',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': ANTHROPIC_API_KEY,
    'anthropic-version': '2023-06-01',
    'Content-Length': Buffer.byteLength(requestBody)
  }
};

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const response = JSON.parse(data);

      if (response.error) {
        console.error('❌ API-Fehler:', response.error.message);
        return;
      }

      const text = response.content[0].text;
      const jsonMatch = text.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        console.error('❌ Kein JSON in der Antwort:\n', text);
        return;
      }

      const result = JSON.parse(jsonMatch[0]);

      // ─── Ausgabe ──────────────────────────────────────────
      console.log('═══════════════════════════════════════');
      console.log('  ANALYSE-ERGEBNIS');
      console.log('═══════════════════════════════════════\n');

      console.log('📊 SCORES:');
      const scores = result.scores;
      const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
      const emojis = { holz: '🌿', feuer: '🔥', erde: '🌍', metall: '⚪', wasser: '💧' };
      sorted.forEach(([el, score]) => {
        const bar = '█'.repeat(Math.round(score / 5)) + '░'.repeat(20 - Math.round(score / 5));
        console.log(`  ${emojis[el]} ${el.padEnd(8)} ${bar} ${score}`);
      });

      console.log(`\n🏆 PRIMÄRTYP:  ${result.primaer.toUpperCase()}`);
      console.log(`🥈 SEKUNDÄRTYP: ${result.sekundaer.toUpperCase()}`);
      console.log(`\n👁️  MERKMALE:\n   ${result.merkmale}`);
      console.log(`\n✨ BESCHREIBUNG:\n   ${result.beschreibung}`);
      console.log('\n═══════════════════════════════════════');

      // Rohes JSON auch ausgeben für Debugging
      console.log('\n[RAW JSON für Debugging:]');
      console.log(JSON.stringify(result, null, 2));

    } catch (e) {
      console.error('❌ Parsing-Fehler:', e.message);
      console.log('Rohantwort:', data);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ Verbindungsfehler:', e.message);
});

req.write(requestBody);
req.end();
