#!/usr/bin/env node
/**
 * Converts test markdown files into Reveal.js HTML quiz presentations.
 * Question on one slide, answer/rubric on the next.
 *
 * Usage: node convert-tests.js [week1|week2|week3|all]
 * Output: slides/tests/week{N}/{filename}.html + slides/tests/index.html
 */

const fs = require('fs');
const path = require('path');

const TESTS_DIR = path.join(__dirname, 'tests');

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function convertInlineMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1');
}

function htmlTemplate(title, slidesHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Test — ${escapeHtml(title)}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/theme/night.css" />
  <style>
    .reveal { font-size: 26px; }
    .reveal h1 { font-size: 1.6em; color: #f0883e; }
    .reveal h2 { font-size: 1.3em; color: #f0883e; }
    .reveal h3 { font-size: 1.1em; color: #ffa657; }
    .reveal .question-slide h2 { color: #58a6ff; font-size: 1.2em; }
    .reveal .answer-slide { text-align: left; }
    .reveal .answer-slide h3 { color: #3fb950; }
    .reveal .answer-slide .red-flags h3 { color: #f85149; }
    .reveal .answer-slide .reference h3 { color: #79c0ff; }
    .reveal table { font-size: 0.75em; margin: 0.5em auto; border-collapse: collapse; }
    .reveal th, .reveal td { border: 1px solid #444; padding: 0.3em 0.6em; text-align: left; }
    .reveal th { background: #1f3044; }
    .reveal ul { text-align: left; font-size: 0.85em; }
    .reveal li { margin-bottom: 0.3em; }
    .reveal blockquote { font-size: 0.85em; border-left: 4px solid #ffa657; padding: 0.5em 1em; background: #0d1117; }
    .reveal .slides section { overflow-y: auto; max-height: 85vh; padding-bottom: 2em !important; }
    .reveal .slides section::-webkit-scrollbar { width: 6px; }
    .reveal .slides section::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
    .slide-number { font-size: 0.6em !important; }
    .home-link { position: fixed; top: 12px; left: 16px; z-index: 100; font-size: 1.4em; color: #3fb950; text-decoration: none; opacity: 0.6; transition: opacity 0.2s; }
    .home-link:hover { opacity: 1; color: #56d364; }
    .q-number { font-size: 0.7em; color: #8b949e; display: block; margin-bottom: 0.5em; }
    .hint { color: #8b949e; font-size: 0.8em; margin-top: 1em; }
  </style>
</head>
<body>
  <a class="home-link" href="../index.html">← Tests</a>
  <div class="reveal">
    <div class="slides">
${slidesHtml}
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.js"></script>
  <script>
    Reveal.initialize({
      hash: true,
      slideNumber: true,
      showNotes: false,
      height: '100%',
      scrollActivationWidth: null
    });
  </script>
</body>
</html>`;
}

function parseTestMarkdown(markdown) {
  const questions = [];
  // Split by ## Q followed by number
  const parts = markdown.split(/^## Q\d+/m);

  // First part is the header
  const headerMatch = markdown.match(/^# (.+)$/m);
  const title = headerMatch ? headerMatch[1].replace(/^Test\s*[—–-]\s*/, '') : 'Test';

  for (let i = 1; i < parts.length; i++) {
    const block = parts[i];

    // Extract question text (everything before first ###)
    const questionMatch = block.match(/^[:\s]*(.+?)(?=\n###|\n$)/s);
    const questionText = questionMatch ? questionMatch[1].trim().replace(/^[:\s]+/, '') : '';

    // Extract key points
    const keyPointsMatch = block.match(/### Key Points[^\n]*\n([\s\S]*?)(?=### Red Flags|### Reference|$)/);
    const keyPoints = keyPointsMatch ? keyPointsMatch[1].trim() : '';

    // Extract red flags
    const redFlagsMatch = block.match(/### Red Flags[^\n]*\n([\s\S]*?)(?=### Reference|$)/);
    const redFlags = redFlagsMatch ? redFlagsMatch[1].trim() : '';

    // Extract reference answer
    const refMatch = block.match(/### Reference Answer[^\n]*\n([\s\S]*?)(?=---|$)/);
    const reference = refMatch ? refMatch[1].trim() : '';

    if (questionText) {
      questions.push({ questionText, keyPoints, redFlags, reference });
    }
  }

  return { title, questions };
}

function buildQuestionSlide(q, index, total) {
  const qNum = index + 1;
  return `      <section class="question-slide">
        <span class="q-number">Question ${qNum} of ${total}</span>
        <h2>${convertInlineMarkdown(q.questionText)}</h2>
        <p class="hint">Think through your answer, then advance →</p>
      </section>`;
}

function buildAnswerSlide(q, index) {
  const qNum = index + 1;

  // Format key points as checklist
  const keyPointsHtml = q.keyPoints
    .split('\n')
    .filter(l => l.trim())
    .map(l => {
      const text = l.replace(/^[-*]\s*\[[ x]\]\s*/, '').replace(/^[-*]\s*/, '');
      return `  <li>${convertInlineMarkdown(text)}</li>`;
    })
    .join('\n');

  // Format red flags
  const redFlagsHtml = q.redFlags
    .split('\n')
    .filter(l => l.trim())
    .map(l => {
      const text = l.replace(/^[-*]\s*/, '');
      return `  <li>${convertInlineMarkdown(text)}</li>`;
    })
    .join('\n');

  // Format reference
  const referenceHtml = convertInlineMarkdown(q.reference);

  return `      <section class="answer-slide">
        <h3>Q${qNum} — Key Points</h3>
        <ul>\n${keyPointsHtml}\n        </ul>
        <div class="red-flags">
          <h3>Red Flags</h3>
          <ul>\n${redFlagsHtml}\n          </ul>
        </div>
        <div class="reference">
          <h3>Reference Answer</h3>
          <p>${referenceHtml}</p>
        </div>
      </section>`;
}

function convertTestFile(inputPath, outputDir) {
  const markdown = fs.readFileSync(inputPath, 'utf-8');
  const basename = path.basename(inputPath, '.md');
  const { title, questions } = parseTestMarkdown(markdown);

  if (questions.length === 0) return null;

  // Title slide
  let slides = [`      <section>
        <h1>${escapeHtml(title)}</h1>
        <p style="color:#8b949e;">${questions.length} scenario-based questions</p>
        <p class="hint">→ to start | Press S for speaker notes</p>
      </section>`];

  // Question/answer pairs
  for (let i = 0; i < questions.length; i++) {
    slides.push(buildQuestionSlide(questions[i], i, questions.length));
    slides.push(buildAnswerSlide(questions[i], i));
  }

  // Summary slide
  slides.push(`      <section>
        <h2>Complete!</h2>
        <p>Review any questions you scored below 4/5 on the key points checklist.</p>
        <p class="hint"><a href="../index.html" style="color:#3fb950;">← Back to test index</a></p>
      </section>`);

  const slidesHtml = slides.join('\n\n');
  const html = htmlTemplate(title, slidesHtml);
  const outputPath = path.join(outputDir, `${basename}.html`);
  fs.writeFileSync(outputPath, html);

  return { title, basename, questionCount: questions.length };
}

function processWeek(weekNum) {
  const inputDir = path.join(TESTS_DIR, `week${weekNum}`);
  const outputDir = inputDir; // HTML goes in same folder

  if (!fs.existsSync(inputDir)) {
    console.log(`  Skipping week${weekNum} — no test folder found`);
    return [];
  }

  const files = fs.readdirSync(inputDir)
    .filter(f => f.endsWith('.md'))
    .sort();

  const results = [];
  for (const file of files) {
    const result = convertTestFile(path.join(inputDir, file), outputDir);
    if (result) {
      results.push(result);
      console.log(`  ✓ ${file} → ${result.basename}.html (${result.questionCount} questions)`);
    }
  }

  return results;
}

function processComprehensive() {
  const files = fs.readdirSync(TESTS_DIR)
    .filter(f => f.endsWith('-comprehensive-test.md'))
    .sort();

  const results = [];
  for (const file of files) {
    const result = convertTestFile(path.join(TESTS_DIR, file), TESTS_DIR);
    if (result) {
      results.push(result);
      console.log(`  ✓ ${file} → ${result.basename}.html (${result.questionCount} questions)`);
    }
  }
  return results;
}

function generateTestIndex(allResults, comprehensive) {
  let totalQuestions = 0;

  let indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Architecture Tests — Index</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0d1117; color: #c9d1d9; max-width: 800px; margin: 2em auto; padding: 0 1em; }
    h1 { color: #f0883e; }
    h2 { color: #ffa657; border-bottom: 1px solid #21262d; padding-bottom: 0.3em; }
    h3 { color: #3fb950; }
    a { color: #58a6ff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    ol { line-height: 1.8; }
    .hint { color: #8b949e; font-size: 0.85em; }
    .badge { background: #21262d; border-radius: 12px; padding: 2px 8px; font-size: 0.75em; color: #8b949e; margin-left: 0.5em; }
    .comprehensive { border: 1px solid #f0883e; border-radius: 8px; padding: 1em; margin: 1em 0; background: #161b22; }
    .back { display: inline-block; margin-bottom: 1em; color: #3fb950; }
  </style>
</head>
<body>
  <a class="back" href="../index.html">← Back to slides</a>
  <h1>Architecture Tests</h1>
  <p class="hint">Each test presents a scenario question, then reveals the answer rubric on the next slide.<br/>
  Self-grade: hit 4+/5 key points = strong, below 3 = review the topic.</p>
`;

  // Comprehensive tests first
  if (comprehensive.length > 0) {
    indexHtml += `  <div class="comprehensive">\n  <h3>Comprehensive Weekly Tests</h3>\n  <ol>\n`;
    for (const r of comprehensive) {
      totalQuestions += r.questionCount;
      indexHtml += `    <li><a href="${r.basename}.html">${r.title}</a><span class="badge">${r.questionCount}Q</span></li>\n`;
    }
    indexHtml += `  </ol>\n  </div>\n`;
  }

  for (const [week, results] of Object.entries(allResults)) {
    if (results.length === 0) continue;
    const weekQuestions = results.reduce((sum, r) => sum + r.questionCount, 0);
    totalQuestions += weekQuestions;
    indexHtml += `  <h2>${week} <span class="badge">${weekQuestions} questions</span></h2>\n  <ol>\n`;
    for (const r of results) {
      indexHtml += `    <li><a href="${week.toLowerCase().replace(' ', '')}/${r.basename}.html">${r.title}</a><span class="badge">${r.questionCount}Q</span></li>\n`;
    }
    indexHtml += `  </ol>\n`;
  }

  indexHtml += `  <p class="hint" style="margin-top:2em;">Total: ${totalQuestions} questions across all tests.</p>\n`;
  indexHtml += `</body></html>`;
  fs.writeFileSync(path.join(TESTS_DIR, 'index.html'), indexHtml);
  console.log(`\n✓ tests/index.html generated (${totalQuestions} total questions)`);
}

// --- Entry Point ---

const arg = process.argv[2] || 'all';
const weeks = arg === 'all' ? [1, 2, 3] : [parseInt(arg.replace('week', ''))];

console.log('Converting test markdown → Reveal.js quiz presentations...\n');

const allResults = {};
for (const w of weeks) {
  const label = `Week ${w}`;
  console.log(`${label}:`);
  allResults[label] = processWeek(w);
}

console.log('\nComprehensive:');
const comprehensive = processComprehensive();

generateTestIndex(allResults, comprehensive);
console.log('\nDone! Open slides/tests/index.html in a browser.');
