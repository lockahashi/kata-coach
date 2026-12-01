import { useEffect, useState } from 'react';

/** Hash routes (#/kata/pinan-1) so the static build works on GitHub Pages without rewrites. */
export function useRoute(): string[] {
  const parse = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [parts, setParts] = useState(parse);
  useEffect(() => {
    const on = () => setParts(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export function go(path: string) {
  location.hash = path.startsWith('/') ? path : `/${path}`;
}

export function back(fallback = '/') {
  if (history.length > 1) history.back();
  else go(fallback);
}
