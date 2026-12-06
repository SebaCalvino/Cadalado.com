// Reporter de `npm test` que controla que no se pierdan tests en el camino.
//
// `node --test` corre cada archivo en su propio proceso y el proceso de afuera junta lo que cada uno reporta.
// Si un proceso se corta antes de mandar todo (pasaba con --test-force-exit: salía con parte de la salida
// todavía en cola), los tests que faltan no aparecen ni como fallados: el total simplemente da menos.
//
// Cada archivo, al terminar, manda su propio resumen con cuántos tests corrió. Acá se compara eso con los
// tests que llegaron de verdad, archivo por archivo, y se revisa que hayan contestado todos los archivos
// pedidos. Si algo no coincide, `npm test` falla. No hay un número fijo que actualizar al sumar tests.
import { globSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const rel = (f) => relative(process.cwd(), f);

export default async function* conteo(source) {
  // Con --test-force-exit el proceso de afuera también sale apurado y este control ni llega a correr.
  if (process.execArgv.includes('--test-force-exit')) {
    process.exitCode = 1;
    yield '✖ conteo de tests: no usar --test-force-exit (corta procesos con la salida a medio mandar y se pierden tests)\n';
  }
  const llegaron = new Map(); // archivo -> tests recibidos
  const resumen = new Map(); // archivo -> counts del propio archivo
  let total = null;

  for await (const { type, data } of source) {
    if ((type === 'test:pass' || type === 'test:fail') && data.file && data.details?.type !== 'suite') {
      llegaron.set(data.file, (llegaron.get(data.file) || 0) + 1);
    } else if (type === 'test:summary') {
      if (data.file) resumen.set(data.file, data.counts);
      else total = data.counts;
    }
  }

  const problemas = [];
  // En Windows, npm deja los patrones con * sin expandir. Node sí los expande al ejecutar los tests.
  const patrones = process.argv.slice(2).filter((a) => /\.[cm]?[jt]s$/.test(a));
  const pedidos = patrones.flatMap((a) => /[*?]/.test(a) ? globSync(a) : [a]).map((a) => resolve(a));
  const sinCoincidencias = patrones.filter((a) => /[*?]/.test(a) && globSync(a).length === 0);
  for (const patron of sinCoincidencias) problemas.push(`${patron}: no coincide con ningún archivo de tests`);
  for (const f of pedidos) if (!resumen.has(f)) problemas.push(`${rel(f)}: no mandó su resumen (el proceso se cortó antes de terminar)`);
  for (const [f, counts] of resumen) {
    const n = llegaron.get(f) || 0;
    if (n !== counts.tests) problemas.push(`${rel(f)}: el archivo corrió ${counts.tests} tests pero llegaron ${n}`);
  }
  const suma = [...resumen.values()].reduce((s, c) => s + c.tests, 0);
  if (total && total.tests !== suma) problemas.push(`el total dice ${total.tests} tests y los archivos suman ${suma}`);

  if (problemas.length) {
    process.exitCode = 1;
    yield `\n✖ conteo de tests: no coincide\n${problemas.map((p) => `  - ${p}\n`).join('')}`;
  } else {
    yield `\n✔ conteo de tests: ${suma} en ${resumen.size} archivos, llegaron todos\n`;
  }
}
