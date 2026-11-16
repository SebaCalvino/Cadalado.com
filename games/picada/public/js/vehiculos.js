// La Carrera de Elidiprimio: los vehículos que se pueden elegir. Todos andan igual (es solo cómo se ven).
// frente: hacia dónde mira el modelo de Meshy; asiento: dónde va sentado el piloto [x, y, z] (en metros,
// con el vehículo ya escalado a su largo); largo: cuánto mide de punta a punta.
export const VEHICULOS = [
  { id: 'clasico', nombre: 'Kart del club', modelo: null },
  { id: 'kart', nombre: 'Kart rojo', modelo: 'auto-kart', frente: '-x', largo: 2.5, asiento: [0, 0.05, 0.25], piloto: 0.82 },
  { id: 'mc', nombre: 'Kart de las papas', modelo: 'auto-mc', frente: '-x', largo: 2.6, asiento: [0, 0.02, 0.3], piloto: 0.82 },
  { id: 'banana', nombre: 'La Banana', modelo: 'auto-banana', frente: '-x', largo: 2.7, asiento: [0, 0.32, 0.25], piloto: 0.8 },
  { id: 'chocador', nombre: 'Autito chocador', modelo: 'auto-chocador', frente: '-x', largo: 2.6, asiento: [0, 0.32, 0.25], piloto: 0.8 },
  { id: 'cozy', nombre: 'El Cochecito', modelo: 'auto-cozy', frente: '-x', largo: 2.0, asiento: [0, 0.38, 0.2], piloto: 0.8 },
  { id: 'caramelo', nombre: 'Cohete de caramelo', modelo: 'auto-caramelo', frente: '-x', largo: 2.9, asiento: [0, 0.42, 0.1], piloto: 0.78 },
  { id: 'silla', nombre: 'Silla del comedor', modelo: 'auto-silla', frente: '+z', largo: 2.2, asiento: [0, 0.7, 0.05], piloto: 0.78 },
  { id: 'volquete', nombre: 'El Volquete', modelo: 'auto-volquete', frente: '-x', largo: 2.2, asiento: [0, 1.2, 0.1], piloto: 0.8 },
  { id: 'caja', nombre: 'Caja de cartón', modelo: 'auto-caja', frente: '-x', largo: 2.2, asiento: [0, 0.25, 0.05], piloto: 0.8 },
];
export const POR_ID_VEHICULO = Object.fromEntries(VEHICULOS.map((v) => [v.id, v]));
// el de cada bot sale de su número (así todos los ven igual)
export const vehiculoBot = (i, semilla = 0) => VEHICULOS[1 + ((i * 7 + (semilla % 97)) % (VEHICULOS.length - 1))].id;
