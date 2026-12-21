// Muñeco de jengibre articulado sobre el trineo. Un solo modelo por sesión.
import * as T from '/comun/vendor/three.module.min.js';
import { cualAtajo } from './ruta.js';

export function crearGalleta(escena, carro) {
  const figura = new T.Group();
  const masa = new T.MeshLambertMaterial({ color: '#ce672c', emissive: '#68300c' });
  const glas = new T.MeshBasicMaterial({ color: '#fff9e0' });
  const negro = new T.MeshBasicMaterial({ color: '#2a0c18' });
  const rojo = new T.MeshBasicMaterial({ color: '#ed2442' });
  const forma = new T.SphereGeometry(1, 14, 10);
  function pieza(padre, material, x,y,z, a,b,c) {
    const m = new T.Mesh(forma, material);
    m.scale.set(a,b,c); m.position.set(x,y,z);
    padre.add(m);
    return m;
  }
  pieza(figura, masa, 0,0,0, .34,.47,.17);
  const cabeza = pieza(figura, masa, 0,.53,0, .51,.49,.18);
  pieza(figura, negro, 0,.37,.18, .14,.055,.02);
  for (const y of [-.18,0]) pieza(figura,glas,0,y,.17,.052,.052,.03);
  const brazos = [], piernas = [];
  for (const l of [-1,1]) {
    pieza(figura, negro, l*.18,.57,.178,.044,.073,.018);
    pieza(figura, negro, l*.18,.68,.18,.122,.026,.021).rotation.z = .44*l;
    pieza(figura, rojo, l*.31,.44,.15,.06,.04,.018);
    pieza(figura, rojo, l*.09,.19,.19,.118,.096,.05);
    for (const brazo of [true,false]) {
      const piv = new T.Group();
      piv.position.set(l*(brazo ? .21 : .15),brazo ? .06 : -.27,0);
      figura.add(piv);
      pieza(piv,masa,0,-.23,0,.156,.36,.136);
      pieza(piv,glas,0,-.36,0,.154,.043,.14);
      (brazo ? brazos : piernas).push(piv);
    }
  }
  const borde = new T.Mesh(new T.TorusGeometry(.43,.022,5,28),glas);
  borde.position.set(0,.53,.105); figura.add(borde);
  const marca = new T.Mesh(new T.RingGeometry(1.47,1.71,40),
    new T.MeshBasicMaterial({ color:'#ff3151', side:T.DoubleSide, transparent:true, depthWrite:false }));
  escena.scene.add(marca,figura);
  figura.visible = marca.visible = false;
  return function dibujar(est) {
    const g = est?.fase === 'juego' && est.galleta;
    figura.visible = !!g;
    marca.visible = g?.fase === 'aire' && cualAtajo(est.k.s) < 0;
    if (!g) return;
    const t = g.t, l = g.lado;
    const padre = g.fase === 'aire' ? escena.scene : carro;
    if (figura.parent !== padre) padre.add(figura);
    cabeza.rotation.z = .08 * Math.sin(16*t);
    brazos.forEach((b,i) => {
      b.rotation.z = (i?1:-1)*(1.75 + .75*Math.sin(17*t + i*3));
      piernas[i].rotation.z = (i?1:-1)*.56 + .44*Math.cos(t*14);
    });
    if (g.fase === 'aire') {
      const u = Math.min(1,t/g.duracion);
      const p = escena.rec.ruta.punto(g.desde*(1-u)+est.k.s*u, g.origen*(1-u)+g.carril*u);
      figura.position.set(p.x,1.55+3.2*Math.sin(Math.PI*u),p.z);
      figura.rotation.set(0,p.rumbo+Math.PI*2*u,.3*Math.sin(12*t));
      const centro = escena.rec.ruta.punto(est.k.s+4,g.carril);
      marca.rotation.x = -Math.PI/2;
      marca.position.set(centro.x,.095,centro.z);
      marca.material.opacity = .7+.3*Math.sin(t*14);
      figura.scale.setScalar(1.44-.46*u);
    } else {
      const u = g.fase === 'sale' ? t/.78 : 0;
      figura.position.set(l*(.79+u*5.4),1.53+.12*Math.sin(14*t)+3.7*Math.sin(u*3.2),.78+u*2);
      figura.rotation.set(u*8,-l*.46,l*(.25+u*8)+.21*Math.sin(t*11));
      figura.scale.setScalar(.86*(1-u*u));
    }
  };
}
