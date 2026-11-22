/* Uses the existing contact endpoint; reports its actual result. */
document.querySelectorAll('.ki-inquiry').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.ki-status');
    const fields = new FormData(form);
    const recruiting = form.dataset.kind === 'recruiting';
    const service = recruiting ? 'KI Recruiting Automation' : 'KI Sales Automation';
    const message = [
      `Unternehmen: ${fields.get('company')}`,
      recruiting ? `Monatliches Bewerbungsvolumen: ${fields.get('volume') || 'Keine Angabe'}` : null,
      `${recruiting ? 'Recruitingsoftware' : 'CRM'}: ${fields.get('software') || 'Keine Angabe'}`,
      `Gewünschte Automatisierung: ${fields.get('automation')}`,
      '', `Nachricht: ${fields.get('message') || 'Keine Angabe'}`
    ].filter((line) => line !== null).join('\n');
    const payload = {type: 'angebot', name: fields.get('name'), email: fields.get('email'),
      services: [service], message, privacy: fields.has('privacy'), website_check: fields.get('website_check')};
    button.disabled = true;
    status.textContent = document.documentElement.lang === 'en' ? 'Sending your enquiry …' : 'Deine Anfrage wird gesendet …';
    status.removeAttribute('data-error');
    try {
      const response = await fetch('/api/contact.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || 'Der Versand ist fehlgeschlagen.');
      status.textContent = document.documentElement.lang === 'en' ? 'Thank you! Your enquiry has been sent.' : 'Danke! Deine Anfrage wurde übermittelt.';
      form.reset();
    } catch (_) {
      status.dataset.error = 'true';
      status.textContent = document.documentElement.lang === 'en' ? 'Sending failed. Please try again or email kontakt@nomoneynohoney.io.' : 'Der Versand ist fehlgeschlagen. Bitte versuche es erneut oder schreibe an kontakt@nomoneynohoney.io.';
    } finally { button.disabled = false; }
  });
});
