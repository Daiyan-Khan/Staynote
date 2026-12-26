// Template expressions are text unless they were rendered by another html template.
class Fragment {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
const entities = { '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' };
function escape(value) {
  if (value instanceof Fragment) return value.value;
  if (Array.isArray(value)) return value.map(escape).join('');
  if (value == null || value === false) return '';
  return String(value).replace(/[<>"'&]/g, c => entities[c]);
}
export function html(strings, ...values) {
  return new Fragment(strings.reduce((sum, text, i) => sum + escape(values[i-1]) + text, ''));
}

const paths = {
  note: 'M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6M9 12h3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  check: 'm4 12 5 5L20 6',
  down: 'm6 9 6 6 6-6',
  flag: 'M5 21V4c5-5 9 4 15-1v11c-6 5-10-4-15 1',
  link: 'm10 14 4-4m-6 1-2 2a4.25 4.25 0 0 0 6 6l3-3a4.2 4.2 0 0 0 0-6m1 3 2-2a4.25 4.25 0 0 0-6-6L9 8a4.2 4.2 0 0 0 0 6',
  reset: 'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  qr: 'M2 2h7v7H2zM15 2h7v7h-7zM2 15h7v7H2zM5.5 5.5h.1m12.9 0h.1m-13 13h.1M14 14h2v2h-2zM21 14v4h-3v4m-5-2v2m9 0h-.2M12 2v3m0 5v2H8M2 12h2',
  alert: 'm12 3 10 18H2L12 3Zm0 6v5m0 3v.25',
  edit: 'm4 16 12-12a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1zM14 6l4 4'
};

export function icon(name) {
  return html`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <path d="${paths[name]}"/></svg>`;
}

export const keys = html`<img class="keys" src="./key.svg" width="96" height="92" alt="">`;

export function postcard(property, content, label = '') {
  return html`<main class="postcard">
    <img class="motel" src="./assets/motel.svg" width="1774" height="887"
      alt="Gum trees and golden wattle outside the motel in ${property.city}">
    <div class="postcard-content">
      <div class="identity"><span class="property">${property.name}</span>${keys}</div>
      ${content}
    </div>
    ${label}
  </main>`;
}

export function showError(form, name, message = '') {
  const field = form.elements.namedItem(name);
  document.getElementById(name + '-error').textContent = message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

export function announce(message) {
  document.getElementById('announce').textContent = message;
}
