// Partida terminada, en cadalado: fichas (premiar), torneo de truco (anotarTruco), historial del perfil
// (registrarPartida) y un ELO propio del truco guardado en el almacén. Los ids de cuenta son 'u:<id de cadalado>'
// o 'g:<pid>' para los invitados (ver sala.js).
import { ELO_START } from '../public/js/config.js';
import { eloDeltas } from '../public/js/elo.js';
import { team } from '../public/js/engine.js';
import { getStore } from '../../../shared/store.js';
import { registrarPartida } from '../../../shared/cuenta.js';
import { anotarTruco } from '../../../shared/ranking-truco.js';
import { premiar } from '../../../shared/premios.js';

const ELO_KEY = 'elo-truco'; // (no 'truco:…': esas claves van al objeto de cada sala)
export const cuentaDe = (id) => (String(id).startsWith('u:') ? String(id).slice(2) : null);
export const pidDe = (id) => (String(id).startsWith('g:') ? String(id).slice(2) : null);

export async function eloDe(id) {
  try {
    return JSON.parse((await getStore().hget(ELO_KEY, id)) || '{}');
  } catch {
    return {};
  }
}

export async function recordMatch(env, meta, log, game) {
  const winner = game.winner;
  const seats = meta.seats.map((s, seat) => ({ ...s, seat }));
  const humans = seats.filter((s) => s.uid);
  if (!humans.length) return null;
  const perfiles = await Promise.all(humans.map((s) => eloDe(s.uid)));
  const players = humans.map((s, i) => ({
    id: s.uid,
    seat: s.seat,
    team: team(s.seat),
    won: team(s.seat) === winner,
    elo_before: perfiles[i][`elo_${meta.mode}`] ?? ELO_START,
    games: perfiles[i][`games_${meta.mode}`] ?? 0,
  }));
  const rivals = seats.filter((s) => s.disguised).map((s) => ({ team: team(s.seat), elo: s.elo ?? ELO_START, games: 999 }));
  // solo personas cuentan como ELO de verdad si hay alguien del otro lado (o rivales de la partida rápida)
  const rated = !!meta.rated && (players.some((p) => p.team === 0) && players.some((p) => p.team === 1) || rivals.length > 0);
  const deltas = rated ? eloDeltas([...players.map((p) => ({ team: p.team, elo: p.elo_before, games: p.games })), ...rivals], winner).slice(0, players.length) : players.map(() => 0);
  const store = getStore();
  const out = [];
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const s = humans[i];
    const uid = cuentaDe(p.id);
    const resultado = winner == null ? 'tablas' : p.won ? 'victoria' : 'derrota';
    const coins = await premiar(pidDe(p.id), uid, resultado).catch(() => 0);
    if (rated) {
      const e = { ...perfiles[i], [`elo_${meta.mode}`]: p.elo_before + deltas[i], [`games_${meta.mode}`]: p.games + 1 };
      await store.hset(ELO_KEY, p.id, JSON.stringify(e)).catch(() => null);
    }
    if (uid) {
      const contraPersonas = seats.some((x) => x.uid && !x.disguised && team(x.seat) !== p.team);
      if (winner != null) await anotarTruco(uid, s.name, { gano: p.won, contraPersonas }).catch(() => null);
      await registrarPartida(uid, {
        juego: 'truco',
        sala: meta.code,
        url: `/truco/sala/${meta.code}`,
        resultado,
        detalle: `${meta.mode} a ${meta.target}`,
        marcador: `${game.score[p.team]} a ${game.score[1 - p.team]}`,
        companeros: seats.filter((x) => x.seat !== p.seat && team(x.seat) === p.team).map((x) => x.name),
        rivales: seats.filter((x) => team(x.seat) !== p.team).map((x) => x.name),
      }).catch(() => null);
    }
    out.push({ seat: p.seat, eloBefore: rated ? p.elo_before : null, eloDelta: deltas[i], coins, milestone: 0 });
  }
  return { id: null, rated, capped: false, players: out };
}

// el cartel de la mesa muestra las últimas partidas: en cadalado no se muestran
export async function recentMatches() {
  return [];
}
