const BLOCKED = 'script, iframe, object, embed, form, link, meta, base, style, svg, math';

/** Başkasından gelen bir .md dosyasındaki gizli kod önizlemede ve indirilen HTML'de çalışmasın */
export function sanitizeHtml(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const element of body.querySelectorAll(BLOCKED)) element.remove();
  for (const element of body.querySelectorAll('*')) {
    for (const { name, value } of [...element.attributes]) {
      const isScript = /^(href|src|action|formaction|xlink:href)$/i.test(name) && !/^(https?:|mailto:|tel:|#|\/|\.|data:image\/|[^:]*$)/i.test(value.trim());
      if (/^on/i.test(name) || name === 'srcdoc' || isScript) element.removeAttribute(name);
    }
  }
  return body.innerHTML;
}
