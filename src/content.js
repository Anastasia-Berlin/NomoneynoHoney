// Inhalte: wörtlich bzw. sinngleich von nomoneynohoney.io übernommen (Stand 26.11.2026).
// Reihenfolge = die "Honigroute": vom ersten Suchtreffer bis zum Abschluss.
const SITE = 'https://nomoneynohoney.io/';

export const CTA_URL = SITE + 'angebot.html';

export const stops = [
  {
    id: 'start',
    type: 'hero',
    label: 'Start',
    kicker: 'Full-Service Digital Marketing',
    title: 'Dein Marketing läuft. Dein Umsatz nicht?',
    lead: 'Wir verbinden Performance, Kreativität und Technologie — damit aus deinen Klicks echte Kunden werden.',
  },
  {
    id: 'seo',
    label: 'SEO & GEO',
    kicker: '01 — Gefunden werden',
    title: 'Gefunden werden — bevor dein Wettbewerb es tut.',
    lead: 'SEO für Google. GEO für ChatGPT, Perplexity & Co. Wir optimieren für alle Such-Systeme.',
    items: ['On-Page & technisches SEO', 'Content & Linkbuilding', 'GEO für KI-Suchsysteme', 'Lokales SEO', 'SEO Reporting'],
    stats: [
      ['Seite 1', 'in 4 Monaten — Case SaaS-Startup'],
      ['6–12 Wo.', 'bis zu ersten Ranking-Verbesserungen'],
    ],
  },
  {
    id: 'performance',
    label: 'Performance Marketing',
    kicker: '02 — Reichweite kaufen, die sich rechnet',
    title: 'Jeder Euro zählt. Wir zählen mit.',
    lead: 'Performance Marketing, das nicht rät — sondern weiß. Datengetrieben, transparent, messbar.',
    items: ['Google Ads & Shopping', 'Meta Ads', 'TikTok & Pinterest Ads', 'Tracking & Attribution', 'Creative-Strategie', 'Live-Dashboards'],
    stats: [
      ['+247%', 'durchschn. ROAS-Steigerung'],
      ['3,2M€', 'verwaltetes Werbebudget'],
      ['60 Tage', 'bis zum ersten messbaren Ergebnis'],
    ],
  },
  {
    id: 'content',
    label: 'Content Creation',
    kicker: '03 — Aufmerksamkeit halten',
    title: 'Content, der nicht im Feed stirbt.',
    lead: 'Content, der gescrollt, geklickt und gekauft wird — strategisch, kreativ, plattformgerecht.',
    items: ['Social Media Content', 'Copywriting & Texte', 'Video Scripts & Produktion', 'Content Strategie', 'Performance-Content', 'Brand Storytelling'],
    stats: [
      ['4x', 'mehr Reichweite'],
      ['60%', 'höhere Engagement Rate'],
      ['72h', 'Lieferzeit ab Briefing'],
    ],
  },
  {
    id: 'web',
    label: 'Web- & App-Entwicklung',
    kicker: '04 — Besucher überzeugen',
    title: 'Deine Website sollte Kunden gewinnen. Tut sie das?',
    lead: 'Websites und individuelle Apps — von der ersten Idee über das Design bis zur Umsetzung.',
    items: ['Conversion-Optimierung', 'Performance & Core Web Vitals', 'UX/UI Design', 'Websites & Apps', 'Mobile-First', 'SEO-technische Basis'],
    stats: [
      ['2,8s', 'Ø Ladezeit'],
      ['3x', 'mehr Anfragen'],
      ['98', 'Lighthouse Score'],
    ],
  },
  {
    id: 'vertrieb',
    label: 'Vertrieb & Automation',
    kicker: '05 — Anfragen zu Abschlüssen',
    title: 'Dein Vertrieb. Klarer. Schneller. Smarter.',
    lead: 'Wir analysieren und optimieren deine Vertriebsprozesse — und automatisieren passende Schritte vom ersten Kontakt bis zum Follow-up.',
    items: ['Vertriebsprozesse optimieren', 'Leads erfassen & qualifizieren', 'Follow-ups & Workflows', 'CRM Integration', 'KI-Agenten & Chatbots', 'Vertrieb messbar machen'],
    stats: [
      ['30h', 'pro Woche gespart (Ø)'],
      ['90%', 'weniger manuelle Routine'],
      ['24/7', 'KI-Agenten im Einsatz'],
    ],
  },
  {
    id: 'sales',
    label: 'KI Sales Automation',
    kicker: '06 — Der Prozess läuft von selbst',
    title: 'Dein Vertrieb schläft. Deine Automation nicht.',
    lead: 'Wir automatisieren wiederkehrende Vertriebsprozesse — von der ersten Kundenanfrage bis zur strukturierten Nachverfolgung.',
    flow: ['Kundenanfrage', 'Lead-Erfassung', 'Qualifizierung', 'CRM', 'Angebotsvorbereitung', 'Follow-up', 'Reporting'],
  },
  {
    id: 'recruiting',
    label: 'KI Recruiting Automation',
    kicker: '07 — Und das Team wächst mit',
    title: 'Mehr Bewerbungen. Weniger Verwaltungschaos.',
    lead: 'Automatisierte Bewerbergewinnung und intelligente Recruitingprozesse — von der ersten Stellenanzeige bis zur Bewerberverwaltung.',
    flow: ['Stellenangebot', 'KI-Kampagnenentwurf', 'Bewerbungsfunnel', 'Bewerbungseingang', 'Bewerberverwaltung', 'Kommunikation', 'Interviewkoordination'],
    note: 'NEXFOX — unsere eigene Recruiting-Plattform — ist in Entwicklung.',
  },
  {
    id: 'honey',
    type: 'final',
    label: 'Honey',
    kicker: 'No Money No Honey? Go to Bunny!',
    title: 'Bereit, dass dein Marketing endlich Honey bringt?',
    lead: 'Kein Commitment. Kein Risiko. Nur ein Gespräch, das alles ändern könnte.',
  },
];
