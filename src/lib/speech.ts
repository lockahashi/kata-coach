/**
 * Thin wrapper over speechSynthesis.
 * iOS rules: the first speak() must happen inside a user gesture, and queued utterances
 * pile up, so every speak() cancels whatever is queued first. iOS also sometimes never fires
 * `onend`, so each utterance resolves on a fallback timer as well.
 */
let voice: SpeechSynthesisVoice | null = null;
let unlocked = false;

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  voice =
    voices.find((v) => v.lang === 'en-US' && v.localService && /samantha|alex|aaron/i.test(v.name)) ||
    voices.find((v) => v.lang === 'en-US' && v.localService) ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang.startsWith('en')) ||
    null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Call from a tap handler before any automatic speech. */
export function unlockSpeech() {
  if (!speechSupported || unlocked) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
  unlocked = true;
}

export function cancelSpeech() {
  if (speechSupported) speechSynthesis.cancel();
}

let current = 0;

/** Speaks text; resolves when finished, cancelled, or after a length-based fallback. */
export function speak(text: string, rate = 1): Promise<void> {
  if (!speechSupported || !text.trim()) return Promise.resolve();
  const id = ++current;
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const u = new SpeechSynthesisUtterance(text);
    if (!voice) pickVoice();
    if (voice) u.voice = voice;
    u.lang = 'en-US';
    u.rate = rate;
    u.onend = finish;
    u.onerror = finish;
    // Roughly 2.6 words/second at rate 1, plus slack.
    const words = text.split(/\s+/).length;
    const timer = setTimeout(finish, ((words / 2.6) * 1000) / rate + 2500);
    // Safari sometimes drops a speak() issued in the same tick as cancel().
    setTimeout(() => {
      if (id === current) speechSynthesis.speak(u);
      else finish();
    }, 30);
  });
}

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty'
];

export function countWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}
