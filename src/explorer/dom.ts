/** Small helpers to create elements. */

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Creates an SVG element with attributes and, optionally, a text. */
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {},
  text?: string
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Creates an HTML element with a class and, optionally, a text. */
export function html<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Creates a button that calls `action`. */
export function button(text: string, action: () => void): HTMLButtonElement {
  const element = html("button", "", text);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}
