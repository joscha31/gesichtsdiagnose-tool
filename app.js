// v20260619-3
const WEBINAR_LINKS = {
  holz:   'https://DEIN-LINK-HOLZ-WEBINAR',
  feuer:  'https://DEIN-LINK-FEUER-WEBINAR',
  erde:   'https://DEIN-LINK-ERDE-WEBINAR',
  metall: 'https://DEIN-LINK-METALL-WEBINAR',
  wasser: 'https://DEIN-LINK-WASSER-WEBINAR'
};
const WEBINAR_PREIS = '29';

const ELEMENT_DATA = {
  holz:   { name:'Holz 🌿',   organ:'Leber · Gallenblase', color:'#7a9e7e', char:'Ehrgeizig · Aktiv · Temperamentvoll',    wechseljahre:'Als Holz-Frau neigst du in den Wechseljahren zu Hitzewallungen, Reizbarkeit und Schlafstörungen — deine Leber-Energie stockt. Du brauchst Bewegung, Loslassen und gezielte Nährung deiner Leber-Qi.', webinar:'Deine Leber-Energie in den Wechseljahren', cta:'Entdecke warum du so brennst — und was dich sanft wieder ins Gleichgewicht bringt.' },
  feuer:  { name:'Feuer 🔥',  organ:'Herz · Dünndarm',    color:'#c47878', char:'Emotional · Lebendig · Verbindend',       wechseljahre:'Als Feuer-Frau erlebst du Herzrasen, Schlaflosigkeit und emotionale Höhen und Tiefen. Dein Herz-Yin braucht Ruhe, Rhythmus und gezielte Nährung.', webinar:'Dein Herz in der zweiten Lebenshälfte', cta:'Lerne wie Feuer-Frauen in den Wechseljahren ihre Stärke zurückgewinnen — ohne sich zu verbiegen.' },
  erde:   { name:'Erde 🌍',   organ:'Magen · Milz',       color:'#c4966c', char:'Fürsorglich · Nährend · Stabil',          wechseljahre:'Als Erde-Frau kämpfst du mit Gewichtszunahme, Wassereinlagerungen und tiefer Erschöpfung. Deine Milz-Energie braucht Wärme, Struktur und leichte Ernährung.', webinar:'Nähren statt erschöpfen — für Erde-Frauen', cta:'Warum Erde-Frauen am meisten leiden — und wie drei einfache Veränderungen alles ändern.' },
  metall: { name:'Metall ✨', organ:'Lunge · Dickdarm',   color:'#9b8eb0', char:'Verfeinert · Präzise · Qualitätsbewusst', wechseljahre:'Als Metall-Frau leidest du unter trockener Haut, Melancholie und Immunschwäche. Deine Lungen-Energie braucht Feuchtigkeit, Atemraum und das Loslassen des Alten.', webinar:'Loslassen und aufatmen — für Metall-Frauen', cta:'Warum Metall-Frauen die Wechseljahre anders erleben — und was Longevity für dich bedeutet.' },
  wasser: { name:'Wasser 💧', organ:'Nieren · Blase',     color:'#6a9aaa', char:'Tiefgründig · Willensstark · Weise',      wechseljahre:'Als Wasser-Frau spürst du den Nieren-Jing-Schwund — Knochenabbau, Gedächtnisschwäche und tiefe Erschöpfung. Du brauchst Ruhe, Wärme und gezielte Nieren-Nährung.', webinar:'Nieren-Energie und Longevity — für Wasser-Frauen', cta:'Die Nieren sind das Fundament deiner Lebenskraft. Lerne wie du dein Jing schützt und aufbaust.' }
};

let photoData = [null, null, null, null];
let photoCount = 0;

document.getElementById('dsgvo-check').addEventListener('change', function() {
  document.getElementById('btn-start').disabled = !this.checked;
});

function goToStart() { showScreen('start'); }
function goToUpload() { showScreen('upload'); }
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
  if (name !== 'start') document.getElementById('tool').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function handlePhoto(input, index) {
  const file = input.files[0];
  if (!file) return;

  let workFile = file;
  const isHeic = file.type === 'image/heic' || file.type === 'image/heif' ||
                 file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
  if (isHeic && typeof heic2any !== 'undefined') {
    try {
      const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 });
      workFile = converted instanceof Blob ? converted : converted[0];
    } catch (e) {
      document.getElementById('error-box').style.display = 'block';
      document.getElementById('error-text').textContent = 'HEIC-Foto konnte nicht gelesen werden. Bitte wandle das Foto in deinen Fotos-App in JPEG um (Teilen → Als JPEG sichern) und lade es erneut hoch.';
      return;
    }
  }

  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById('preview-' + index).src = e.target.result;
    document.getElementById('slot-' + index).classList.add('filled');
  };
  reader.readAsDataURL(workFile);
  const resized = await resizeImage(workFile);
  if (!resized) {
    document.getElementById('error-box').style.display = 'block';
    document.getElementById('error-text').textContent = 'Foto ' + (index+1) + ' konnte nicht geladen werden. Bitte als JPEG aus der Fotos-App exportieren und erneut hochladen.';
    return;
  }
  photoData[index] = resized;
  photoCount = photoData.filter(Boolean).length;
  document.getElementById('photo-count').textContent = photoCount;
  document.getElementById('btn-analyze').disabled = photoCount < 1;
}

function resizeImage(file, maxSize = 512) {
  return new Promise(resolve => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      let { width, height } = img;
      if (width > height) { if (width > maxSize) { height = Math.round(height * maxSize / width); width = maxSize; } }
      else { if (height > maxSize) { width = Math.round(width * maxSize / height); height = maxSize; } }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);

      function tryCompress(quality) {
        canvas.toBlob(blob => {
          if (blob.size > 150000 && quality > 0.1) {
            tryCompress(Math.round((quality - 0.1) * 10) / 10);
          } else {
            const r = new FileReader();
            r.onloadend = () => resolve({ data: r.result.split(',')[1], mediaType: 'image/jpeg' });
            r.readAsDataURL(blob);
          }
        }, 'image/jpeg', quality);
      }
      tryCompress(0.4);
    };
    img.src = URL.createObjectURL(file);
  });
}

async function startAnalyse() {
  document.getElementById('error-box').style.display = 'none';
  showScreen('loading');
  animateLoadingSteps();
  try {
    const validPhotos = photoData.filter(Boolean);
    const payload = JSON.stringify({ images: validPhotos });
    const payloadKB = Math.round(payload.length / 1024);
    console.log(`Sende ${validPhotos.length} Fotos, Slots: ${photoData.map((p,i) => p ? i+1 : null).filter(Boolean).join(',')}, Gesamt: ${payloadKB}KB`);
    if (payload.length < 5000) {
      throw new Error(`Keine Fotos geladen (${payloadKB} KB) — bitte Fotos neu hochladen.`);
    }
    if (payload.length > 3500000) {
      throw new Error(`Fotos zu groß: ${payloadKB} KB — bitte kleinere Fotos verwenden.`);
    }
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload
    });
    const result = await response.json();
    if (result.error) throw new Error(result.error);
    showResult(result);
  } catch (err) {
    showScreen('upload');
    document.getElementById('error-box').style.display = 'block';
    document.getElementById('error-text').textContent = 'Analyse konnte nicht durchgeführt werden: ' + (err.message || 'Unbekannter Fehler') + '. Bitte versuche es erneut.';
  }
}

function animateLoadingSteps() {
  const steps = ['ls-1','ls-2','ls-3','ls-4'];
  let i = 0;
  const iv = setInterval(() => {
    if (i > 0) document.getElementById(steps[i-1]).className = 'done';
    if (i < steps.length) { document.getElementById(steps[i]).className = 'active'; i++; }
    else clearInterval(iv);
  }, 2800);
}

function showResult(result) {
  const el = ELEMENT_DATA[result.primaer];
  const sec = ELEMENT_DATA[result.sekundaer];
  const scores = result.scores;

  const hero = document.getElementById('result-hero');
  hero.style.background = el.color;
  document.getElementById('result-name').textContent = el.name;
  document.getElementById('result-organ').textContent = el.organ;
  document.getElementById('result-char').textContent = el.char;

  const colors = { holz:'#7a9e7e', feuer:'#c47878', erde:'#c4966c', metall:'#9b8eb0', wasser:'#6a9aaa' };
  const labels = { holz:'Holz', feuer:'Feuer', erde:'Erde', metall:'Metall', wasser:'Wasser' };
  const order = Object.keys(scores).sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
  const bars = document.getElementById('score-bars');
  bars.innerHTML = '';
  order.forEach(key => {
    const score = scores[key] || 0;
    const wrap = document.createElement('div');
    wrap.className = 'score-bar-wrap';
    wrap.innerHTML = `<div class="score-bar-label" style="color:${colors[key]}">${labels[key]}</div><div class="score-bar-track"><div class="score-bar-fill" data-w="${score}" style="background:${colors[key]}"></div></div><div class="score-bar-val">${score}%</div>`;
    bars.appendChild(wrap);
  });
  setTimeout(() => {
    document.querySelectorAll('.score-bar-fill').forEach(b => { b.style.width = b.dataset.w + '%'; });
  }, 120);

  const badge = document.getElementById('sec-badge');
  badge.textContent = sec ? sec.name : '—';
  badge.style.background = sec ? sec.color : '#999';

  document.getElementById('result-merkmale').textContent = result.merkmale || '—';
  document.getElementById('result-beschreibung').textContent = result.beschreibung || '—';
  document.getElementById('result-wechseljahre').textContent = el.wechseljahre;

  const cta = document.getElementById('result-cta');
  cta.style.background = el.color;
  cta.style.color = 'white';
  document.getElementById('cta-title').textContent = el.webinar;
  document.getElementById('cta-sub').textContent = el.cta;
  document.getElementById('cta-btn').href = WEBINAR_LINKS[result.primaer] || '#';

  showScreen('result');
}

function restart() {
  photoData = [null, null, null, null]; photoCount = 0;
  document.getElementById('photo-count').textContent = '0';
  document.getElementById('btn-analyze').disabled = true;
  [0,1,2,3].forEach(i => {
    document.getElementById('slot-' + i).classList.remove('filled');
    document.getElementById('preview-' + i).src = '';
    document.getElementById('file-' + i).value = '';
  });
  ['ls-1','ls-2','ls-3','ls-4'].forEach((id, i) => { document.getElementById(id).className = i === 0 ? 'active' : ''; });
  showScreen('upload');
}
