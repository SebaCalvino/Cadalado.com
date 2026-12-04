// Banners de perfil (como las placas de nombre del Among Us o del Overwatch): se eligen en el perfil y se ven
// detrás de cada jugador en las salas de los juegos, antes de la partida. Puro CSS (no pesan nada).
// "portada" usa la imagen de portada que subiste a tu perfil.
import { avatarSvg, lookDeJugador } from './avatar.js';
import { urlFoto } from './foto.js';

export const BANNERS = {
  lima: { nombre: 'Lima', css: 'radial-gradient(circle at 20% 120%, #c5f04a88, transparent 55%), radial-gradient(circle at 90% -20%, #8fb52a66, transparent 50%), linear-gradient(135deg, #1d2614, #121510)' },
  noche: { nombre: 'Noche', css: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1.5px 1.5px at 70% 20%, #fff, transparent), radial-gradient(1px 1px at 45% 60%, #fffc, transparent), radial-gradient(1.5px 1.5px at 85% 70%, #fff, transparent), radial-gradient(1px 1px at 10% 80%, #fffa, transparent), linear-gradient(180deg, #0b1230, #1b2a5a)' },
  atardecer: { nombre: 'Atardecer', css: 'radial-gradient(circle at 50% 110%, #ffd27a, transparent 45%), linear-gradient(180deg, #2b1840 0%, #b8466a 55%, #ff9a5a 100%)' },
  cancha: { nombre: 'Cancha', css: 'linear-gradient(90deg, transparent 49.4%, #ffffff55 49.5% 50.5%, transparent 50.6%), radial-gradient(circle at 50% 50%, transparent 17%, #ffffff55 17.5% 19%, transparent 19.5%), repeating-linear-gradient(90deg, #4f7a3a 0 34px, #5c8a44 34px 68px)' },
  casino: { nombre: 'Casino', css: 'radial-gradient(circle at 50% -10%, #f2c94c88, transparent 50%), repeating-linear-gradient(45deg, #ffffff08 0 2px, transparent 2px 14px), linear-gradient(180deg, #3a0a12, #14060a)' },
  oceano: { nombre: 'Océano', css: 'radial-gradient(ellipse at 30% 120%, #7ff3e855, transparent 50%), repeating-radial-gradient(circle at 80% 140%, transparent 0 18px, #ffffff10 18px 20px), linear-gradient(180deg, #0f5c74, #082436)' },
  fuego: { nombre: 'Fuego', css: 'radial-gradient(circle at 50% 120%, #ffd04a, transparent 40%), radial-gradient(circle at 20% 110%, #ff6b2b, transparent 45%), radial-gradient(circle at 85% 115%, #ff3b2b, transparent 40%), linear-gradient(180deg, #1c0806, #6b1408)' },
  violeta: { nombre: 'Violeta', css: 'radial-gradient(circle at 80% 20%, #ff4fa388, transparent 45%), radial-gradient(circle at 10% 90%, #7aa2ff66, transparent 45%), linear-gradient(135deg, #24104a, #3d1670)' },
  galaxia: { nombre: 'Galaxia', css: 'radial-gradient(1.5px 1.5px at 15% 25%, #fff, transparent), radial-gradient(1px 1px at 35% 70%, #fff, transparent), radial-gradient(2px 2px at 62% 32%, #fff, transparent), radial-gradient(1px 1px at 78% 80%, #fff, transparent), radial-gradient(1.5px 1.5px at 92% 18%, #fff, transparent), radial-gradient(ellipse at 70% 50%, #ff4fd866, transparent 50%), radial-gradient(ellipse at 25% 60%, #4f7bff66, transparent 50%), linear-gradient(135deg, #090418, #1c0b3a)' },
  arcoiris: { nombre: 'Arcoíris', css: 'linear-gradient(180deg, #00000033, #00000055), repeating-linear-gradient(115deg, #ff3b5c 0 22px, #ff9a2a 22px 44px, #ffe03a 44px 66px, #5ae07a 66px 88px, #3fa9ff 88px 110px, #8a5bff 110px 132px)' },
  oro: { nombre: 'Oro', css: 'linear-gradient(105deg, transparent 35%, #fff8d888 45%, transparent 55%), repeating-linear-gradient(90deg, #00000010 0 3px, transparent 3px 7px), linear-gradient(135deg, #8a5a12, #f2c94c 45%, #b9821c 70%, #ffe08a)' },
  neon: { nombre: 'Neón', css: 'linear-gradient(90deg, transparent 0 8%, #ff2bd6 8% 9%, transparent 9% 88%, #2bf3ff 88% 89%, transparent 89%), repeating-linear-gradient(0deg, #ffffff08 0 1px, transparent 1px 12px), radial-gradient(ellipse at 50% 120%, #ff2bd655, transparent 60%), linear-gradient(180deg, #0a0614, #1a0a2c)' },
  camuflaje: { nombre: 'Camuflaje', css: 'radial-gradient(ellipse 30px 18px at 15% 30%, #2f3b21 98%, transparent), radial-gradient(ellipse 40px 22px at 55% 70%, #2f3b21 98%, transparent), radial-gradient(ellipse 26px 20px at 85% 25%, #6b5a3a 98%, transparent), radial-gradient(ellipse 36px 16px at 35% 80%, #6b5a3a 98%, transparent), radial-gradient(ellipse 22px 14px at 72% 40%, #1d2416 98%, transparent), linear-gradient(#55663a, #55663a)' },
  hielo: { nombre: 'Hielo', css: 'linear-gradient(120deg, transparent 40%, #ffffff55 41%, transparent 42%), linear-gradient(60deg, transparent 62%, #ffffff44 63%, transparent 64%), linear-gradient(160deg, transparent 75%, #ffffff44 76%, transparent 77%), radial-gradient(circle at 80% 20%, #ffffffaa, transparent 30%), linear-gradient(135deg, #8fd8ff, #3a7fc4 60%, #1d3f78)' },
  lava: { nombre: 'Lava', css: 'radial-gradient(ellipse 50px 20px at 20% 70%, #ffb32b, transparent 70%), radial-gradient(ellipse 70px 24px at 70% 40%, #ff5a1f, transparent 70%), radial-gradient(ellipse 40px 18px at 90% 85%, #ffd04a, transparent 70%), linear-gradient(135deg, #1a0503, #3d0a06)' },
  retro: { nombre: 'Retro', css: 'linear-gradient(transparent 60%, #ff2bd655 60% 61%, transparent 61% 70%, #ff2bd644 70% 71%, transparent 71% 82%, #ff2bd633 82% 83%, transparent 83%), radial-gradient(circle at 50% 62%, #ffd04a 0 18%, #ff5a8a 19% 24%, transparent 25%), linear-gradient(180deg, #1a0838, #5a1670 55%, #10041f 60%)' },
  damero: { nombre: 'Damero', css: 'conic-gradient(#f4f1ea 25%, #141413 0 50%, #f4f1ea 0 75%, #141413 0) 0 0 / 24px 24px' },
  hackeo: { nombre: 'Hackeo', css: 'repeating-linear-gradient(0deg, #00000055 0 1px, transparent 1px 3px), linear-gradient(90deg, transparent 0 20%, #ff2a3a33 20% 22%, transparent 22% 60%, #2bf3ff22 60% 61%, transparent 61%), repeating-linear-gradient(90deg, #ff2a3a18 0 2px, transparent 2px 9px), linear-gradient(135deg, #0d0203, #4a070c)' },
  caramelo: { nombre: 'Caramelo', css: 'repeating-linear-gradient(135deg, #ff4fa3 0 16px, #fff 16px 32px, #7aa2ff 32px 48px, #fff 48px 64px)' },
  bosque: { nombre: 'Bosque', css: 'linear-gradient(180deg, transparent 55%, #0b1a0e 55%), conic-gradient(from 150deg at 15% 30%, transparent 0 60deg, #1f4a26 0 80deg, transparent 0), conic-gradient(from 150deg at 45% 25%, transparent 0 60deg, #23552b 0 80deg, transparent 0), conic-gradient(from 150deg at 78% 32%, transparent 0 60deg, #1f4a26 0 80deg, transparent 0), linear-gradient(180deg, #ffb36b, #5a8acb)' },
};
export const IDS_BANNER = Object.keys(BANNERS);
// El banner que se ve de un perfil: el elegido; si eligió "igual que tu perfil", la portada que subió (si tiene) o el fondo.
export const bannerDePerfil = (p = {}) => p.banner || (p.portada ? 'portada' : p.fondo) || 'lima';

// Estilos compartidos para las tarjetas de jugador en los juegos (se agregan una sola vez)
function estilos() {
  if (typeof document === 'undefined' || document.getElementById('jb-estilos')) return;
  const st = document.createElement('style');
  st.id = 'jb-estilos';
  st.textContent = `.jb-av{display:inline-block;width:30px;height:30px;border-radius:50%;overflow:hidden;flex:none;background:rgba(255,255,255,.12)}
.jb-av svg,.jb-av img{width:100%;height:100%;display:block;object-fit:cover}
.con-banner{color:#fff!important;text-shadow:0 1px 3px rgba(0,0,0,.95);border-color:rgba(255,255,255,.3)!important}
.con-banner small{color:#f4f4f4!important}
.con-banner .jb-av{box-shadow:0 0 0 2px rgba(255,255,255,.85)}`;
  document.head.append(st);
}

// El fondo CSS del banner de un jugador (de la sala o de un perfil). Con una sombra a la izquierda para que se lea el nombre.
export function fondoBanner(j = {}, { sombra = true } = {}) {
  const tapa = sombra ? 'linear-gradient(90deg, rgba(8,10,8,.55), rgba(8,10,8,.12) 55%, transparent), ' : '';
  if (j.banner === 'portada' && j.usuario && j.portada) return `${tapa}url("/api/club/perfil/imagen?usuario=${encodeURIComponent(j.usuario)}&tipo=portada&v=${j.portada}") center / cover`;
  const b = BANNERS[j.banner];
  return b ? `${tapa}${b.css}` : '';
}
// style="..." listo para poner en la tarjeta del jugador (vacío si no tiene banner)
export const estiloBanner = (j, opciones) => { estilos(); const f = fondoBanner(j, opciones); return f ? `background:${f.replace(/"/g, "'")};background-size:cover;` : ''; };

// El avatar de un jugador en un juego: su foto de perfil si tiene, y si no, la cara de su skin.
export function avatarJugador(j = {}, id, color) {
  estilos();
  if (j.usuario && j.foto) return `<img class="av-foto" src="${urlFoto(j.usuario, j.foto)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`;
  return avatarSvg(lookDeJugador(j, id ?? j.id, color));
}
