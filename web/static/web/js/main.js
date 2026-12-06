import { initSky } from './sky.js';
import { initRipples } from './ripples.js';
import { initStage } from './stage.js';
import { initPlayer } from './player.js';

// ?logo=vintage|futurista también en la versión estática.
const logo = new URLSearchParams(location.search).get('logo');
if (logo === 'vintage' || logo === 'futurista') document.body.dataset.logo = logo;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ripples = initRipples(document.getElementById('ripples'), reducedMotion);
initSky(document.getElementById('sky'), ripples, reducedMotion);

const stage = initStage(document.getElementById('stage'));
initPlayer(document.getElementById('medianoche'), stage);

// Fundidos de entrada al llegar a cada parte del día.
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
}, { threshold: .2, rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
