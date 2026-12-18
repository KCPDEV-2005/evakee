import { gsap } from 'gsap';

// Share the app clock with Lenis. Detach the scene entirely while offscreen.
export function renderWhileVisible(canvas, render) {
  let visible = false;
  let running = false;
  let disposed = false;
  const tick = () => render(performance.now());
  const sync = () => {
    const active = !disposed && visible && !document.hidden;
    if (active === running) return;
    running = active;
    if (running) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  };
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  return () => {
    disposed = true;
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    sync();
  };
}
