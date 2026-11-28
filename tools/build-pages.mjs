// Erzeugt die Service-Unterseiten als fertiges HTML (gut für SEO/GEO: Inhalt steht im Quelltext, nicht erst per JavaScript).
// Aufruf: node tools/build-pages.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { services, CTA_URL, LEGAL } from '../src/services-data.js';

const root = resolve(import.meta.dirname, '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const accent = (t) => { const p = esc(t).split(/(?<=[.?!—]) /); return p.length > 1 ? `${p.slice(0, -1).join(' ')} <em>${p.at(-1)}</em>` : `<em>${p[0]}</em>`; };
const pad = (n) => String(n).padStart(2, '0');
const hex = (n) => `<span class="hex"><b>${pad(n)}</b></span>`;
const ext = '';

function page(s, i) {
  const prev = services[(i + services.length - 1) % services.length], next = services[(i + 1) % services.length];
  const side = s.index % 2 === 1 ? 'right' : 'left'; // Station im Bild links → Text rechts
  const sec = [];

  if (s.pains) sec.push(`
  <section class="sec pains" data-reveal>
    <div class="sec-head"><p class="eyebrow">Kennst du das?</p><h2>Erkennst du dich hier wieder?</h2></div>
    <ol class="pain-list">${s.pains.map((p, k) => `
      <li data-reveal style="--d:${k * 90}ms"><span class="pain-n">${pad(k + 1)}</span><p>${esc(p)}</p></li>`).join('')}
    </ol>
    <p class="answer" data-reveal>Genau dafür gibt es uns. <span>No Money No Honey? Go to Bunny!</span></p>
  </section>`);

  if (s.intro) sec.push(`
  <section class="sec intro" data-reveal>
    <p class="eyebrow">Das leisten wir</p>
    <h2 class="big">${accent(s.intro[0])}</h2>
    <p class="intro-text">${esc(s.intro[1])}</p>
  </section>`);

  if (s.items) sec.push(`
  <section class="sec services" id="leistungen">
    <div class="sec-head" data-reveal><p class="eyebrow">Leistungen</p><h2>${esc(s.servicesTitle)}</h2></div>
    <div class="bento">${s.items.map(([t, d], k) => `
      <article class="tile${k === 0 ? ' tile-hero' : ''}" data-reveal style="--d:${(k % 3) * 80}ms">${hex(k + 1)}<h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join('')}
    </div>
  </section>`);

  if (s.list) sec.push(`
  <section class="sec services" id="leistungen">
    <div class="sec-head" data-reveal><p class="eyebrow">Leistungen</p><h2>${esc(s.servicesTitle)}</h2></div>
    <ul class="check-grid">${s.list.map((t, k) => `
      <li data-reveal style="--d:${(k % 2) * 70}ms">${hex(k + 1)}<span>${esc(t)}</span></li>`).join('')}
    </ul>
  </section>`);

  if (s.flow) sec.push(`
  <section class="sec flow-sec" data-reveal>
    <div class="sec-head"><p class="eyebrow">Beispielhafter Ablauf</p><h2>${esc(s.flowTitle)}</h2><p class="sub">${esc(s.flowNote)}</p></div>
    <ol class="flow-track">${s.flow.map((t, k) => `<li style="--k:${k}"><i></i><span class="flow-n">${pad(k + 1)}</span><b>${esc(t)}</b></li>`).join('')}</ol>
  </section>`);

  if (s.process) sec.push(`
  <section class="sec process" data-reveal>
    <div class="sec-head"><p class="eyebrow">Ablauf</p><h2>${esc(s.processTitle)}</h2></div>
    <ol class="steps">${s.process.map(([t, d], k) => `
      <li data-reveal style="--d:${k * 110}ms"><span class="step-n">${k + 1}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join('')}
    </ol>
  </section>`);

  if (s.explainer) { const x = s.explainer; sec.push(`
  <section class="sec explainer" data-reveal>
    <div class="ex-copy"><p class="eyebrow">${esc(x.kicker)}</p><h2 class="big">${accent(x.title)}</h2>${x.text.map((t) => `<p>${esc(t)}</p>`).join('')}
      <div class="chips">${x.chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div></div>
    <div class="ex-card"><h3>${esc(x.listTitle)}</h3><ul>${x.list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
  </section>`); }

  if (s.nexfox) sec.push(`
  <section class="sec nexfox" data-reveal>
    <div class="nf-badge">NEXFOX · in Entwicklung</div>
    <h2 class="big">${accent(s.nexfox.title)}</h2>
    <p class="intro-text">${esc(s.nexfox.text)}</p>
    <ul class="nf-list">${s.nexfox.list.map((t) => `<li><span>geplant</span>${esc(t)}</li>`).join('')}</ul>
  </section>`);

  if (s.stats) sec.push(`
  <section class="sec stats-sec" data-reveal>
    <div class="sec-head"><p class="eyebrow">Ergebnisse</p><h2>${esc(s.statsTitle)}</h2></div>
    <div class="stat-row">${s.stats.map(([n, t], k) => `
      <div class="stat" data-reveal style="--d:${k * 90}ms"><b data-count="${esc(n)}">${esc(n)}</b><span>${esc(t)}</span></div>`).join('')}
    </div>
  </section>`);

  if (s.faq) sec.push(`
  <section class="sec faq" data-reveal>
    <div class="sec-head"><p class="eyebrow">FAQ</p><h2>Häufige Fragen</h2></div>
    <div class="faq-list">${s.faq.map(([q, a]) => `
      <details><summary><span>${esc(q)}</span><i></i></summary><p>${esc(a)}</p></details>`).join('')}
    </div>
  </section>`);

  const ld = { '@context': 'https://schema.org', '@type': 'Service', name: s.label, description: s.lead, provider: { '@type': 'Organization', name: 'NoMoneyNoHoney.io', url: 'https://nomoneynohoney.io/' }, areaServed: 'DE' };
  const faqLd = s.faq ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: s.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } : null;

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(s.label)} — NoMoneyNoHoney.io</title>
  <meta name="description" content="${esc(s.lead)}" />
  <meta name="theme-color" content="#0D0A0F" />
  <meta property="og:title" content="${esc(s.label)} — NoMoneyNoHoney.io" />
  <meta property="og:description" content="${esc(s.lead)}" />
  <meta property="og:image" content="https://nomoneynohoney.io/shots/${s.id}.jpg" />
  <link rel="canonical" href="https://nomoneynohoney.io/services/${s.slug}.html" />
  <link rel="preload" as="image" href="/shots/${s.id}.jpg" />
  <script type="application/ld+json">${JSON.stringify(ld)}</script>${faqLd ? `\n  <script type="application/ld+json">${JSON.stringify(faqLd)}</script>` : ''}
</head>
<body class="svc" data-service="${s.id}">
  <header class="top">
    <a class="logo" href="/">NoMoneyNoHoney<span>.io</span></a>
    <nav class="top-nav" aria-label="Hauptnavigation">
      <a class="ghost" href="/#s-${s.index}"><span class="ico">⬡</span><span class="txt">Zur Honigroute</span></a>
      <a class="btn" href="${CTA_URL}" ${ext}>Angebot einholen</a>
    </nav>
  </header>

  <section class="hero hero-${side}">
    <div class="hero-img" style="--img:url('/shots/${s.id}.jpg')"></div>
    <div class="hero-shade"></div>
    <div class="hero-copy">
      <p class="crumbs"><a href="/">Honigroute</a><span>/</span>Station ${pad(s.index)} von ${pad(services.length)}</p>
      <p class="kicker">${esc(s.label)}</p>
      <h1>${accent(s.title)}</h1>
      <p class="lead">${esc(s.lead)}</p>
      ${s.tags ? `<div class="chips hero-chips">${s.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="actions">
        <a class="btn big" href="${CTA_URL}" ${ext}>Kostenloses Erstgespräch</a>
        <a class="more" href="#leistungen">Leistungen ansehen ↓</a>
      </div>
    </div>
    <nav class="station-dots" aria-label="Alle Services">${services.map((o) => `<a href="/services/${o.slug}.html"${o.id === s.id ? ' class="on" aria-current="page"' : ''}><i></i><span>${esc(o.label)}</span></a>`).join('')}</nav>
  </section>

  <main>${sec.join('\n')}

  <section class="cta-band" style="--img:url('/shots/honey.jpg')" data-reveal>
    <div class="cta-inner">
      <p class="eyebrow">No Money No Honey? Go to Bunny!</p>
      <h2 class="big">${accent(s.cta)}</h2>
      <p>${esc(s.ctaLead ?? 'Kein Risiko. Kein Commitment. Nur ein Gespräch.')}</p>
      <a class="btn big" href="${CTA_URL}" ${ext}>Kostenloses Erstgespräch buchen</a>
    </div>
  </section>

  <nav class="next-prev" aria-label="Weitere Stationen">
    <a class="np prev" href="/services/${prev.slug}.html" style="--img:url('/shots/${prev.id}.jpg')"><span>← Vorherige Station</span><b>${esc(prev.label)}</b></a>
    <a class="np next" href="/services/${next.slug}.html" style="--img:url('/shots/${next.id}.jpg')"><span>Nächste Station →</span><b>${esc(next.label)}</b></a>
  </nav>
  </main>

  <footer class="foot">
    <a class="logo" href="/">NoMoneyNoHoney<span>.io</span></a>
    <p>Performance, Kreativität und Technologie — damit aus Klicks echte Kunden werden.</p>
    <nav class="legal" aria-label="Rechtliches">${LEGAL.map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</nav>
  </footer>
  <div id="cursor"></div>
  <script type="module" src="/src/service.js"></script>
</body>
</html>
`;
}

mkdirSync(resolve(root, 'services'), { recursive: true });
services.forEach((s, i) => writeFileSync(resolve(root, 'services', `${s.slug}.html`), page(s, i)));
console.log('geschrieben:', services.map((s) => `services/${s.slug}.html`).join(', '));
