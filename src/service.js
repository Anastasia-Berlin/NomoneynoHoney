import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import './service.css';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Kopfzeile bekommt beim Scrollen einen Glas-Hintergrund
const top = document.querySelector('.top');
const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Abschnitte und Elemente beim Hineinscrollen einblenden
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  e.target.querySelectorAll('.steps').forEach((s) => s.classList.add('in'));
  e.target.querySelectorAll('[data-count]').forEach(countUp);
  io.unobserve(e.target);
}), { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

// Zahlen zählen hoch (Format wie im Original: „+247%“, „3,2M€“, „2,8s“, „24/7“ bleibt stehen)
function countUp(el) {
  const raw = el.dataset.count, m = raw.match(/^([^\d]*)(\d+(?:,\d+)?)(.*)$/);
  if (!m || reduced || raw.includes('/')) return;
  const [, pre, num, post] = m, dec = num.includes(',') ? num.split(',')[1].length : 0, target = parseFloat(num.replace(',', '.'));
  const t0 = performance.now(), dur = 1400;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), v = target * (1 - Math.pow(1 - k, 4));
    el.textContent = pre + v.toFixed(dec).replace('.', ',') + post;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Titelbild bewegt sich leicht mit der Maus und beim Scrollen
const img = document.querySelector('.hero-img');
if (img && !reduced) {
  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth - 0.5) * -18; ty = (e.clientY / innerHeight - 0.5) * -12; });
  const loop = () => {
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    const sy = Math.min(window.scrollY, innerHeight) * 0.18;
    img.style.setProperty('--px', `${cx}px`); img.style.setProperty('--py', `${cy + sy}px`);
    requestAnimationFrame(loop);
  };
  loop();
}

// Lichtpunkt folgt der Maus in den Leistungskarten
document.querySelectorAll('.tile').forEach((t) => t.addEventListener('pointermove', (e) => {
  const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', `${e.clientX - r.left}px`); t.style.setProperty('--my', `${e.clientY - r.top}px`);
}));

// FAQ: immer nur eine Antwort offen
document.querySelectorAll('.faq-list details').forEach((d) => d.addEventListener('toggle', () => {
  if (d.open) document.querySelectorAll('.faq-list details').forEach((o) => { if (o !== d) o.open = false; });
}));

// Cursor-Ring wie auf der Startseite
const cursor = document.getElementById('cursor');
window.addEventListener('pointermove', (e) => {
  cursor.classList.add('on');
  cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  cursor.classList.toggle('hot', !!e.target.closest('a, summary, button'));
});
