/* SERVICES layer — the browser's voices (text to speech) and little sound effects. */
/* ---------- speech ---------- */
let VOICES = [];
const loadVoices = () => { VOICES = 'speechSynthesis' in window ? speechSynthesis.getVoices() : [] };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = () => { loadVoices(); Bus.emit('voices') } }
const voicesFor = lang => VOICES.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
function voiceFor(lang) {
  const list = voicesFor(lang); const want = S.settings.voices[lang];
  return list.find(v => v.name === want) || list.find(v => /natural|online|google/i.test(v.name)) || list[0] || null;
}
// pitch tells the two people in a conversation apart; onend fires when the line has been said
function speak(lang, text, slow = false, pitch = 1, onend = null) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, ''));
  u.lang = LANG(lang).tts; const v = voiceFor(lang); if (v) u.voice = v;
  u.rate = slow ? 0.6 : S.settings.rate; u.pitch = pitch;
  if (onend) { u.onend = onend; u.onerror = onend }
  speechSynthesis.speak(u); return !!v;
}
const canListen = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

/* ---------- little sound effects ---------- */
let AC;
function sfx(kind) {
  if (!S.settings.sfx) return;
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, notes = { ok: [[660, 0], [990, .09]], no: [[220, 0], [180, .12]], stamp: [[90, 0]], done: [[523, 0], [659, .1], [784, .2], [1047, .3]], tap: [[880, 0]] }[kind] || [];
    for (const [f, d] of notes) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = kind === 'stamp' ? 'square' : kind === 'no' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(kind === 'stamp' ? .25 : .12, t + d + .01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + (kind === 'stamp' ? .18 : .22));
      o.connect(g).connect(AC.destination); o.start(t + d); o.stop(t + d + .3);
    }
  } catch (e) {}
}
