import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import './style.css';
import { stops, CTA_URL } from './content.js';
import { services, LEGAL } from './services-data.js';
const slugOf = Object.fromEntries(services.map((s) => [s.id, s.slug]));
import { createWorld } from './world.js';
import { loadModels, raw } from './models.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const $ = (s) => document.querySelector(s);
const closeup = new URLSearchParams(location.search).has('bunny');
if (closeup) document.documentElement.classList.add('closeup');
const N = stops.length;
const mobile = () => window.innerWidth <= 860;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const quality = mobile()
  ? { dpr: 1.5, msaa: 0, shadows: false, particles: 250, refl: 0.35, fur: 10 }
  : { dpr: 2, msaa: 4, shadows: true, particles: 700, refl: 0.75, fur: 18, ao: !new URLSearchParams(location.search).has('noao') };

// ---------- HTML aus den Inhalten ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const accent = (title) => {
  const parts = esc(title).split(/(?<=[.?!—]) /);
  return parts.length > 1 ? `${parts.slice(0, -1).join(' ')} <em>${parts.at(-1)}</em>` : parts[0];
};
$('#ctaTop').href = CTA_URL;
$('#panels').innerHTML = stops.map((s, i) => {
  const sideCls = i % 2 === 0 ? 'left' : 'right';
  if (s.type === 'hero') return `<section class="panel hero ${sideCls}" data-i="${i}">
      <div class="kicker">${esc(s.kicker)}</div><h1>${accent(s.title)}</h1><p class="lead">${esc(s.lead)}</p>
      <div class="actions"><a class="btn big" href="${CTA_URL}">Jetzt Angebot einholen</a><a class="more" href="#" data-goto="1">Services entdecken ↓</a></div></section>`;
  if (s.type === 'final') return `<section class="panel final ${sideCls}" data-i="${i}">
      <div class="kicker">${esc(s.kicker)}</div><h2>${accent(s.title)}</h2><p class="lead">${esc(s.lead)}</p>
      <div class="actions"><a class="btn big" href="${CTA_URL}">Kostenloses Erstgespräch buchen</a></div></section>`;
  const list = s.flow
    ? `<ol class="items flow">${s.flow.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`
    : `<ul class="items">${s.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const stats = s.stats ? `<div class="stats">${s.stats.map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('')}</div>` : '';
  return `<section class="panel ${sideCls}" data-i="${i}"><div class="card">
      <div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="lead">${esc(s.lead)}</p>
      ${list}${stats}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
      <div class="actions"><a class="btn" href="${CTA_URL}">Angebot einholen</a><a class="more" href="/services/${slugOf[s.id]}.html">Mehr erfahren →</a></div>
    </div></section>`;
}).join('');
$('#legal').innerHTML = LEGAL.map(([t, u]) => `<a href="${u}">${t}</a>`).join('');
$('.rail').innerHTML = stops.map((s, i) => `<button type="button" data-goto="${i}" aria-label="${esc(s.label)}"><span>${esc(s.label)}</span><i></i></button>`).join('');
$('#mapLabels').innerHTML = stops.map((s, i) => `<button type="button" data-goto="${i}">${esc(s.label)}</button>`).join('');
const panels = [...document.querySelectorAll('.panel')];
const railBtns = [...document.querySelectorAll('.rail button')];
const mapBtns = [...document.querySelectorAll('#mapLabels button')];

// ---------- Scroll ----------
const seg = () => window.innerHeight * 1.5;
const track = $('#track');
const sizeTrack = () => (track.style.height = `${seg() * (N - 1) + window.innerHeight}px`);
sizeTrack();
window.addEventListener('resize', sizeTrack);
const progress = () => Math.min(N - 1, Math.max(0, window.scrollY / seg()));
const goto = (i) => window.scrollTo({ top: i * seg(), behavior: reduced ? 'auto' : 'smooth' });

// ---------- Welt ----------
let world;
const pointer = { x: 0, y: 0, cx: -100, cy: -100 };
let mapOn = false;
const setMap = (on) => {
  mapOn = on;
  document.body.classList.toggle('map', on);
  world.setMap(on);
  $('#mapBtn .txt').textContent = on ? 'Zurück zur Route' : 'Welt erkunden';
};

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goto]');
  if (g) { e.preventDefault(); if (mapOn) setMap(false); goto(+g.dataset.goto); return; }
  if (e.target.closest('#mapBtn')) { setMap(!mapOn); return; }
  if (e.target.id === 'world' || e.target === document.body || e.target.id === 'panels') {
    const i = world.pickAt(e.clientX, e.clientY);
    if (i < 0) { if (!mapOn) world.poke(e.clientX, e.clientY); return; }
    if (mapOn) { setMap(false); goto(i); } else if (Math.abs(i - progress()) < 0.5) world.kick(i); else goto(i);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mapOn) setMap(false);
  if (e.key === 'm' || e.key === 'M') setMap(!mapOn);
});
const cursor = $('#cursor');
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  pointer.cx = e.clientX; pointer.cy = e.clientY;
  cursor.classList.add('on');
  cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
});

async function start() {
  const pct = $('.loader-pct b'), bar = $('.loader-bar i');
  const setPct = (v) => { pct.textContent = String(Math.round(v)).padStart(3, '0'); bar.style.transform = `scaleX(${v / 100})`; };
  setPct(12);
  await document.fonts.ready;
  await Promise.all([document.fonts.load('700 120px "Space Grotesk Variable"'), new Promise((r) => setTimeout(r, 30))]);
  const [sky] = await Promise.all([new RGBELoader().loadAsync('/textures/sky_2k.hdr'), loadModels()]);
  quality.sky = sky; quality.boulder = raw('boulder'); quality.skyRot = +(new URLSearchParams(location.search).get('sky') ?? 2.0);
  setPct(45);
  quality.closeup = closeup; quality.closeAngle = +(new URLSearchParams(location.search).get('bunny') || 0);
  world = createWorld($('#world'), stops, quality);
  if (reduced) world.state.intro = 0;
  setPct(78);
  await world.ready;
  setPct(100);
  world.state.t = progress();
  if (import.meta.env.DEV) window.__shot = async (i, name, w, h, sc) => { const url = world.shot(i, w, h, sc); return (await fetch(`/__shot?name=${name}`, { method: 'POST', body: url })).text(); };
  { const m = location.hash.match(/^#s-(\d)$/); if (m) { window.scrollTo(0, +m[1] * seg()); world.state.t = +m[1]; world.state.intro = 0; } }

  const clock = { last: performance.now(), time: 0, prev: performance.now() };
  const proj = { x: 0, y: 0, visible: true };
  let active = -1, frame = 0;
  function tick(now) {
    const dt = Math.min(0.05, (now - clock.last) / 1000);
    clock.last = now; clock.time += dt;
    const p = progress();
    world.update(p, dt, clock.time, reduced ? { x: 0, y: 0 } : pointer);
    // läuft es nicht flüssig, wird die Qualität schrittweise gesenkt (gedrosselte Hintergrund-Tabs zählen nicht)
    const raw = (now - clock.prev) / 1000; clock.prev = now;
    if (raw > 0 && raw < 0.1 && clock.time > 6) { clock.acc = (clock.acc ?? 0) + raw; clock.n = (clock.n ?? 0) + 1;
      if (clock.n >= 150) { if (clock.acc / clock.n > 1 / 38) world.degrade(); clock.acc = 0; clock.n = 0; } }

    const near = Math.round(p);
    const show = !mapOn && Math.abs(world.state.t - near) < 0.22 && world.state.intro < 0.25 ? near : -1;
    if (show !== active) {
      active = show;
      panels.forEach((el, i) => el.classList.toggle('on', i === active));
    }
    railBtns.forEach((b, i) => b.classList.toggle('on', i === near));
    $('#hint').classList.toggle('off', p > 0.08);

    if (frame++ % 2 === 0) {
      const hit = pointer.cx >= 0 && document.elementFromPoint(pointer.cx, pointer.cy)?.id === 'world' ? world.pickAt(pointer.cx, pointer.cy) : -1;
      world.setHover(hit);
      cursor.classList.toggle('hot', hit >= 0);
      document.body.style.cursor = hit >= 0 ? 'pointer' : '';
    }
    if (world.state.map > 0.02) {
      mapBtns.forEach((b, i) => {
        world.project(i, proj);
        proj.x = Math.min(window.innerWidth - 90, Math.max(90, proj.x));
        b.style.transform = `translate(${proj.x}px, ${proj.y}px) translate(-50%, ${i % 2 ? '70px' : '-100%'})`;
      });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame((t) => { clock.last = t; tick(t); });
  setTimeout(() => $('#loader').classList.add('done'), 350);
}
start().catch((err) => {
  console.error(err);
  $('#loader').classList.add('done');
});
