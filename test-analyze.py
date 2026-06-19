#!/usr/bin/env python3
"""
LOKALER TEST für die Gesichtsdiagnose-Analyse

Aufruf im Terminal:
  ANTHROPIC_API_KEY=sk-ant-... python3 test-analyze.py foto1.jpg
  ANTHROPIC_API_KEY=sk-ant-... python3 test-analyze.py foto1.jpg foto2.jpg foto3.jpg foto4.jpg
"""

import sys, os, json, base64, urllib.request, urllib.error, re, ssl
ssl._create_default_https_context = ssl._create_unverified_context

# ─── API-Key ───────────────────────────────────────────────
API_KEY = os.environ.get('ANTHROPIC_API_KEY', '')

# ─── System-Prompt aus analyze.js lesen ────────────────────
script_dir = os.path.dirname(os.path.abspath(__file__))
analyze_js = open(os.path.join(script_dir, 'netlify/functions/analyze.js'), encoding='utf-8').read()
match = re.search(r'const SYSTEM_PROMPT = `([\s\S]*?)`;', analyze_js)
if not match:
    print('❌ SYSTEM_PROMPT nicht gefunden in analyze.js')
    sys.exit(1)
SYSTEM_PROMPT = match.group(1)

# ─── Argumente prüfen ──────────────────────────────────────
foto_pfade = sys.argv[1:]
labels = ['vorne ernst', 'vorne lachend', 'linkes Profil', 'rechtes Profil']

if not foto_pfade:
    print('\n❌ Kein Foto angegeben.\n')
    print('Aufruf:')
    print('  ANTHROPIC_API_KEY=sk-ant-... python3 test-analyze.py meinFoto.jpg\n')
    print('Mit 4 Fotos:')
    print('  ANTHROPIC_API_KEY=sk-ant-... python3 test-analyze.py foto1.jpg foto2.jpg foto3.jpg foto4.jpg\n')
    sys.exit(1)

if not API_KEY or 'HIER' in API_KEY:
    print('\n❌ Kein API-Key gefunden.\n')
    print('Aufruf:')
    print('  ANTHROPIC_API_KEY=sk-ant-... python3 test-analyze.py meinFoto.jpg\n')
    sys.exit(1)

print(f'\n📸 {len(foto_pfade)} Foto(s) werden analysiert...')

# ─── Fotos einlesen ────────────────────────────────────────
image_content = []
for i, pfad in enumerate(foto_pfade):
    if not os.path.exists(pfad):
        print(f'\n❌ Datei nicht gefunden: {pfad}')
        sys.exit(1)
    with open(pfad, 'rb') as f:
        data = f.read()
    b64 = base64.b64encode(data).decode('utf-8')
    ext = os.path.splitext(pfad)[1].lower()
    media_type = 'image/png' if ext == '.png' else 'image/webp' if ext == '.webp' else 'image/jpeg'
    label = labels[i] if i < len(labels) else f'Foto {i+1}'
    print(f'  ✓ {label}: {os.path.basename(pfad)} ({len(data)//1024} KB)')
    image_content.append({'type': 'image', 'source': {'type': 'base64', 'media_type': media_type, 'data': b64}})
    image_content.append({'type': 'text', 'text': f'Foto {i+1}: {label}'})

image_content.append({'type': 'text', 'text': 'Bitte analysiere diese Gesichtsfotos und bestimme meinen TCM-Konstitutionstyp nach der Merkmals-Matrix.'})

# ─── API-Anfrage ───────────────────────────────────────────
request_data = json.dumps({
    'model': 'claude-sonnet-4-6',
    'max_tokens': 5000,
    'system': SYSTEM_PROMPT,
    'messages': [{'role': 'user', 'content': image_content}]
}).encode('utf-8')

print('\n⏳ Analyse läuft (10-20 Sekunden)...\n')

req = urllib.request.Request(
    'https://api.anthropic.com/v1/messages',
    data=request_data,
    headers={
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01'
    }
)

try:
    with urllib.request.urlopen(req, timeout=120) as response:
        response_data = json.loads(response.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    error_body = e.read().decode('utf-8')
    print(f'❌ API-Fehler {e.code}: {error_body}')
    sys.exit(1)

# ─── Ergebnis ausgeben ─────────────────────────────────────
text = response_data['content'][0]['text']
json_match = re.search(r'\{[\s\S]*\}', text)
if not json_match:
    print('❌ Kein JSON in der Antwort:')
    print(text)
    sys.exit(1)

result = json.loads(json_match.group(0))
scores = result['scores']

print('═══════════════════════════════════════')
print('  ANALYSE-ERGEBNIS')
print('═══════════════════════════════════════\n')

print('📊 SCORES:')
emojis = {'holz': '🌿', 'feuer': '🔥', 'erde': '🌍', 'metall': '⚪', 'wasser': '💧'}
for el, score in sorted(scores.items(), key=lambda x: -x[1]):
    bar = '█' * (score // 5) + '░' * (20 - score // 5)
    print(f"  {emojis.get(el,'  ')} {el.ljust(8)} {bar} {score}")

print(f"\n🏆 PRIMÄRTYP:   {result['primaer'].upper()}")
print(f"🥈 SEKUNDÄRTYP: {result['sekundaer'].upper()}")

print(f"\n👁️  MERKMALE (sichtbar im Gesicht):")
print(f"   {result.get('merkmale','')}")

print(f"\n✨ BESCHREIBUNG (Kurzversion — kostenlos):")
print(f"   {result.get('beschreibung','')}")

print(f"\n{'═'*55}")
print(f"  DETAILVERSION (bezahlt)")
print(f"{'═'*55}")

print(f"\n🌟 PERSÖNLICHKEIT:")
print(f"   {result.get('persoenlichkeit','')}")

print(f"\n🌸 WECHSELJAHRE:")
print(f"   {result.get('wechseljahre','')}")

print(f"\n🥗 ERNÄHRUNG:")
print(f"   {result.get('ernaehrung','')}")

print(f"\n💊 SUPPLEMENTS:")
print(f"   {result.get('supplements','')}")

print(f"\n💛 EMOTIONEN:")
print(f"   {result.get('emotionen','')}")

print('\n═══════════════════════════════════════')
print('\n[RAW JSON:]')
print(json.dumps(result, ensure_ascii=False, indent=2))
