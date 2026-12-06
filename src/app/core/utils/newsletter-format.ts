/**
 * Newsletter body formatting, used by the Studio's live preview.
 *
 * Supported syntax (keep in sync with renderBodyHtml in supabase/functions/send-newsletter/index.ts):
 *   Blank line              new paragraph
 *   ## Heading              heading
 *   > Quote                 pull quote
 *   - Item / * Item         bullet list
 *   **bold**  *italic*      inline emphasis
 *   [text](https://...)     link (http, https or mailto)
 *   ![description](https://...)  image, on its own line
 *
 * Output is plain semantic HTML (no inline styles); the preview card styles it with CSS
 * and Angular's sanitizer runs on top when bound with [innerHTML].
 */

const IMAGE_LINE = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/;
const LINK = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g;

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatInline(text: string): string {
  return escapeHtml(text)
    .replace(LINK, (_m, label: string, url: string) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

export function isImageLine(line: string): boolean {
  return IMAGE_LINE.test(line.trim());
}

export function renderNewsletterPreview(rawBody: string): string {
  const blocks = rawBody
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(b => b.trim())
    .filter(Boolean);

  return blocks
    .map(block => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);

      if (lines.every(isImageLine)) {
        return lines
          .map(line => {
            const [, alt, url] = line.match(IMAGE_LINE) ?? [];
            return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}">`;
          })
          .join('');
      }
      if (lines.every(l => l.startsWith('- ') || l.startsWith('* '))) {
        return `<ul>${lines.map(l => `<li>${formatInline(l.slice(2).trim())}</li>`).join('')}</ul>`;
      }
      if (block.startsWith('## ')) {
        return `<h4>${formatInline(block.slice(3).trim())}</h4>`;
      }
      if (block.startsWith('> ')) {
        return `<blockquote>${lines.map(l => formatInline(l.replace(/^>\s?/, ''))).join('<br>')}</blockquote>`;
      }
      return `<p>${lines.map(formatInline).join('<br>')}</p>`;
    })
    .join('');
}
