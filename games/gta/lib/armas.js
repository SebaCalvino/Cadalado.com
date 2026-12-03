// Armas: las comparten el servidor (daño, alcance, cadencia, munición) y el cliente (modelo y efectos).
// cadencia: ms entre golpes o tiros. municion: cuántas balas trae una caja en la armería.
export const ARMAS = {
  punos: { nombre: 'Puños', tecla: 1, tipo: 'cuerpo', dano: 14, alcance: 2.1, cadencia: 450, precio: 0 },
  bate: { nombre: 'Bate', tecla: 2, tipo: 'cuerpo', dano: 34, alcance: 2.5, cadencia: 650, precio: 350 },
  pistola: { nombre: 'Pistola', tecla: 3, tipo: 'bala', dano: 28, alcance: 60, cadencia: 320, precio: 900, municion: 36, precioBalas: 150, ruido: 30 },
  escopeta: { nombre: 'Escopeta', tecla: 4, tipo: 'bala', dano: 16, perdigones: 6, abre: .09, alcance: 24, cadencia: 900, precio: 2200, municion: 16, precioBalas: 250, ruido: 40 },
  uzi: { nombre: 'Uzi', tecla: 5, tipo: 'bala', dano: 14, alcance: 45, cadencia: 85, auto: true, abre: .035, precio: 3000, municion: 120, precioBalas: 300, ruido: 35 },
  rifle: { nombre: 'Rifle', tecla: 6, tipo: 'bala', dano: 30, alcance: 95, cadencia: 130, auto: true, abre: .015, precio: 5200, municion: 90, precioBalas: 400, ruido: 45 },
  granada: { nombre: 'Granadas', tecla: 7, tipo: 'lanzar', dano: 140, radio: 7, alcance: 30, cadencia: 900, precio: 450, municion: 3, precioBalas: 450, ruido: 60 },
};
export const ORDEN_ARMAS = Object.keys(ARMAS);
export const BLINDAJE = { precio: 800 };
export const VIDA_MAX = 100;
export const CHALECO_MAX = 100;
