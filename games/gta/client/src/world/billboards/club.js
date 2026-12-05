// Artwork from Cadalado's own game catalogue, shared with the portal.
export const AFICHES = [
  ['Battle Shmitz','royale-poster-chico.webp','EL COLECTIVO NO TE ESPERA'],
  ['Fall Pibes','carrera-poster-chico.webp','LA VEREDA NO ELIMINA. LA FINAL SÍ.'],
  ['Haxball','haxball-poster-chico.webp','ACÁ NO VALE ESTACIONAR EL ARCO'],
  ['Casino de Dobro','casino-poster-chico.webp','DOBRO DICE: UNA MÁS Y ME VOY'],
  ['Make it Meme','memes-poster-chico.webp','ESTE CARTEL TAMBIÉN ES UNA PLANTILLA'],
  ['Cada Lado Kombat','pelea-poster-chico.jpg','LAS PIÑAS SE REPARTEN EN LA ARENA'],
  ['La Picada','picada-poster-chico.jpg','EL SEMÁFORO NO ES LA LARGADA'],
  ['El basket del club','basket-poster-chico.jpg','BUSCAMOS TRIPLES. NO MULTAS.'],
  ['La Canchita','futbol-poster-chico.jpg','EL PARTIDO SIGUE EN EL CLUB'],
  ['Truco','truco-poster-chico.webp','QUIERO RETRUCO. Y ESTACIONAMIENTO.'],
  ['Ajedrez','ajedrez-poster-chico.webp','EL REY TAMBIÉN CRUZA POR LA SENDA'],
];
let cargando;
export function cargarAfiches() {
  return cargando ||= Promise.all(AFICHES.map(([nombre,archivo,frase]) => new Promise(resolve => {
    const imagen = new Image();
    const timer = setTimeout(() => resolve({nombre,frase,imagen:null}), 5000);
    imagen.onload = () => { clearTimeout(timer); resolve({nombre,frase,imagen}); };
    imagen.onerror = () => { clearTimeout(timer); resolve({nombre,frase,imagen:null}); };
    imagen.src = '/img/' + archivo;
  })));
}
export function dibujarAfiche(ctx,x,y,w,h,afiche) {
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle='#151713';ctx.fillRect(x,y,w,h);
  if(afiche.imagen){
    const im=afiche.imagen, area=h*.76, scale=Math.min(w/im.width,area/im.height);
    ctx.drawImage(im,x+(w-im.width*scale)/2,y+(area-im.height*scale)/2,im.width*scale,im.height*scale);
  }
  ctx.fillStyle='#c8f449';ctx.fillRect(x,y+h*.73,w,h*.27);
  ctx.fillStyle='#151713';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=`900 ${Math.max(10,Math.min(h*.095,w/(afiche.nombre.length*.6)))}px Arial`;
  ctx.fillText(afiche.nombre.toUpperCase(),x+w/2,y+h*.81,w*.94);
  ctx.font=`700 ${Math.max(7,Math.min(h*.035,w/(afiche.frase.length*.62)))}px Arial`;
  ctx.fillText(afiche.frase,x+w/2,y+h*.91,w*.94);
  ctx.restore();return {kind:'club',brand:afiche.nombre,rgb:[.56,.75,.17]};
}
