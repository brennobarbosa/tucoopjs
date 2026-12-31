/** Helpers to create the elements of the demo page. */

/** Creates an element with properties and children. */
export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

/** Button that can be marked as the active one of a group. */
export function chip(name: string, choose: () => void): HTMLButtonElement {
  const button = element("button", { type: "button", textContent: name });
  button.addEventListener("click", choose);
  return button;
}

export const setActive = (button: Element, isActive: boolean): void =>
  button.setAttribute("aria-pressed", String(isActive));

/** Writes a text with its numbers in bold, because they change with the drawing. */
export function write(node: HTMLElement, text: string): void {
  if (node.textContent === text) return;
  // The split keeps the numbers at the odd positions.
  const parts = text.split(/([-−]?\d(?:[\d.,]*\d)?%?)/);
  node.replaceChildren(...parts.map((part, k) => (k % 2 ? element("b", { textContent: part }) : part)));
}
