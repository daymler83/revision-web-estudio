import { consultationSender } from '../contact-submit.js';

const form = document.querySelector('#consulta-personas');
const consultation = document.querySelector('#consulta');
const formHeading = document.querySelector('#consulta-titulo');
const cards = [...document.querySelectorAll('[data-need]')];
const guidance = [...form.querySelectorAll('[data-intent]')];
const contactFields = form.querySelector('.campaign-details');
const channelFields = [...form.querySelectorAll('[data-field="whatsapp"], [data-field="correo"]')];
const success = document.querySelector('#consulta-recibida');
const submit = form.querySelector('button[type="submit"]');
const errorSummary = form.querySelector('[data-submit-error]');
const sendConsultation = consultationSender(form, 'personas-y-familias');
let sending = false;
submit.disabled = !form.dataset.endpoint;

function selection(name) {
  return form.querySelector(`input[name="${name}"]:checked`);
}

function updateChoices() {
  cards.forEach((card) => card.toggleAttribute('data-selected', card.dataset.need === selection('situacion')?.value));
  const intent = selection('intencion')?.value;
  const wantsManagement = intent === 'gestion';
  guidance.forEach((panel) => { panel.hidden = panel.dataset.intent !== intent; });
  contactFields.hidden = !wantsManagement;
  contactFields.disabled = !wantsManagement;
  const channel = selection('canal')?.value;
  channelFields.forEach((field) => {
    field.hidden = field.dataset.field !== channel;
    field.querySelector('input').disabled = field.hidden;
  });
}

function focusConsultation(target) {
  consultation.scrollIntoView({ block: 'start' });
  target.focus({ preventScroll: true });
}

function showError(name, message = '') {
  const error = document.getElementById(`error-${name}`);
  if (!error) return;
  error.querySelector('[data-error-text]').textContent = message;
  error.hidden = !message;
  for (const input of form.querySelectorAll(`[name="${name}"]`)) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}

form.addEventListener('input', ({ target }) => {
  if (target.type !== 'radio') showError(target.name);
  errorSummary.hidden = true;
});

form.addEventListener('change', ({ target }) => {
  if (target.type !== 'radio') return;
  showError(target.name);
  if (target.name === 'canal') {
    showError('whatsapp');
    showError('correo');
  }
  updateChoices();
});

cards.forEach((card) => card.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const option = form.querySelector(`input[name="situacion"][value="${card.dataset.need}"]`);
  if (sending) return;
  form.hidden = false;
  success.hidden = true;
  option.checked = true;
  showError('situacion');
  updateChoices();
  requestAnimationFrame(() => formHeading.focus({ preventScroll: true }));
}));

form.querySelectorAll('[data-request]').forEach((button) => button.addEventListener('click', () => {
  form.querySelector('input[name="intencion"][value="gestion"]').checked = true;
  updateChoices();
  const target = selection('situacion') ? form.elements.nombre : form.querySelector('input[name="situacion"]');
  target.focus();
}));

function validate(data) {
  const errors = new Map();
  if (!data.situacion) errors.set('situacion', 'Selecciona qué necesitas.');
  if (!data.intencion) errors.set('intencion', 'Selecciona qué tipo de ayuda buscas.');
  if (data.intencion === 'gestion') {
    if ((data.nombre ?? '').trim().split(/\s+/).length < 2) errors.set('nombre', 'Escribe tu nombre y apellido.');
    if (!data.canal) errors.set('canal', 'Elige cómo prefieres que te contactemos.');
    if (data.canal === 'correo' && (!data.correo || form.elements.correo.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.correo))) {
      errors.set('correo', 'Ingresa un correo válido, por ejemplo nombre@correo.com.');
    }
    if (data.canal === 'whatsapp') {
      const number = data.whatsapp.trim();
      const digits = number.replace(/\D/g, '');
      if (!/^\+[0-9\s().-]+$/.test(number) || digits.length < 8 || digits.length > 15) {
        errors.set('whatsapp', 'Ingresa tu número con código de país, por ejemplo +56 9 1234 5678.');
      }
    }
  }

  for (const name of ['situacion', 'intencion', 'nombre', 'canal', 'whatsapp', 'correo']) {
    showError(name, errors.get(name));
  }
  const firstError = errors.keys().next().value;
  if (firstError) form.querySelector(`[name="${firstError}"]`).focus();
  return !firstError;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled || sending) return;
  errorSummary.hidden = true;
  const data = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
  if (data.intencion !== 'gestion' || !validate(data)) return;

  sending = true;
  submit.disabled = true;
  submit.textContent = 'Enviando…';
  try {
    if (data.apodo) throw new Error('Consulta no aceptada');
    await sendConsultation(data);
    form.reset();
    updateChoices();
    form.hidden = true;
    success.hidden = false;
    focusConsultation(success);
  } catch {
    errorSummary.textContent = 'No se pudo enviar la consulta. Tus datos siguen en el formulario. Inténtalo de nuevo.';
    errorSummary.hidden = false;
  } finally {
    sending = false;
    submit.disabled = false;
    submit.textContent = 'Enviar consulta';
    if (!form.hidden && !contactFields.hidden) submit.focus({ preventScroll: true });
  }
});

const privacy = document.querySelector('#privacidad');
function openPrivacyFromHash() {
  if (location.hash === '#privacidad') privacy.open = true;
}
document.querySelectorAll('a[href="#privacidad"]').forEach((link) => link.addEventListener('click', () => {
  privacy.open = true;
}));
window.addEventListener('hashchange', openPrivacyFromHash);
window.addEventListener('pageshow', updateChoices);
openPrivacyFromHash();
updateChoices();
form.hidden = false;
