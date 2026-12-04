import test from 'node:test';
import assert from 'node:assert/strict';
import { bannerDePerfil, fondoBanner } from '../public/banners.js';

test('el banner por defecto es la portada que subiste, si tenés', () => {
  assert.equal(bannerDePerfil({ banner: '', portada: 3, fondo: 'noche' }), 'portada');
  assert.equal(bannerDePerfil({ banner: '', portada: 0, fondo: 'noche' }), 'noche');
  assert.equal(bannerDePerfil({ banner: 'oro', portada: 3, fondo: 'noche' }), 'oro');
  assert.equal(bannerDePerfil({}), 'lima');
  assert.match(fondoBanner({ banner: 'portada', usuario: 'seba', portada: 3 }), /tipo=portada&v=3/);
});
