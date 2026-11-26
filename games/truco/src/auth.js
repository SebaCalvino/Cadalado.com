// Cuentas: las de cadalado (no hay Supabase). El pedido ya trae la cuenta (sala.js la pone en env.perfiles
// antes de pasarle el mensaje a la sala), así que "verificar el token" es buscar ese perfil.
export async function verifyToken(env, token) {
  const p = token && env.perfiles?.get(token);
  return p ? { id: p.id } : null;
}

export async function getProfile(env, id) {
  for (const p of env.perfiles?.values() || []) if (p.id === id) return p;
  return env.perfilesSentados?.get(id) || null;
}

export const forgetProfile = () => {};
