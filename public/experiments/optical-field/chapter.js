import { createOpticalProgram } from './optics.js';
import { studyFragment } from './studies/material.js';

// The front and rear glass depths follow the same page position with different
// response times. Only the mineral reading pose keeps a quiet studio light moving.
function mountUndertow(canvas, room, createForwardFold) {
  const mineral = room.startsWith('mineral-');
  const folded = room === 'forward-fold';
  const section = canvas.closest('section');
  const motion = matchMedia('(min-width: 761px) and (prefers-reduced-motion: no-preference)');
  let gl, program, sculpture, resolution, passage, time;
  let near = false, unavailable = false, frame = 0, ambient = 0, previous = 0;
  let front = NaN, rear = NaN;

  function prepare() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: folded, depth: folded, powerPreference: 'low-power' });
    if (!gl) return false;
    if (folded) {
      sculpture = createForwardFold(gl);
      return true;
    }
    program = createOpticalProgram(gl, studyFragment('undertow', true, room));
    gl.useProgram(program);
    resolution = gl.getUniformLocation(program, 'resolution');
    passage = gl.getUniformLocation(program, 'passage');
    time = gl.getUniformLocation(program, 'time');
    gl.uniform1f(gl.getUniformLocation(program, 'plum'), room === 'plum' ? 1 : 0);
    return true;
  }

  function schedule() {
    clearTimeout(ambient);
    if (!frame && near && motion.matches && !document.hidden && !unavailable) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!program && !sculpture) {
      try { unavailable = !prepare(); }
      catch { unavailable = true; }
      if (unavailable) return;
    }
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(1440000 / Math.max(1, rect.width * rect.height)));
    const width = Math.max(1, Math.round(rect.width * scale)), height = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const position = Math.min(1, Math.max(0, (innerHeight - rect.top) / (innerHeight + rect.height)));
    if (!Number.isFinite(front)) front = rear = position;
    const dt = previous ? Math.min(.10, (now - previous) / 1000) : 1 / 60;
    previous = now;
    front += (position - front) * (1 - Math.exp(-11 * dt));
    rear += (front - rear) * (1 - Math.exp(-(folded ? 7 : 2.65) * dt));
    const settled = Math.abs(position - front) < .00012 && Math.abs(position - rear) < .00012;
    if (settled) front = rear = position;
    const reading = mineral && front > .42 && front < .62 && rect.bottom > 0 && rect.top < innerHeight;
    if (mineral) gl.uniform1f(time, now / 1000);
    if (mineral || folded) {
      const reveal = Math.min(1, Math.max(0, (rear - .40) / .105));
      section.style.setProperty('--reason-reveal', String(reveal * reveal * (3 - 2 * reveal)));
    }
    if (sculpture) {
      try { sculpture.draw(width, height, front, rear); }
      catch {
        unavailable = true;
        sculpture.dispose();
        sculpture = null;
        delete canvas.dataset.drawn;
        return;
      }
    }
    else {
      gl.uniform2f(resolution, width, height);
      gl.uniform2f(passage, front, rear);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    canvas.dataset.drawn = '';
    if (settled) {
      previous = 0;
      if (reading) ambient = setTimeout(schedule, 1000 / 30);
    } else schedule();
  }
  function visibility() {
    if (near && motion.matches && !document.hidden) return schedule();
    clearTimeout(ambient);
    cancelAnimationFrame(frame);
    frame = previous = 0;
    front = rear = NaN;
    if (!motion.matches) delete canvas.dataset.drawn;
  }
  function lost(event) {
    event.preventDefault();
    clearTimeout(ambient);
    cancelAnimationFrame(frame);
    frame = previous = 0;
    program = null;
    sculpture = null;
    unavailable = true;
    delete canvas.dataset.drawn;
  }
  function restored() {
    unavailable = false;
    front = rear = NaN;
    schedule();
  }

  const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; visibility(); }, { rootMargin: '35% 0px' });
  observer.observe(canvas);
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  motion.addEventListener('change', visibility);
  document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return () => {
    observer.disconnect(); resize.disconnect();
    motion.removeEventListener('change', visibility);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    clearTimeout(ambient);
    cancelAnimationFrame(frame);
    if (program) gl.deleteProgram(program);
    sculpture?.dispose();
    delete canvas.dataset.drawn;
  };
}

class UndertowArtwork extends HTMLElement {
  async connectedCallback() {
    const canvas = document.createElement('canvas');
    this.replaceChildren(canvas);
    const room = this.dataset.room;
    let archivedRenderer;
    if (room === 'forward-fold') {
      try { ({ createForwardFold: archivedRenderer } = await import('./archive/forward-fold.js')); }
      catch { return; } // The archived poster is already in the page.
      if (!this.isConnected || canvas.parentNode !== this) return;
    }
    this.stop = mountUndertow(canvas, room, archivedRenderer);
  }
  disconnectedCallback() { this.stop?.(); }
}
customElements.define('nudge-undertow', UndertowArtwork);
