export function consultationSender(form, origen) {
  let pending;
  let id;

  return async function sendConsultation(fields) {
    const endpoint = form.dataset.endpoint;
    if (!endpoint) throw new Error('Envío no habilitado');

    const payload = { origen, ...fields };
    const data = JSON.stringify(payload);
    if (data !== pending) {
      id = crypto.randomUUID();
      pending = data;
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, idEnvio: id }),
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    });
    if (!response.ok || (await response.json())?.success !== true) {
      throw new Error('Consulta no aceptada');
    }

    pending = undefined;
    window.dispatchEvent(new CustomEvent('consulta-enviada', { detail: { origen } }));
  };
}
