// Translate only new page content; leave shared navigation to the existing i18n system.
const kiTranslations = {
  "KI RECRUITING AUTOMATION / NO MONEY NO HONEY": "AI RECRUITING AUTOMATION / NO MONEY NO HONEY",
  "KI SALES AUTOMATION / NO MONEY NO HONEY": "AI SALES AUTOMATION / NO MONEY NO HONEY",
  "Mehr Bewerbungen. Weniger Verwaltungschaos.": "More applications. Less administrative chaos.",
  "Dein Vertrieb schläft. Deine Automation nicht.": "Your sales team sleeps. Your automation doesn’t.",
  "Wir automatisieren wiederkehrende Vertriebsprozesse – von der ersten Kundenanfrage bis zur strukturierten Nachverfolgung deiner Verkaufschancen.": "We automate recurring sales processes – from the first enquiry to structured follow-up on your opportunities.",
  "Wir verbinden automatisierte Bewerbergewinnung mit intelligenten Recruitingprozessen – von der ersten Stellenanzeige bis zur strukturierten Bewerberverwaltung.": "We connect automated candidate attraction with intelligent recruiting processes – from the first job ad to structured applicant management.",
  "Recruiting automatisieren ↗": "Automate recruiting ↗",
  "Jetzt Vertrieb automatisieren ↗": "Automate sales ↗",
  "01 / Das leisten wir": "01 / What we do",
  "Vom ersten Kontakt bis zum Gespräch.": "From first contact to interview.",
  "Vertriebsprozesse, die zusammenarbeiten.": "Sales processes that work together.",
  "Wir analysieren bestehende Abläufe und entwickeln passende Lösungen für dein Team. Welche Schritte automatisiert werden, entscheiden wir gemeinsam.": "We analyse existing workflows and develop solutions for your team. Together, we decide which steps to automate.",
  "Automatisierte Bewerbungsfunnels": "Automated application funnels",
  "KI-gestützte Erstellung von Stellenanzeigen": "AI-assisted job ad creation",
  "Automatische Vorbereitung von Recruiting-Kampagnen": "Automated preparation of recruiting campaigns",
  "Bewerbergewinnung über geeignete Werbeplattformen": "Candidate acquisition through suitable advertising platforms",
  "Zentrale Bewerberverwaltung": "Centralised applicant management",
  "Automatische Eingangsbestätigungen": "Automatic application acknowledgements",
  "Erkennung fehlender Bewerbungsunterlagen": "Identifying missing application documents",
  "Automatisierte Terminkoordination": "Automated scheduling",
  "Talentpool-Verwaltung und zulässige Reaktivierung": "Talent pool management and permitted re-engagement",
  "KI-gestützte administrative Bewerberkommunikation": "AI-assisted administrative applicant communication",
  "Recruiting-Dashboards und Performance-Analysen": "Recruiting dashboards and performance analysis",
  "Integration von Jobplattformen und bestehenden HR-Systemen": "Integration with job platforms and existing HR systems",
  "KI-gestützte Lead-Erfassung und Qualifizierung": "AI-assisted lead capture and qualification",
  "Automatische CRM-Pflege": "Automatic CRM updates",
  "Automatisierte Vertriebsworkflows": "Automated sales workflows",
  "KI-gestützte Angebotsvorbereitung": "AI-assisted proposal preparation",
  "Follow-up-Erinnerungen und freigegebene Kommunikation": "Follow-up reminders and approved communication",
  "Automatische Lead-Zuordnung": "Automatic lead assignment",
  "Analyse von Verkaufschancen": "Sales opportunity analysis",
  "Vertriebs-Dashboards und Reporting": "Sales dashboards and reporting",
  "Integration bestehender CRM-, E-Mail- und Kalendersysteme": "Integration with existing CRM, email and calendar systems",
  "Individuelle KI-Agenten für administrative Vertriebsaufgaben": "Custom AI agents for administrative sales tasks",
  "02 / Beispielhafter Ablauf": "02 / Example workflow",
  "So kann dein Prozess aussehen.": "What your process could look like.",
  "Jedes Unternehmen arbeitet anders. Dieser Ablauf zeigt beispielhaft, wie die einzelnen Schritte verbunden werden können.": "Every business works differently. This example shows how the individual steps can be connected.",
  "Stellenangebot": "Job opening",
  "KI-Kampagnenentwurf": "AI campaign draft",
  "Bewerbungsfunnel": "Application funnel",
  "Bewerbungseingang": "Application received",
  "Bewerberverwaltung": "Applicant management",
  "Kommunikation": "Communication",
  "Interviewkoordination": "Interview scheduling",
  "Kundenanfrage": "Customer enquiry",
  "Lead-Erfassung": "Lead capture",
  "Qualifizierung": "Qualification",
  "Angebotsvorbereitung": "Proposal preparation",
  "NEXFOX / IN ENTWICKLUNG": "NEXFOX / IN DEVELOPMENT",
  "Intelligente Recruiting-Technologie – entwickelt aus der Praxis.": "Intelligent recruiting technology – built from practical experience.",
  "Wir arbeiten an NEXFOX, einer eigenen modularen Recruiting- und Automatisierungsplattform. Die folgenden Funktionen sind geplant und befinden sich in Entwicklung – sie sind noch nicht als fertige Software verfügbar.": "We are developing NEXFOX, our own modular recruiting and automation platform. The following capabilities are planned and in development – they are not yet available as finished software.",
  "Recruiting-CRM und Bewerberdatenbank": "Recruiting CRM and applicant database",
  "Bewerbungsfunnel-Builder": "Application funnel builder",
  "KI-gestützte Bewerbergewinnung": "AI-assisted candidate acquisition",
  "Administrative Recruitingprozesse": "Administrative recruiting processes",
  "Talentpool-Management": "Talent pool management",
  "Kunden- und Unternehmensverwaltung": "Client and company management",
  "Reporting und Analytics": "Reporting and analytics",
  "04 / Lass uns sprechen": "04 / Let’s talk",
  "03 / Lass uns sprechen": "03 / Let’s talk",
  "Recruiting automatisieren.": "Automate recruiting.",
  "Jetzt Vertrieb automatisieren.": "Automate sales.",
  "Erzähl uns von deinem Vorhaben. Wir schauen gemeinsam, welche Abläufe sich verbessern und automatisieren lassen.": "Tell us about your plans. Together, we’ll identify which workflows can be improved and automated.",
  "Unternehmen *": "Company *",
  "Ansprechpartner *": "Contact name *",
  "Geschäftliche E-Mail *": "Work email *",
  "Ungefähres monatliches Bewerbungsvolumen": "Approximate monthly application volume",
  "Aktuelle Recruitingsoftware": "Current recruiting software",
  "Aktuell verwendetes CRM": "Current CRM",
  "Gewünschte Automatisierung *": "Desired automation *",
  "Nachricht": "Message",
  "Ich habe die": "I have read the",
  "Datenschutzerklärung": "privacy policy",
  "gelesen. *": ". *",
  "Anfrage senden ↗": "Send enquiry ↗",
  "Falls vorhanden": "If applicable",
  "z. B. 20–50": "e.g. 20–50"
};
const kiOriginals = new WeakMap();
function translateKiPage() {
  const english = document.documentElement.lang === 'en';
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!kiOriginals.has(node)) kiOriginals.set(node, node.nodeValue);
    const original = kiOriginals.get(node);
    const key = original.trim();
    if (Object.prototype.hasOwnProperty.call(kiTranslations, key)) {
      node.nodeValue = english ? original.replace(key, kiTranslations[key]) : original;
    }
  }
  document.querySelectorAll('main [placeholder]').forEach((el) => {
    if (!el.dataset.kiPlaceholder) el.dataset.kiPlaceholder = el.placeholder;
    el.placeholder = english ? (kiTranslations[el.dataset.kiPlaceholder] || el.dataset.kiPlaceholder) : el.dataset.kiPlaceholder;
  });
}
document.addEventListener('DOMContentLoaded', () => {
  translateKiPage();
  new MutationObserver(translateKiPage).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
});
