// 12. ¿Regalos o atajo? En la bifurcación (carteles GIFTS / ICICLE ALLEY) una partida va por la ruta larga
// juntando regalos (dif-cerca) y otra mete el atajo (nor-cerca). Misma cámara cerca, pantalla partida.
// Termina en los cuadros justo anteriores al primero para que el video empalme en loop.
const B = 60 / 132;
const en = (ev, tau, d, v) => { const [a, b] = Array.isArray(v) ? v : [v, v]; return Math.round(ev - 30 * (a * tau + (b - a) * tau * tau / (2 * d))); };
const T = (n) => +(n * B).toFixed(4);
const ARR = [0, 0, 1, 0.5], ABA = [0, 0.5, 1, 0.5];
module.exports = {
  dur: T(30), tema: 'deck', bpm: 132, volMusica: 0.85,
  clips: [
    // 1. llegando a la bifurcación, los dos carteles a la vista
    { t: 0, d: T(4), src: 'nor-cerca', f: 978, vel: [1.1, 0.55], zoom: [1.08, 1.35], centro: [0.5, [0.46, 0.36]] },
    // 2. pantalla partida: arriba la ruta de regalos, abajo el atajo
    { t: T(4), d: T(6), src: 'dif-cerca', f: 1024, vel: 1.1, rect: ARR, zoom: 1.12, centro: [0.5, 0.56], trans: 'barrido' },
    { t: T(4), d: T(6), src: 'nor-cerca', f: 1092, vel: 1.0, rect: ABA, zoom: 1.12, centro: [0.5, 0.56], trans: 'barrido', lado: -1 },
    // 3. repetición desde adelante: el golpe de pinchos en el atajo
    { t: T(10), d: T(3), src: 'nor-frente', f: en(1148, B, T(3), [1.3, 0.4]), vel: [1.3, 0.4], zoom: [1.04, 1.2], trans: 'zoom', pulso: [T(11)] },
    // 4. en la ruta larga: un regalo atrás de otro
    { t: T(13), d: T(3), src: 'dif-cerca', f: 1160, vel: 1.6, zoom: 1.06, trans: 'barrido' },
    // 5. otra vez lado a lado: el atajo sale a Castle Hill
    { t: T(16), d: T(4), src: 'dif-cerca', f: 1226, vel: 1.3, rect: ARR, zoom: 1.12, centro: [0.5, 0.56], trans: 'corte' },
    { t: T(16), d: T(4), src: 'nor-cerca', f: 1200, vel: 1.3, rect: ABA, zoom: 1.12, centro: [0.5, 0.56], trans: 'corte' },
    // 6. el del atajo lo alcanza... y choca
    { t: T(20), d: T(3), src: 'nor-cerca', f: en(1316, T(2), T(3), [1.3, 0.5]), vel: [1.3, 0.5], zoom: [1.02, 1.18], trans: 'zoom', pulso: [T(22)] },
    // 7. la ruta larga despega con los renos y sigue juntando
    { t: T(23), d: T(3), src: 'dif-cerca', f: 1578, vel: 1.25, zoom: 1.06, trans: 'barrido', lado: -1 },
    // 8. vuelta a la bifurcación (empalma con el primer cuadro)
    { t: T(26), d: T(4), src: 'nor-cerca', f: Math.round(978 - 30 * T(4)), vel: 1, zoom: 1.0, trans: 'flash' },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: T(4) - 0.2, texto: 'GIFTS OR\nSHORTCUT?', tam: 0.6, y: 3.8, ent: 'golpe', estilo: 'oro' },
    { tipo: 'placa', t: T(26) + 0.2, d: T(4) - 0.3, texto: 'cadalado.com', tam: 0.3, y: -2.9, ent: 'pop', sonido: false },
  ],
  sacudidas: [[T(11), 1.0], [T(22), 0.9]],
  flashes: [],
  sfx: [],
};
