// selector helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = false;
try { motionPaused = localStorage.motionPaused === 'true'; } catch {}

// theme and palette toggles
const palettes = ['terracotta', 'moss', 'lagoon', 'ink'];
const sysDark = matchMedia('(prefers-color-scheme: dark)');
let pi = 0, manual = null;
try { pi = Math.max(0, palettes.indexOf(localStorage.palette)); manual = localStorage.themeChoice || null; } catch {}
const applyLook = () => {
  root.dataset.palette = palettes[pi];
  if (manual) root.dataset.theme = manual; else delete root.dataset.theme;
  // show the sun while dark and the moon while light, so the icon names what a tap switches to
  $('#themeBtn use').setAttribute('href', (manual ? manual === 'dark' : sysDark.matches) ? '#i-sun' : '#i-moon');
};
// crossfade the whole page when the browser supports it
const swap = fn => (document.startViewTransition && !calm.matches) ? document.startViewTransition(fn) : fn();
applyLook();
sysDark.addEventListener('change', applyLook);
$('#hueBtn').onclick = () => {
  pi = (pi + 1) % palettes.length;
  try { localStorage.palette = palettes[pi]; } catch {}
  swap(applyLook);
  say(palettes[pi][0].toUpperCase() + palettes[pi].slice(1));
};
$('#themeBtn').onclick = () => {
  const isDark = manual ? manual === 'dark' : sysDark.matches;
  manual = isDark ? 'light' : 'dark';
  try { localStorage.themeChoice = manual; } catch {}
  swap(applyLook);
};

// wrap each letter in hero title for pointer interaction
const title = $('#title');
title.innerHTML = title.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(c => `<span class="l">${c}</span>`).join('')}</span>`).join(' ');
const letters = $$('.l', title);
letters.forEach((l, i) => l.style.setProperty('--i', i));

// hero title letters swell near the pointer and settle back with a spring
const stage = $('#stage');
let heroInView = false, parallaxX = 0, parallaxY = 0;
const REST_W = 650, REST_D = 100;
const lw = letters.map(() => REST_W), ld = letters.map(() => REST_D);
const vw = letters.map(() => 0), vd = letters.map(() => 0);
let spots = [], dirty = true, ready = false, cx = null, cy = 0, last = 0, looping = false;
// cache letter centers so the loop never forces layout
const measure = () => {
  spots = letters.map(l => { const r = l.getBoundingClientRect(); return {x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY}; });
  dirty = false;
};
const frame = now => {
  const dt = Math.min(.033, (now - last) / 1000 || .016);
  last = now;
  if (dirty) measure();
  const on = heroInView && !document.hidden && cx !== null && scrollY <= innerHeight;
  const mx = cx + scrollX, my = cy + scrollY;
  let moving = false;
  letters.forEach((l, i) => {
    let tw = REST_W, td = REST_D;
    if (on) {
      const k = Math.exp(-((mx - spots[i].x) ** 2 + (my - spots[i].y) ** 2) / 16200);
      tw += 350 * k; td += 40 * k;
    }
    vw[i] += ((tw - lw[i]) * 220 - vw[i] * 22) * dt;
    vd[i] += ((td - ld[i]) * 220 - vd[i] * 22) * dt;
    lw[i] += vw[i] * dt;
    ld[i] += vd[i] * dt;
    if (Math.abs(tw - lw[i]) + Math.abs(vw[i]) + Math.abs(td - ld[i]) + Math.abs(vd[i]) < .05) {
      lw[i] = tw; ld[i] = td; vw[i] = vd[i] = 0;
    } else moving = true;
    const weight = lw[i].toFixed(1), width = ld[i].toFixed(1);
    if (l.style.getPropertyValue('--w') !== weight) l.style.setProperty('--w', weight);
    if (l.style.getPropertyValue('--d') !== width) l.style.setProperty('--d', width);
  });
  const x = on ? cx / innerWidth - .5 : 0, y = on ? cy / innerHeight - .5 : 0;
  if (x !== parallaxX) stage.style.setProperty('--px', parallaxX = x);
  if (y !== parallaxY) stage.style.setProperty('--py', parallaxY = y);
  looping = moving;
  if (moving) requestAnimationFrame(frame);
};
const wake = () => { if (!looping && ready) { looping = true; last = performance.now(); requestAnimationFrame(frame); } };
addEventListener('pointermove', e => {
  if (!heroInView || calm.matches || motionPaused || e.pointerType === 'touch') return;
  cx = e.clientX; cy = e.clientY;
  wake();
}, {passive: true});
addEventListener('scroll', () => { if (heroInView && cx !== null) wake(); }, {passive: true});
addEventListener('resize', () => { dirty = true; });
if (document.fonts) document.fonts.addEventListener('loadingdone', () => { dirty = true; });
// wait for the intro pop animation so letter positions are real
letters[letters.length - 1].addEventListener('animationend', () => { ready = dirty = true; });
root.addEventListener('mouseleave', () => { cx = null; wake(); });

// polygon morph animation for hero shape
const N = 160, TAU = Math.PI * 2;
const prof = f => { const a = Array.from({length: N}, (_, i) => f(i / N * TAU)); const m = Math.max(...a); return a.map(r => r / m); };
const lobes = (n, a) => t => 1 + a * Math.cos(n * t);
const squircle = t => Math.pow(Math.abs(Math.cos(t)) ** 4 + Math.abs(Math.sin(t)) ** 4, -.25);
const shapes = [prof(lobes(9, .07)), prof(lobes(5, .13)), prof(squircle), prof(lobes(12, .05)), prof(lobes(3, .16)), prof(() => 1)];
const cs = Array.from({length: N}, (_, i) => Math.cos(i / N * TAU)), sn = Array.from({length: N}, (_, i) => Math.sin(i / N * TAU));
const cur = [...shapes[0]], vel = new Array(N).fill(0);
let si = 0, shapeFrame = 0, shapeTimer = 0;
const shapeEl = $('#shape');
const draw = () => { shapeEl.style.clipPath = `polygon(${cur.map((r, i) => `${(50 + 50 * r * cs[i]).toFixed(2)}% ${(50 + 50 * r * sn[i]).toFixed(2)}%`).join(',')})`; };
const step = () => {
  shapeFrame = 0;
  const tg = shapes[si]; let moving = false;
  for (let i = 0; i < N; i++) {
    vel[i] = (vel[i] + (tg[i] - cur[i]) * .09) * .8;
    cur[i] += vel[i];
    if (Math.abs(vel[i]) > .0004 || Math.abs(tg[i] - cur[i]) > .0004) moving = true;
  }
  draw();
  if (moving) shapeFrame = requestAnimationFrame(step);
};

function finishShape() {
  cancelAnimationFrame(shapeFrame);
  shapeFrame = 0;
  cur.splice(0, N, ...shapes[si]);
  vel.fill(0);
  draw();
}

function morph() {
  si = (si + 1) % shapes.length;
  if (calm.matches || motionPaused) finishShape();
  else if (!shapeFrame) shapeFrame = requestAnimationFrame(step);
}

function updateHeroMotion() {
  const visible = heroInView && !document.hidden;
  const animate = visible && !calm.matches && !motionPaused;
  stage.classList.toggle('motion-visible', animate);
  if (animate && !shapeTimer) shapeTimer = setInterval(morph, 4000);
  if (!animate) {
    clearInterval(shapeTimer);
    shapeTimer = 0;
    if (shapeFrame) finishShape();
  }
}

draw();
shapeEl.disabled = false;
shapeEl.onclick = morph;
new IntersectionObserver(([entry]) => {
  heroInView = entry.isIntersecting;
  updateHeroMotion();
}).observe(stage);
document.addEventListener('visibilitychange', updateHeroMotion);
calm.addEventListener('change', updateHeroMotion);

// scroll reveal animation
const rev = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } }), {threshold: .12});
$$('.rv').forEach(el => rev.observe(el));

// floating navigation bar indicator
const bar = $('#bar'), ind = $('#ind'), links = $$('#bar a');
const stops = [$('#top'), ...$$('section')];
let activeI = 0, lock = false;
const geo = () => ({x: links[activeI].offsetLeft, w: links[activeI].offsetWidth});
const place = () => {
  ind.getAnimations().forEach(a => a.cancel());
  const g = geo();
  ind.style.left = g.x + 'px'; ind.style.width = g.w + 'px';
};
function setActive(i) {
  if (i === activeI || i < 0) return;
  const old = activeI;
  const cs = getComputedStyle(ind);
  const from = {x: parseFloat(cs.left) || 0, w: parseFloat(cs.width) || 0};
  ind.getAnimations().forEach(a => a.cancel());
  bar.classList.add('snap');
  links[old].classList.remove('on'); links[i].classList.add('on'); activeI = i;
  const to = geo();
  links[i].classList.remove('on'); links[old].classList.add('on');
  void bar.offsetWidth;
  bar.classList.remove('snap');
  void bar.offsetWidth;
  links[old].classList.remove('on'); links[i].classList.add('on');
  links[old].removeAttribute('aria-current');
  links[i].setAttribute('aria-current', 'location');
  ind.style.left = to.x + 'px'; ind.style.width = to.w + 'px';
  if (!calm.matches) {
    const l = Math.min(from.x, to.x), r = Math.max(from.x + from.w, to.x + to.w);
    ind.animate([
      {left: from.x + 'px', width: from.w + 'px', easing: 'cubic-bezier(.2,0,0,1)'},
      {left: l + 'px', width: (r - l) + 'px', offset: .35, easing: 'cubic-bezier(.3,.7,.2,1)'},
      {left: to.x + 'px', width: to.w + 'px'}
    ], {duration: Math.min(560, 260 + Math.abs(i - old) * 60)});
  }
}
place();
let lastW = innerWidth, placeT;
addEventListener('resize', () => {
  if (innerWidth === lastW) return;
  lastW = innerWidth;
  clearTimeout(placeT);
  placeT = setTimeout(place, 350);
});
if (document.fonts) {
  document.fonts.ready.then(place);
  document.fonts.addEventListener('loadingdone', place);
}

// update active navigation link on scroll
const syncActive = () => {
  let i = 0;
  if (scrollY + innerHeight >= root.scrollHeight - 4) i = stops.length - 1;
  else stops.forEach((s, k) => { if (s.getBoundingClientRect().top <= innerHeight * .47) i = k; });
  setActive(i);
};
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !lock) setActive(stops.indexOf(e.target));
}), {rootMargin: '-45% 0px -50% 0px'});
stops.forEach(s => spy.observe(s));

// smooth scroll to position
let gid = 0, glideT0 = 0;
const glide = (y, instant) => {
  const from = scrollY, to = Math.max(0, Math.min(y, root.scrollHeight - innerHeight)), d = to - from, id = ++gid;
  if (!d || instant || calm.matches) {
    scrollTo({top: to, behavior: 'instant'});
    root.style.scrollBehavior = '';
    lock = false;
    return;
  }
  const dur = Math.min(1400, Math.max(600, Math.abs(d) * .3)), t0 = glideT0 = performance.now();
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  root.style.scrollBehavior = 'auto';
  const tick = now => {
    if (id !== gid) return;
    const k = Math.min(1, (now - t0) / dur);
    scrollTo({top: from + d * ease(k), behavior: 'instant'});
    if (k < 1) requestAnimationFrame(tick); else { root.style.scrollBehavior = ''; lock = false; }
  };
  requestAnimationFrame(tick);
};

// cancel smooth scroll on user input
const cancelGlide = e => {
  if (!lock) return;
  if (e.type === 'wheel' && performance.now() - glideT0 < 600) return;
  if (e.type === 'keydown' && !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) return;
  gid++; lock = false; root.style.scrollBehavior = '';
  syncActive();
};
['wheel', 'touchstart', 'keydown'].forEach(n => addEventListener(n, cancelGlide, {passive: true}));

// navigate to section by index
const go = (i, instant = false) => {
  const el = stops[i];
  lock = true;
  setActive(i);
  glide(i === 0 ? 0 : Math.round(el.getBoundingClientRect().top + scrollY) + 1, instant);
  try { history.replaceState(null, '', i === 0 ? location.pathname + location.search : '#' + el.id); } catch {}
};

// handle navigation click
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const a = e.target.closest('a[href^="#"]');
  const i = a ? stops.indexOf(document.getElementById(a.getAttribute('href').slice(1))) : -1;
  if (i < 0) return;
  e.preventDefault();
  const fromPointer = 'pointerType' in e ? Boolean(e.pointerType) : e.detail > 0;
  go(i, !fromPointer);
  if (!fromPointer) {
    const heading = stops[i].querySelector('h1, h2');
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
  }
});

// Single-character shortcuts only work while navigation has focus.
bar.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !['j', 'k'].includes(e.key)) return;
  const index = links.indexOf(e.target);
  const next = Math.max(0, Math.min(index + (e.key === 'j' ? 1 : -1), links.length - 1));
  e.preventDefault();
  links[next].focus({preventScroll: true});
  go(next, true);
});

// Cache document height; scrolling only updates the progress that has changed.
const prog = $('#wave .p');
let scrollRange = 0, lastProgress, wasBottom = false;
const upd = () => {
  const position = scrollY;
  const progress = scrollRange > 0 ? Math.min(1, Math.max(0, position / scrollRange)) : 0;
  if (progress !== lastProgress) {
    prog.style.strokeDashoffset = 1 - progress;
    if (lastProgress === undefined || (progress > .003) !== (lastProgress > .003)) {
      prog.style.opacity = progress > .003 ? 1 : 0;
    }
    lastProgress = progress;
  }
  const bottom = scrollRange > 0 && position >= scrollRange - 4;
  if (!lock && bottom !== wasBottom) { wasBottom = bottom; syncActive(); }
};
const resizeProgress = () => {
  scrollRange = root.scrollHeight - innerHeight;
  upd();
};
addEventListener('scroll', upd, {passive: true});
addEventListener('resize', resizeProgress);
if (window.ResizeObserver) new ResizeObserver(resizeProgress).observe(document.body);
resizeProgress();

// ripple effect on button click
addEventListener('pointerdown', e => {
  if (calm.matches || !e.isPrimary || e.button !== 0) return;
  const t = e.target.closest('.btn, .ib, .bar a, .tile, .card.lnk');
  if (!t) return;
  const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, d = document.createElement('span');
  d.className = 'rip';
  d.style.width = s + 'px';
  d.style.height = s + 'px';
  d.style.left = e.clientX - r.left - s / 2 + 'px';
  d.style.top = e.clientY - r.top - s / 2 + 'px';
  t.append(d);
  setTimeout(() => d.remove(), 700);
});

// copy email address to clipboard
const snack = $('#snack');
let snackT;
const say = m => { snack.textContent = m; snack.classList.add('show'); clearTimeout(snackT); snackT = setTimeout(() => snack.classList.remove('show'), 2200); };
$('#emailBtn').onclick = () => {
  const mail = ['danzcrackz', 'pm.me'].join('@');
  if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(mail).then(() => say('Email copied to clipboard')).catch(() => location.href = 'mailto:' + mail);
  else location.href = 'mailto:' + mail;
};

// Sonosphere playback and scrobbles
const SONOSPHERE = 'https://sonosphere.fm';
const MUSIC_USER = 'Dany0443';
const NOW_PLAYING = SONOSPHERE + '/api/user/nowplaying?name=' + MUSIC_USER;
const RECENT_TRACKS = SONOSPHERE + '/2.0/?method=user.getRecentTracks&user=' + MUSIC_USER + '&limit=1&format=json';
const MUSIC_CHECK_INTERVAL = 30000;
const HISTORY_CHECK_INTERVAL = 60000;
const music = $('#music'), disc = $('#fallback');
const cover = document.createElement('img');
cover.id = 'cover';
cover.alt = '';
cover.width = 104;
cover.height = 104;
cover.loading = 'lazy';
cover.decoding = 'async';
cover.hidden = true;
disc.before(cover);
const song = $('#song'), artist = $('#artist'), musicStatus = $('#status');
const musicProfile = song.href;
const setMusicStatus = status => {
  if (musicStatus.textContent !== status) musicStatus.textContent = status;
};
let hasMusicTrack = false, musicLoading = false, musicNear = false, musicInView = false, musicTimer;
let nextMusicCheck = 0, nextHistoryCheck = 0;

// show album cover or fallback icon
const showCover = url => {
  if (url && cover.getAttribute('src') !== url) cover.src = url;
  if (!url) cover.removeAttribute('src');
  cover.hidden = !url;
  disc.style.display = url ? 'none' : '';
};
cover.addEventListener('error', () => showCover(null));

function sonosphereUrl(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    // The recent-tracks response can contain plain HTTP URLs for Sonosphere.
    if (url.host === 'sonosphere.fm' && url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' && url.origin === SONOSPHERE && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function showMusicTrack(track, status, live = false) {
  hasMusicTrack = !!track;
  music.classList.remove('load');
  music.classList.toggle('on', live);
  setMusicStatus(status);
  song.textContent = track ? track.title || 'Unknown Track' : 'Nothing to show right now';
  song.href = sonosphereUrl(track?.url) || musicProfile;
  artist.textContent = track ? track.artist || 'Unknown Artist' : 'My profile has the full history';
  cover.alt = typeof track?.album === 'string' && track.album ? 'Album cover for ' + track.album : '';
  const imageUrl = sonosphereUrl(track?.imageUrl);
  showCover(imageUrl?.startsWith(SONOSPHERE + '/api/image/') ? imageUrl : null);
}

async function fetchMusicJson(url, signal) {
  const response = await fetch(url, {signal, credentials: 'omit', redirect: 'error'});
  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After');
    const retryAt = /^\d+$/.test(retryAfter) ? Date.now() + Number(retryAfter) * 1000 : Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) nextMusicCheck = Math.max(nextMusicCheck, retryAt);
  }
  if (!response.ok) throw new Error('Sonosphere returned ' + response.status);
  return response.json();
}

function scheduleMusicCheck() {
  clearTimeout(musicTimer);
  if (musicNear && !document.hidden && !musicLoading && !motionPaused) {
    musicTimer = setTimeout(loadMusic, Math.max(0, nextMusicCheck - Date.now()));
  }
}

async function loadMusic() {
  if (document.hidden || !musicNear || motionPaused) return;
  musicLoading = true;
  if (musicStatus.textContent === 'Sonosphere' || musicStatus.textContent === 'Music updates paused') {
    music.classList.add('load');
    setMusicStatus('Checking Sonosphere…');
  }
  nextMusicCheck = Date.now() + MUSIC_CHECK_INTERVAL;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const {nowPlaying} = await fetchMusicJson(NOW_PLAYING, ctl.signal);
    if (motionPaused) return;
    if (nowPlaying !== null) {
      if (typeof nowPlaying?.title !== 'string' || typeof nowPlaying.artist !== 'string') {
        throw new Error('Invalid now-playing response');
      }
      const [trackArtist, title] = [nowPlaying.artist, nowPlaying.title]
        .map(value => encodeURIComponent(value).replace(/%20/g, '+'));
      const url = trackArtist && title ? SONOSPHERE + '/music/' + trackArtist + '/_/' + title : null;
      showMusicTrack({...nowPlaying, url}, 'Listening now', true);
      nextHistoryCheck = 0;
      return;
    }

    if (document.hidden || Date.now() < nextHistoryCheck) return;
    const {recenttracks} = await fetchMusicJson(RECENT_TRACKS, ctl.signal);
    if (motionPaused) return;
    if (!Array.isArray(recenttracks?.track)) throw new Error('Invalid recent-tracks response');
    const scrobble = recenttracks.track.find(track => track?.date?.uts);
    if (scrobble) {
      const images = Array.isArray(scrobble.image) ? scrobble.image : [];
      const image = images.find(img => img?.size === 'large' && img['#text']) || images.find(img => img?.['#text']);
      showMusicTrack({
        title: scrobble.name,
        artist: scrobble.artist?.['#text'],
        album: scrobble.album?.['#text'],
        url: scrobble.url,
        imageUrl: image?.['#text']
      }, 'Recently played');
    } else {
      showMusicTrack(null, 'No recent plays');
    }
    nextHistoryCheck = Date.now() + HISTORY_CHECK_INTERVAL;
  } catch {
    if (motionPaused) return;
    nextHistoryCheck = 0;
    if (hasMusicTrack) {
      music.classList.remove('on');
      setMusicStatus('Recently played');
    } else {
      showMusicTrack(null, 'Sonosphere is offline');
    }
  } finally {
    clearTimeout(timer);
    musicLoading = false;
    scheduleMusicCheck();
  }
}
const updateMusicMotion = () => music.classList.toggle('motion-visible', musicInView && !document.hidden);
new IntersectionObserver(([entry]) => {
  musicInView = entry.isIntersecting;
  updateMusicMotion();
}).observe(music);
new IntersectionObserver(([entry]) => {
  musicNear = entry.isIntersecting;
  scheduleMusicCheck();
}, {rootMargin: '500px 0px'}).observe(music);

document.addEventListener('visibilitychange', () => {
  updateMusicMotion();
  scheduleMusicCheck();
});

const motionBtn = $('#motionBtn');
function applyMotionPause() {
  root.classList.toggle('motion-paused', motionPaused);
  motionBtn.setAttribute('aria-pressed', String(motionPaused));
  $('use', motionBtn).setAttribute('href', motionPaused ? '#i-play' : '#i-pause');
  if (motionPaused) {
    cx = null;
    wake();
    if (music.classList.contains('load') || musicStatus.textContent === 'Sonosphere') {
      music.classList.remove('load');
      setMusicStatus('Music updates paused');
    }
  }
  updateHeroMotion();
  scheduleMusicCheck();
}
applyMotionPause();
motionBtn.hidden = false;
motionBtn.onclick = () => {
  motionPaused = !motionPaused;
  try { localStorage.motionPaused = String(motionPaused); } catch {}
  applyMotionPause();
};
