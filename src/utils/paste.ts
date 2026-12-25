import type { ClipboardEvent } from 'react';

const BLOCKS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'UL', 'OL', 'TABLE', 'TR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

/** Turns copied web text into plain lines, with a dash in front of each list item. */
function htmlToLines(html: string): string {
  const page = new DOMParser().parseFromString(html, 'text/html');
  let out = '';
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.textContent ?? '').replace(/\s+/g, ' ');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = (node as Element).tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE') return;
    if (tag === 'BR') {
      out += '\n';
      return;
    }
    if (tag === 'LI') out += '\n- ';
    else if (BLOCKS.has(tag)) out += '\n';
    node.childNodes.forEach(walk);
    if (tag === 'LI' || BLOCKS.has(tag)) out += '\n';
  };
  page.body.childNodes.forEach(walk);
  return out
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/^-\n+/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Reads the clipboard for the "Paste from clipboard" button. Your browser may ask for permission first. */
export async function readClipboard(): Promise<string> {
  try {
    for (const item of await navigator.clipboard.read()) {
      if (item.types.includes('text/html')) {
        const text = htmlToLines(await (await item.getType('text/html')).text());
        if (text) return text;
      }
    }
  } catch {
    // Some browsers only allow plain text.
  }
  return (await navigator.clipboard.readText()).trim();
}

/** LinkedIn's plain text loses its line breaks when you paste it, so use the formatted copy instead. */
export function pasteWithLines(e: ClipboardEvent<HTMLTextAreaElement>) {
  const html = e.clipboardData.getData('text/html');
  if (!html) return;
  const text = htmlToLines(html);
  if (!text) return;
  e.preventDefault();
  const box = e.currentTarget;
  box.setRangeText(text, box.selectionStart, box.selectionEnd, 'end');
  box.dispatchEvent(new Event('input', { bubbles: true }));
}
