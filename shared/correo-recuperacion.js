const remitente = () => process.env.RECOVERY_MAIL_FROM?.trim();
const apiKey = () => process.env.RESEND_API_KEY?.trim();
export const correoRecuperacionHabilitado = () => !!(apiKey() && remitente());

export async function enviarCorreoRecuperacion(email, uso, token, minutos) {
  if (!correoRecuperacionHabilitado()) throw new Error('Correo de recuperación sin configurar');
  const verificar = uso === 'verificar';
  const accion = verificar ? 'Verificá tu correo' : 'Cambiá tu contraseña';
  const ruta = verificar ? '/entrar#verificar=' : '/entrar#restablecer=';
  const url = 'https://cadalado.com' + ruta + token;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey()}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      from: remitente(),
      to: [email],
      subject: `${accion} en Cadalado`,
      text: `${accion} con este enlace:\n\n${url}\n\nVence en ${minutos} minutos. Si no lo pediste, podés ignorar este correo.`,
    }),
  });
  if (!res.ok) throw new Error(`El proveedor de correo respondió ${res.status}`);
}
