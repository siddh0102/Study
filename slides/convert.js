#!/usr/bin/env node
/**
 * Converts study markdown files into self-contained Reveal.js HTML presentations.
 *
 * Usage: node convert.js [week1|week2|week3|all]
 * Output: slides/week{N}/{filename}.html
 */

const fs = require('fs');
const path = require('path');

const STUDY_DIR = path.join(__dirname, '..', 'study');
const SLIDES_DIR = __dirname;

// --- HTML Template ---

function htmlTemplate(title, slidesHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/theme/night.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/plugin/highlight/monokai.css" />
  <style>
    .reveal { font-size: 28px; }
    .reveal h1 { font-size: 1.8em; color: #58a6ff; }
    .reveal h2 { font-size: 1.4em; color: #79c0ff; }
    .reveal h3 { font-size: 1.2em; color: #a5d6ff; }
    .reveal table { font-size: 0.75em; margin: 0.5em auto; border-collapse: collapse; }
    .reveal th, .reveal td { border: 1px solid #444; padding: 0.4em 0.8em; text-align: left; }
    .reveal th { background: #1f3044; }
    .reveal tr:nth-child(even) { background: #161b22; }
    .reveal blockquote { font-size: 0.85em; border-left: 4px solid #58a6ff; padding: 0.5em 1em; background: #0d1117; }
    .reveal code { font-size: 0.85em; }
    .reveal pre { font-size: 0.7em; }
    .reveal .mermaid { background: #0d1117; padding: 1em; border-radius: 8px; }
    .reveal ul, .reveal ol { text-align: left; font-size: 0.9em; }
    .reveal li { margin-bottom: 0.3em; }
    .slide-number { font-size: 0.6em !important; }
    .home-link { position: fixed; top: 12px; left: 16px; z-index: 100; font-size: 1.4em; color: #3fb950; text-decoration: none; opacity: 0.6; transition: opacity 0.2s; }
    .home-link:hover { opacity: 1; color: #56d364; }
    .reveal aside.notes { font-size: 0.8em; }
    .reveal .slides section { overflow-y: auto; max-height: 85vh; padding-bottom: 2em !important; }
    .reveal .slides section::-webkit-scrollbar { width: 6px; }
    .reveal .slides section::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
  </style>
</head>
<body>
  <a class="home-link" href="../index.html">← Index</a>
  <div class="reveal">
    <div class="slides">
${slidesHtml}
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/plugin/markdown/markdown.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/plugin/highlight/highlight.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/plugin/notes/notes.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <script>
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      themeVariables: { primaryColor: '#58a6ff', lineColor: '#79c0ff' }
    });

    Reveal.initialize({
      hash: true,
      slideNumber: true,
      showNotes: false,
      height: '100%',
      scrollActivationWidth: null,
      plugins: [RevealMarkdown, RevealHighlight, RevealNotes]
    }).then(() => {
      // Render mermaid diagrams
      document.querySelectorAll('.mermaid').forEach(async (el, i) => {
        const { svg } = await mermaid.render('mermaid-' + i, el.textContent.trim());
        el.innerHTML = svg;
      });
      // Re-render on slide change for lazy loading
      Reveal.on('slidechanged', () => {
        document.querySelectorAll('.mermaid:not([data-processed])').forEach(async (el, i) => {
          const { svg } = await mermaid.render('mermaid-lazy-' + Date.now() + '-' + i, el.textContent.trim());
          el.innerHTML = svg;
          el.setAttribute('data-processed', 'true');
        });
      });
    });
  </script>
</body>
</html>`;
}

// --- Markdown to Slides Conversion ---

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function convertMarkdownToSlides(markdown, filename, testLink) {
  // Remove navigation links (top/bottom)
  let content = markdown
    .replace(/^\[← .*?\].*$/gm, '')
    .replace(/^\[← .*?\n/gm, '')
    .replace(/^---\s*$/gm, '___HR___');

  // Extract title from first H1
  const titleMatch = content.match(/^# (.+)$/m);
  const title = titleMatch ? titleMatch[1].replace(/[—–]/g, '-') : filename;

  // Split into sections by H2 headings
  const sections = splitBySections(content);

  let slides = [];

  // Title slide
  slides.push(createTitleSlide(title, content));

  // Content slides
  for (const section of sections) {
    const sectionSlides = createSectionSlides(section);
    slides.push(...sectionSlides);
  }

  // Final "Take Test" slide if test exists
  if (testLink) {
    slides.push({
      content: `<h2 style="color:#3fb950;">Ready to test?</h2>\n        <p style="font-size:1.2em; margin-top:1em;"><a href="${testLink}" style="color:#f0883e; text-decoration:none;">Take Test →</a></p>\n        <p style="color:#8b949e; font-size:0.8em; margin-top:1em;">Scenario-based interview questions on this topic</p>`,
      notes: 'End of presentation. Click the link to test yourself on this topic.'
    });
  }

  const slidesHtml = slides.map(s => {
    const notesHtml = s.notes ? `\n        <aside class="notes">${escapeHtml(s.notes)}</aside>` : '';
    return `      <section>\n        ${s.content}${notesHtml}\n      </section>`;
  }).join('\n\n');

  return { title, html: htmlTemplate(title, slidesHtml) };
}

function splitBySections(content) {
  const lines = content.split('\n');
  const sections = [];
  let current = { heading: '', lines: [] };

  let pastTitle = false;

  for (const line of lines) {
    if (line.match(/^# /)) {
      pastTitle = true;
      continue;
    }
    if (!pastTitle) continue;

    if (line.match(/^## /)) {
      if (current.heading || current.lines.length > 0) {
        sections.push(current);
      }
      current = { heading: line.replace(/^## /, ''), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length > 0) {
    sections.push(current);
  }

  return sections;
}

function createTitleSlide(title, content) {
  // Extract source line if present
  const sourceMatch = content.match(/> \*\*Source:\*\* (.+)/);
  const sourceHtml = sourceMatch ? `<p style="font-size:0.7em;color:#8b949e;">${convertInlineMarkdown(sourceMatch[1])}</p>` : '';

  return {
    content: `<h1>${escapeHtml(title)}</h1>\n        ${sourceHtml}`,
    notes: `This lesson covers: ${title}. Open the speaker notes panel (press S) to see narration scripts for each slide.`
  };
}

function createSectionSlides(section) {
  const slides = [];
  const lines = section.lines;
  const heading = section.heading;

  if (!heading && lines.every(l => l.trim() === '' || l === '___HR___')) return slides;

  // Split section content into chunks that fit on a slide
  const chunks = splitIntoSlideChunks(lines);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const slideHeading = i === 0 && heading ? `<h2>${escapeHtml(heading)}</h2>\n        ` :
                         (chunk.subheading ? `<h3>${escapeHtml(chunk.subheading)}</h3>\n        ` : '');

    const contentHtml = renderChunkToHtml(chunk.lines);
    const notes = extractNarrationNotes(chunk.lines, heading, chunk.subheading);

    if (contentHtml.trim()) {
      slides.push({
        content: `${slideHeading}${contentHtml}`,
        notes: notes
      });
    }
  }

  return slides;
}

function splitIntoSlideChunks(lines) {
  const chunks = [];
  let current = { subheading: '', lines: [] };
  let lineCount = 0;
  const MAX_LINES = 12;

  for (const line of lines) {
    if (line === '___HR___') continue;

    if (line.match(/^### /)) {
      if (current.lines.length > 0 || current.subheading) {
        chunks.push(current);
      }
      current = { subheading: line.replace(/^### /, ''), lines: [] };
      lineCount = 0;
      continue;
    }

    // Start new chunk if we're getting too long (but not mid-table or mid-mermaid)
    if (lineCount > MAX_LINES && line.trim() === '' && !isInCodeBlock(current.lines)) {
      chunks.push(current);
      current = { subheading: current.subheading ? current.subheading + ' (cont.)' : '', lines: [] };
      lineCount = 0;
      continue;
    }

    current.lines.push(line);
    if (line.trim() !== '') lineCount++;
  }

  if (current.lines.length > 0 || current.subheading) {
    chunks.push(current);
  }

  return chunks;
}

function isInCodeBlock(lines) {
  let inBlock = false;
  for (const l of lines) {
    if (l.trim().startsWith('```')) inBlock = !inBlock;
  }
  return inBlock;
}

function renderChunkToHtml(lines) {
  const content = lines.join('\n');
  return convertBlockMarkdown(content);
}

function convertBlockMarkdown(md) {
  let html = '';
  const lines = md.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Mermaid code blocks
    if (line.trim().match(/^```mermaid/)) {
      let mermaidContent = '';
      i++;
      while (i < lines.length && !lines[i].trim().match(/^```$/)) {
        mermaidContent += lines[i] + '\n';
        i++;
      }
      i++; // skip closing ```
      html += `<div class="mermaid">\n${mermaidContent}</div>\n`;
      continue;
    }

    // Other code blocks
    if (line.trim().match(/^```/)) {
      const lang = line.trim().replace(/^```/, '');
      let codeContent = '';
      i++;
      while (i < lines.length && !lines[i].trim().match(/^```$/)) {
        codeContent += lines[i] + '\n';
        i++;
      }
      i++;
      html += `<pre><code class="${lang}">${escapeHtml(codeContent.trimEnd())}</code></pre>\n`;
      continue;
    }

    // Tables
    if (line.includes('|') && line.trim().startsWith('|')) {
      let tableLines = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      html += convertTable(tableLines) + '\n';
      continue;
    }

    // Blockquotes
    if (line.trim().startsWith('>')) {
      let quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html += `<blockquote>${convertInlineMarkdown(quoteLines.join(' '))}</blockquote>\n`;
      continue;
    }

    // Unordered lists
    if (line.match(/^\s*[-*] /)) {
      let listItems = [];
      while (i < lines.length && lines[i].match(/^\s*[-*] /)) {
        listItems.push(lines[i].replace(/^\s*[-*] /, ''));
        i++;
      }
      html += '<ul>\n' + listItems.map(li => `  <li>${convertInlineMarkdown(li)}</li>`).join('\n') + '\n</ul>\n';
      continue;
    }

    // Ordered lists
    if (line.match(/^\s*\d+\. /)) {
      let listItems = [];
      while (i < lines.length && lines[i].match(/^\s*\d+\. /)) {
        listItems.push(lines[i].replace(/^\s*\d+\. /, ''));
        i++;
      }
      html += '<ol>\n' + listItems.map(li => `  <li>${convertInlineMarkdown(li)}</li>`).join('\n') + '\n</ol>\n';
      continue;
    }

    // Paragraphs
    if (line.trim() !== '' && line !== '___HR___') {
      let paraLines = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i] !== '___HR___' &&
             !lines[i].match(/^[#>|]/) && !lines[i].match(/^\s*[-*] /) &&
             !lines[i].match(/^\s*\d+\. /) && !lines[i].trim().match(/^```/)) {
        paraLines.push(lines[i]);
        i++;
      }
      html += `<p>${convertInlineMarkdown(paraLines.join(' '))}</p>\n`;
      continue;
    }

    i++;
  }

  return html;
}

function convertTable(tableLines) {
  if (tableLines.length < 2) return '';

  const parseRow = (line) => line.split('|').filter((_, idx, arr) => idx > 0 && idx < arr.length - 1).map(c => c.trim());

  const headers = parseRow(tableLines[0]);
  // Skip separator line (index 1)
  const rows = tableLines.slice(2).map(parseRow);

  let html = '<table>\n<thead><tr>';
  html += headers.map(h => `<th>${convertInlineMarkdown(h)}</th>`).join('');
  html += '</tr></thead>\n<tbody>\n';
  for (const row of rows) {
    html += '<tr>' + row.map(c => `<td>${convertInlineMarkdown(c)}</td>`).join('') + '</tr>\n';
  }
  html += '</tbody></table>';
  return html;
}

function convertInlineMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1');  // strip links, keep text
}

function extractNarrationNotes(lines, heading, subheading) {
  // Build narration from prose lines (skip tables, code, empty lines)
  const proseLines = [];
  let inCode = false;
  let inTable = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (line.trim().startsWith('|')) { inTable = true; continue; }
    if (inTable && !line.trim().startsWith('|')) { inTable = false; }
    if (inTable) continue;
    if (line === '___HR___') continue;
    if (line.trim() === '') continue;

    // Clean markdown formatting for narration
    const cleaned = line
      .replace(/^>\s?/, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/\[(.+?)\]\(.+?\)/g, '$1')
      .replace(/^[-*] /, '')
      .replace(/^\d+\. /, '')
      .trim();

    if (cleaned) proseLines.push(cleaned);
  }

  const context = [heading, subheading].filter(Boolean).join(' - ');
  const narration = proseLines.join(' ');

  if (!narration) return context ? `This slide covers: ${context}` : '';

  // Truncate very long notes
  const maxLen = 800;
  const trimmed = narration.length > maxLen ? narration.substring(0, maxLen) + '...' : narration;

  return trimmed;
}

// --- Main ---

function processFile(inputPath, outputDir, weekNum) {
  const markdown = fs.readFileSync(inputPath, 'utf-8');
  const basename = path.basename(inputPath, '.md');

  // Skip README files
  if (basename === 'README') return null;

  // Check if a corresponding test file exists
  const testFile = path.join(SLIDES_DIR, 'tests', `week${weekNum}`, `${basename}-test.html`);
  const testLink = fs.existsSync(testFile) ? `../tests/week${weekNum}/${basename}-test.html` : null;

  const { title, html } = convertMarkdownToSlides(markdown, basename, testLink);
  const outputPath = path.join(outputDir, `${basename}.html`);
  fs.writeFileSync(outputPath, html);

  return { title, basename, outputPath };
}

function processWeek(weekNum) {
  const inputDir = path.join(STUDY_DIR, `week${weekNum}`);
  const outputDir = path.join(SLIDES_DIR, `week${weekNum}`);

  if (!fs.existsSync(inputDir)) {
    console.log(`  Skipping week${weekNum} — no study folder found`);
    return [];
  }

  fs.mkdirSync(outputDir, { recursive: true });

  const files = fs.readdirSync(inputDir)
    .filter(f => f.endsWith('.md') && f !== 'README.md')
    .sort();

  const results = [];
  for (const file of files) {
    const result = processFile(path.join(inputDir, file), outputDir, weekNum);
    if (result) {
      results.push(result);
      console.log(`  ✓ ${file} → ${result.basename}.html`);
    }
  }

  return results;
}

function generateIndex(allResults) {
  let indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Architecture Study — Slide Index</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0d1117; color: #c9d1d9; max-width: 800px; margin: 2em auto; padding: 0 1em; }
    h1 { color: #58a6ff; }
    h2 { color: #79c0ff; border-bottom: 1px solid #21262d; padding-bottom: 0.3em; }
    a { color: #58a6ff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    ol { line-height: 1.8; }
    .hint { color: #8b949e; font-size: 0.85em; }
  </style>
</head>
<body>
  <h1>Architecture Study — Presentations</h1>
  <p class="hint">Press <kbd>S</kbd> in any presentation to open speaker notes (narration scripts).<br/>
  Press <kbd>F</kbd> for fullscreen. Arrow keys or space to navigate.</p>
  <p style="margin-top:1em;"><a href="tests/index.html" style="color:#f0883e;">→ Take Tests (scenario-based interview questions)</a></p>
`;

  for (const [week, results] of Object.entries(allResults)) {
    if (results.length === 0) continue;
    indexHtml += `  <h2>${week}</h2>\n  <ol>\n`;
    for (const r of results) {
      indexHtml += `    <li><a href="${week.toLowerCase().replace(' ', '')}/${r.basename}.html">${r.title}</a></li>\n`;
    }
    indexHtml += `  </ol>\n`;
  }

  indexHtml += `</body></html>`;
  fs.writeFileSync(path.join(SLIDES_DIR, 'index.html'), indexHtml);
  console.log('\n✓ index.html generated');
}

// --- Entry Point ---

const arg = process.argv[2] || 'all';
const weeks = arg === 'all' ? [1, 2, 3] : [parseInt(arg.replace('week', ''))];

console.log('Converting study markdown → Reveal.js slides...\n');

const allResults = {};
for (const w of weeks) {
  const label = `Week ${w}`;
  console.log(`${label}:`);
  allResults[label] = processWeek(w);
}

generateIndex(allResults);
console.log('\nDone! Open slides/index.html in a browser to start.');
