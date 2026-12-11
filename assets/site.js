import { consultationSender } from './contact-submit.js';

const mobileMenu = document.querySelector('#menu-movil');
const menuButton = document.querySelector('.site-header .menu-toggle');
const closeButton = mobileMenu.querySelector('.menu-close');
const desktop = matchMedia('(min-width: 80rem)');
const mobile = matchMedia('(max-width: 47.999rem)');

menuButton.addEventListener('click', () => {
  mobileMenu.showModal();
  document.body.classList.add('menu-open');
  menuButton.setAttribute('aria-expanded', 'true');
  closeButton.focus();
});

closeButton.addEventListener('click', () => mobileMenu.close());
mobileMenu.addEventListener('close', () => {
  document.body.classList.remove('menu-open');
  menuButton.setAttribute('aria-expanded', 'false');
});
desktop.addEventListener('change', () => {
  if (desktop.matches && mobileMenu.open) mobileMenu.close();
});

mobileMenu.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const last = mobileMenu.querySelector('a[data-contact]');
  if (event.shiftKey && document.activeElement === closeButton) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    closeButton.focus();
  }
});

function focusContact() {
  const target = document.querySelector('#contacto');
  const focusTarget = target.querySelector('#contact-availability, #contact-form:not([hidden]) #campo-nombre, #contact-status:not([hidden])');
  target.scrollIntoView();
  focusTarget?.focus({ preventScroll: true });
}

function contactFocusOnNextPage(value) {
  try {
    if (value) sessionStorage.setItem('hb-focus-contact', 'yes');
    else {
      const saved = sessionStorage.getItem('hb-focus-contact');
      sessionStorage.removeItem('hb-focus-contact');
      return saved === 'yes';
    }
  } catch {
    return false;
  }
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (mobileMenu.open && mobileMenu.contains(link)) {
    mobileMenu.close();
    document.body.classList.remove('menu-open');
  }
  if (!link.hasAttribute('data-contact')) return;

  if (!document.querySelector('#contacto')) {
    contactFocusOnNextPage(true);
    return;
  }
  event.preventDefault();
  if (location.hash !== '#contacto') history.pushState(null, '', '#contacto');
  focusContact();
});

if (contactFocusOnNextPage() && location.hash === '#contacto' && document.querySelector('#contacto')) {
  requestAnimationFrame(focusContact);
}

function openQuestionFromHash() {
  if (!/^#pregunta-[1-6]$/.test(location.hash)) return;
  const question = document.getElementById(location.hash.slice(1));
  if (question) question.open = true;
}

openQuestionFromHash();
window.addEventListener('hashchange', openQuestionFromHash);

const hero = document.querySelector('.hero');
const contact = document.querySelector('#contacto');
const stickyContact = document.querySelector('.mobile-cta');

if (hero && contact) {
  function updateStickyContact() {
    const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const afterHero = hero.getBoundingClientRect().bottom <= headerBottom;
    const contactBounds = contact.getBoundingClientRect();
    const contactVisible = contactBounds.top < window.innerHeight && contactBounds.bottom > headerBottom;
    stickyContact.hidden = !mobile.matches || !afterHero || contactVisible;
  }

  const observer = new IntersectionObserver(updateStickyContact);
  observer.observe(hero);
  observer.observe(contact);
  window.addEventListener('scroll', updateStickyContact, { passive: true });
  window.addEventListener('resize', updateStickyContact);
  updateStickyContact();
}

const filters = [...document.querySelectorAll('[data-filter]')];
if (filters.length) {
  const entries = [...document.querySelectorAll('[data-category]')];
  const emptyState = document.querySelector('.empty-state');

  function renderFilter() {
    const key = new URL(location.href).searchParams.get('tipo');
    const active = filters.find((filter) => filter.dataset.filter === key) || filters[0];

    filters.forEach((filter) => filter.setAttribute('aria-pressed', String(filter === active)));
    entries.forEach((entry) => {
      entry.hidden = Boolean(active.dataset.filter) && entry.dataset.category !== active.dataset.filter;
    });
    emptyState.hidden = entries.some((entry) => !entry.hidden);
    emptyState.textContent = active.dataset.filter ? 'Aún no hay publicaciones de este tipo.' : 'Aún no hay publicaciones.';
  }

  filters.forEach((filter) => filter.addEventListener('click', () => {
    if (filter.getAttribute('aria-pressed') === 'true') return;
    const url = new URL(location.href);
    if (filter.dataset.filter) url.searchParams.set('tipo', filter.dataset.filter);
    else url.searchParams.delete('tipo');
    history.pushState(null, '', url);
    renderFilter();
  }));

  window.addEventListener('popstate', renderFilter);
  renderFilter();
}

const form = document.querySelector('#contact-form');

if (form) {
  const fields = [...form.querySelectorAll('.field input, .field textarea')];
  const submit = form.querySelector('button[type="submit"]');
  const errorSummary = document.querySelector('[data-submit-error]');
  const success = document.querySelector('#contact-status');
  const sendConsultation = consultationSender(form, 'institucional');
  submit.disabled = !form.dataset.endpoint;

  function fieldError(field) {
    const value = field.value.trim();
    if (field.required && !value) return 'Completa este campo.';
    if (field.type === 'email' && value && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      return 'Escribe un correo electrónico válido.';
    }
    return '';
  }

  function validateFields() {
    let firstInvalid;
    for (const field of fields) {
      const message = fieldError(field);
      const error = document.getElementById(field.getAttribute('aria-describedby'));
      field.setAttribute('aria-invalid', String(Boolean(message)));
      error.querySelector('[data-error-text]').textContent = message;
      error.hidden = !message;
      if (message) firstInvalid ??= field;
    }
    firstInvalid?.focus();
    return !firstInvalid;
  }

  function showError(message) {
    errorSummary.textContent = message;
    errorSummary.hidden = false;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    errorSummary.hidden = true;
    if (!validateFields()) return;

    const payload = Object.fromEntries(new FormData(form));
    if (payload.apodo) {
      showError('No se pudo enviar la consulta. Inténtalo de nuevo.');
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Enviando…';
    try {
      await sendConsultation(payload);
      form.reset();
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      showError('No se pudo enviar la consulta. Tus datos siguen en el formulario. Inténtalo de nuevo.');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Enviar consulta';
      if (!form.hidden) submit.focus({ preventScroll: true });
    }
  });
}
