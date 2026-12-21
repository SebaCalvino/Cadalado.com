// 11. Modo difícil con cámaras cerca: trampas violetas, pinchos, Papá Noel encima y portazo final.
// Las grabaciones dif-frente y dif-elidi son la misma partida (cuadros sincronizados) desde dos ángulos.
const B = 60 / 140;
// cuadro inicial para que el cuadro `ev` caiga en `tau` segundos dentro de un clip de duración d y velocidad v
const en = (ev, tau, d, v) => { const [a, b] = Array.isArray(v) ? v : [v, v]; return Math.round(ev - 30 * (a * tau + (b - a) * tau * tau / (2 * d))); };
const T = (n) => +(n * B).toFixed(4);
module.exports = {
  dur: T(32), tema: 'godrest', bpm: 140, volMusica: 0.85,
  clips: [
    // 1. Elidiprimio tira un regalo trampa hacia atrás
    { t: 0, d: T(4), src: 'dif-elidi', f: 262, vel: 1.1, zoom: [1.18, 1.02] },
    // 2. círculo rojo, pinchos de hielo, los regalos vuelan (cámara lenta en el golpe)
    { t: T(4), d: T(4), src: 'dif-frente', f: en(1309, B, T(4), [1.4, 0.3]), vel: [1.4, 0.3], zoom: [1.0, 1.22], pulso: [T(5)] },
    // 3. trampa violeta y golpe en la primera calle
    { t: T(8), d: T(3), src: 'dif-frente', f: en(332, B, T(3), [1.25, 0.5]), vel: [1.25, 0.5], zoom: [1.04, 1.15], trans: 'barrido', pulso: [T(9)] },
    // 4. Papá Noel volando justo encima de Elidiprimio, que esquiva pinchos
    { t: T(11), d: T(4), src: 'dif-elidi', f: 1074, vel: 1.05, zoom: [1.05, 1.12], trans: 'zoom' },
    // 5. Frozen Square: racha de regalos y despegue
    { t: T(15), d: T(2), src: 'dif-frente', f: 898, vel: 1.3, zoom: 1.06, trans: 'corte' },
    // 6. Castle Hill: segundo golpe de pinchos
    { t: T(17), d: T(3), src: 'dif-frente', f: en(1491, B, T(3), [1.3, 0.4]), vel: [1.3, 0.4], zoom: [1.02, 1.2], trans: 'barrido', lado: -1, pulso: [T(18)] },
    // 7. Elidiprimio esquivando bloques de hielo que caen
    { t: T(20), d: T(2), src: 'dif-elidi', f: 1617, vel: 1.4, zoom: 1.06, trans: 'corte' },
    // 8. casi lo alcanza: el castillo a la vista
    { t: T(22), d: T(3), src: 'dif-cerca', f: 1768, vel: 1.4, zoom: [1.02, 1.12], trans: 'zoom' },
    // 9. se escapa: las puertas se cierran (portazo en el pulso 26)
    { t: T(25), d: T(3), src: 'dif-frente', f: en(1895, T(1), T(3), [1.5, 0.3]), vel: [1.5, 0.3], zoom: [1.0, 1.15], trans: 'flash', pulso: [T(26)] },
    // 10. puertas cerradas brillando (sin el globo de diálogo que aparece en el 1916)
    { t: T(28), d: T(4), src: 'dif-frente', f: 1900, vel: 0.22, zoom: [1.16, 1.0], trans: 'corte', sal: 'zoom', dsal: 0.25 },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: T(4) - 0.2, texto: 'HARD MODE', tam: 0.85, y: 3.5, ent: 'golpe', estilo: 'rojo' },
    { tipo: 'placa', t: T(28) + 0.15, d: T(4) - 0.15, texto: 'cadalado.com', tam: 0.3, y: -2.9, ent: 'pop', sonido: false },
  ],
  sacudidas: [[T(5), 1.2], [T(9), 0.9], [T(18), 1.1], [T(26), 1.5]],
  flashes: [],
  sfx: [{ t: T(26), tipo: 'portazo', v: 1.1 }, { t: T(22), tipo: 'riser', d: T(3) }, { t: T(26), tipo: 'corte' }],
};
