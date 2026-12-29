import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Yeni açılan sayfa en üstten başlar. Geri/ileri gidince eski yeri tarayıcı kendisi bulur. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();

  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, type]);

  return null;
}
