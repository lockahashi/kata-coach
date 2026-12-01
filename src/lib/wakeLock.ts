/** Screen Wake Lock with automatic re-acquire when the app returns to the foreground. */
let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function request() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        sentinel = null;
      });
    }
  } catch {
    // Not allowed (e.g. low battery mode); practice still works.
  }
}

function onVisibility() {
  if (wanted && document.visibilityState === 'visible' && !sentinel) request();
}

export const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

export function acquireWakeLock() {
  wanted = true;
  document.addEventListener('visibilitychange', onVisibility);
  return request();
}

export function releaseWakeLock() {
  wanted = false;
  document.removeEventListener('visibilitychange', onVisibility);
  sentinel?.release().catch(() => {});
  sentinel = null;
}
