// Epitaph — minimal DOM helpers.

/**
 * Create an element with properties and children.
 *
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {(string|Node)[]} [children]
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, children = []) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') {
      element.className = value;
    } else if (key === 'textContent') {
      element.textContent = value;
    } else if (key === 'ariaLabel' || key === 'aria-label') {
      element.setAttribute('aria-label', value);
    } else if (key.startsWith('aria-') || key.startsWith('data-')) {
      element.setAttribute(key, value);
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(element.style, value);
    } else if (key === 'onclick') {
      element.addEventListener('click', value);
    } else if (key === 'type') {
      element.setAttribute('type', value);
    } else if (typeof value === 'boolean') {
      if (value) element.setAttribute(key, '');
    } else {
      element.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (typeof child === 'string') {
      element.appendChild(document.createTextNode(child));
    } else if (child instanceof Node) {
      element.appendChild(child);
    }
  }
  return element;
}

/**
 * Add an event listener, returning the remove function.
 *
 * @param {EventTarget} target
 * @param {string} type
 * @param {EventListener} fn
 * @returns {() => void}
 */
export function on(target, type, fn) {
  target.addEventListener(type, fn);
  return () => target.removeEventListener(type, fn);
}

/**
 * Announce a message to screen readers via a live region.
 *
 * @param {string} message
 * @param {HTMLElement} [region]  defaults to #live-region
 */
export function announce(message, region) {
  const r = region ?? document.getElementById('live-region');
  if (!r) return;
  r.textContent = '';
  // Brief timeout ensures the change is announced even if content is the same
  requestAnimationFrame(() => {
    r.textContent = message;
  });
}
