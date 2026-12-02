function normalizeRoute(route) {
  if (!route) return '/';
  const clean = String(route).split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean || '/';
}

/**
 * Reads build-time pre-rendered initial data safely during both SSR and initial hydration.
 * Returns null if no matching pre-rendered payload exists for the current pathname.
 */
export function getInitialData(expectedRoute) {
  if (typeof window === 'undefined') {
    const data = global.__R7_INITIAL_DATA__;
    if (!data) return null;
    if (expectedRoute && normalizeRoute(data.route) !== normalizeRoute(expectedRoute)) {
      return null;
    }
    return data;
  }

  try {
    const el = document.getElementById('__R7_INITIAL_DATA__');
    if (!el || !el.textContent) return null;
    const data = JSON.parse(el.textContent);
    const currentPath = normalizeRoute(window.location.pathname);
    if (normalizeRoute(data.route) !== currentPath) {
      return null;
    }
    if (expectedRoute && normalizeRoute(expectedRoute) !== currentPath) {
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
}
