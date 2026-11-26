// En cadalado la sala de TRUKEADOS no es un Durable Object propio: corre adentro de las salas de cadalado
// (ver sala.js). Alcanza con que la clase base guarde ctx y env.
export class DurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
}
