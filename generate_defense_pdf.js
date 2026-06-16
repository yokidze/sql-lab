const fs = require('fs');
const path = require('path');

const root = __dirname;
const outputHtml = path.join(root, 'diploma_defense_full.html');
const screenshotsDir = path.join(root, 'diploma_screenshots');
const sources = [
  ['Материал для защиты дипломной работы', path.join(root, 'DIPLOMA_DEFENSE_GUIDE_RU.md')],
  ['Полная справка по проекту', path.join(root, 'PROJECT_HELP_RU.md')],
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function isTableSeparator(cells) {
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function parseTable(lines, startIndex) {
  const rows = [];
  let index = startIndex;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line.startsWith('|') || !line.endsWith('|')) {
      break;
    }

    const cells = line.slice(1, -1).split('|').map((cell) => cell.trim());
    if (!isTableSeparator(cells)) {
      rows.push(cells);
    }
    index += 1;
  }

  return { rows, index };
}

function markdownToHtml(markdown) {
  const lines = markdown.split(/\r?\n/);
  const html = [];
  let paragraph = [];
  let inCode = false;
  let codeLines = [];

  function flushParagraph() {
    if (!paragraph.length) {
      return;
    }

    const text = paragraph.map((line) => line.trim()).filter(Boolean).join(' ');
    if (text) {
      html.push(`<p>${inlineMarkdown(text)}</p>`);
    }
    paragraph = [];
  }

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index];
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushParagraph();
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (!trimmed || trimmed === '---') {
      flushParagraph();
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      flushParagraph();
      const parsed = parseTable(lines, index);
      index = parsed.index - 1;

      if (parsed.rows.length) {
        const [head, ...body] = parsed.rows;
        html.push('<table>');
        html.push(`<thead><tr>${head.map((cell) => `<th>${inlineMarkdown(cell)}</th>`).join('')}</tr></thead>`);
        if (body.length) {
          html.push('<tbody>');
          body.forEach((row) => {
            html.push(`<tr>${row.map((cell) => `<td>${inlineMarkdown(cell)}</td>`).join('')}</tr>`);
          });
          html.push('</tbody>');
        }
        html.push('</table>');
      }
      continue;
    }

    if (trimmed.startsWith('#')) {
      flushParagraph();
      const level = Math.min(trimmed.match(/^#+/)[0].length, 4);
      const heading = trimmed.replace(/^#+\s*/, '');
      html.push(`<h${level}>${inlineMarkdown(heading)}</h${level}>`);
      continue;
    }

    if (trimmed.startsWith('>')) {
      flushParagraph();
      html.push(`<blockquote>${inlineMarkdown(trimmed.replace(/^>\s*/, ''))}</blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph();
      const items = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ''));
        index += 1;
      }
      index -= 1;
      html.push(`<ul>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      const items = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ''));
        index += 1;
      }
      index -= 1;
      html.push(`<ol>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ol>`);
      continue;
    }

    paragraph.push(trimmed);
  }

  flushParagraph();
  return html.join('\n');
}

function screenshotHtml() {
  if (!fs.existsSync(screenshotsDir)) {
    return '<p>Папка diploma_screenshots не найдена.</p>';
  }

  const screenshots = fs
    .readdirSync(screenshotsDir)
    .filter((file) => /\.(png|jpe?g)$/i.test(file))
    .sort();

  if (!screenshots.length) {
    return '<p>В папке diploma_screenshots пока нет изображений.</p>';
  }

  return screenshots
    .map((file, index) => {
      const src = path.join(screenshotsDir, file).replace(/\\/g, '/');
      return `
        <section class="screenshot page-break">
          <h2>Скриншот ${index + 1}: ${escapeHtml(file)}</h2>
          <img src="file:///${encodeURI(src)}" alt="${escapeHtml(file)}" />
        </section>
      `;
    })
    .join('\n');
}

function main() {
  const sections = sources
    .map(([title, file]) => {
      if (!fs.existsSync(file)) {
        return `<section class="page-break"><h1>${escapeHtml(title)}</h1><p>Файл не найден: ${escapeHtml(file)}</p></section>`;
      }
      return `<section class="page-break"><h1>${escapeHtml(title)}</h1>${markdownToHtml(fs.readFileSync(file, 'utf8'))}</section>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <title>SQL Database Lab: полный материал для защиты</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 13mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      color: #111827;
      font-family: Arial, "Segoe UI", sans-serif;
      font-size: 10.5pt;
      line-height: 1.45;
    }
    h1, h2, h3, h4 {
      color: #111827;
      line-height: 1.18;
      page-break-after: avoid;
    }
    h1 {
      margin: 0 0 9mm;
      font-size: 20pt;
    }
    section > h1:first-child {
      padding-top: 0;
    }
    h2 {
      margin: 7mm 0 3mm;
      font-size: 15pt;
    }
    h3 {
      margin: 5mm 0 2mm;
      font-size: 12pt;
    }
    h4 {
      margin: 4mm 0 2mm;
      font-size: 11pt;
    }
    p {
      margin: 0 0 3mm;
      orphans: 2;
      widows: 2;
    }
    ul, ol {
      margin: 0 0 3mm 6mm;
      padding-left: 4mm;
    }
    li {
      margin: 0 0 1.2mm;
    }
    code {
      font-family: Consolas, "Courier New", monospace;
      font-size: 9.5pt;
      background: #f3f4f6;
      padding: 0 1.2mm;
      border-radius: 2mm;
    }
    pre {
      margin: 0 0 4mm;
      padding: 3mm;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      background: #f8fafc;
      border: 0.25mm solid #cbd5e1;
      border-radius: 2mm;
      page-break-inside: avoid;
    }
    pre code {
      padding: 0;
      background: transparent;
      font-size: 8.4pt;
      border-radius: 0;
    }
    blockquote {
      margin: 0 0 4mm;
      padding: 2.5mm 4mm;
      border-left: 1mm solid #94a3b8;
      background: #f8fafc;
    }
    table {
      width: 100%;
      margin: 0 0 5mm;
      border-collapse: collapse;
      table-layout: fixed;
      page-break-inside: auto;
      font-size: 8pt;
    }
    tr {
      page-break-inside: avoid;
    }
    th, td {
      padding: 1.6mm 1.8mm;
      vertical-align: top;
      border: 0.25mm solid #cbd5e1;
      overflow-wrap: anywhere;
    }
    th {
      background: #e5edf6;
      font-weight: 700;
    }
    .cover {
      min-height: 220mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      page-break-after: always;
    }
    .cover h1 {
      margin: 0 0 5mm;
      font-size: 28pt;
    }
    .cover p {
      color: #374151;
      font-size: 14pt;
    }
    .page-break {
      page-break-before: always;
    }
    .screenshot img {
      display: block;
      max-width: 100%;
      max-height: 235mm;
      object-fit: contain;
      border: 0.3mm solid #cbd5e1;
    }
  </style>
</head>
<body>
  <section class="cover">
    <h1>SQL Database Lab</h1>
    <p>Полный материал для защиты дипломной работы</p>
    <p>Текстовые материалы и скриншоты проекта</p>
  </section>
  ${sections}
  <section class="page-break">
    <h1>Скриншоты</h1>
    ${screenshotHtml()}
  </section>
</body>
</html>`;

  fs.writeFileSync(outputHtml, html, 'utf8');
  console.log(outputHtml);
}

main();
