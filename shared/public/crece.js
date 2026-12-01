// Campo de texto que crece mientras escribís (hasta un tope) para leer todo el mensaje.
// Enter manda el formulario; Shift+Enter baja de renglón.
export function crecer(t, { max = 160 } = {}) {
  if (!t || t.dataset.crece) return t;
  t.dataset.crece = '1';
  const ajustar = () => { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = Math.min(max, t.scrollHeight) + 'px'; t.style.overflowY = t.scrollHeight > max ? 'auto' : 'hidden'; };
  t.addEventListener('input', ajustar);
  t.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); t.form?.requestSubmit(); }
  });
  t.form?.addEventListener('submit', () => setTimeout(ajustar, 0));
  requestAnimationFrame(ajustar);
  t.addEventListener('focus', ajustar);
  return t;
}
