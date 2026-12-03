import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, SIZE, STEP, spawn, tick } from '../public/pista.js';

for (const level of levels) {
  test(level.name + ' se puede completar con los mismos controles del jugador', () => {
    const p = spawn();
    for(let i=0; i < 16000 && p.status==='running'; i++){
      const upcoming=level.objects.find(o=>o.x+o.w>p.x+4 && ['block','spike','gate'].includes(o.kind));
      let hold=false;
      if(p.mode==='ship'){
        const altitude=upcoming?.kind==='gate'?(upcoming.low+upcoming.high-SIZE)/2:110;
        hold=p.y+.22*p.vy<altitude;
      }else if(upcoming && upcoming.kind!=='gate'){
        const gap=upcoming.x-(p.x+SIZE);
        hold=gap>0 && gap<level.speed*.22;
      }
      tick(p,level,hold,false);
    }
    assert.equal(p.status,'won','obstáculo cerca de x='+Math.round(p.x));
  });
}
test('el primer pincho elimina al cubo si no salta',()=>{
  const p=spawn();
  for(let i=0;i<600 && p.status==='running';i++)tick(p,levels[0],false,false);
  assert.equal(p.status,'dead');
});
