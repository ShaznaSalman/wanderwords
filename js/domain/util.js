/* DOMAIN layer — small pure helpers, and the event bus.
   Lower layers announce what happened (Bus.emit) and the layers above react (Bus.on),
   so the domain never calls the screens and the screens never reach into storage. */
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
const pick = a => a[Math.floor(Math.random() * a.length)];
const today = () => new Date().toLocaleDateString('en-CA');
const Bus = (() => {
  const m = {};
  return {
    on(ev, f) { (m[ev] ||= []).push(f); return () => { m[ev] = m[ev].filter(x => x !== f) } },
    emit(ev, ...a) { for (const f of m[ev] || []) { try { f(...a) } catch (e) { console.warn(ev, e) } } }
  };
})();
