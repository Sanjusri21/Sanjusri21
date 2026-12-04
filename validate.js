const fs = require('fs');
const path = require('path');

const repoPath = __dirname;
let allPassed = true;

function pass(msg) {
  console.log(`[PASS] ${msg}`);
}

function fail(msg) {
  console.error(`[FAIL] ${msg}`);
  allPassed = false;
}

/**
 * GitHub-compatible heading slug generator (mirrors github-slugger behavior).
 */
function githubSlug(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
}

console.log('=== STEP 1: VALIDATING REPOSITORY STRUCTURE ===');
const expectedFiles = [
  'README.md',
  path.join('assets', 'hero.svg'),
  path.join('assets', 'core-architecture.svg'),
  path.join('assets', 'tech.svg'),
  path.join('assets', 'projects.svg'),
  path.join('assets', 'arch-signaura.svg'),
  path.join('assets', 'arch-safepilot.svg'),
  path.join('assets', 'arch-alina.svg'),
  path.join('assets', 'arch-chatbot.svg'),
  path.join('assets', 'arch-hirevia.svg'),
  path.join('assets', 'arch-learning-navigator.svg'),
  path.join('assets', 'arch-traumax.svg'),
  path.join('assets', 'arch-aarive.svg'),
  path.join('docs', 'repository-audit.md'),
  path.join('docs', 'resume.md'),
];

for (const file of expectedFiles) {
  const full = path.join(repoPath, file);
  if (fs.existsSync(full)) {
    const stat = fs.statSync(full);
    pass(`Found ${file} (${stat.size} bytes)`);
  } else {
    fail(`Missing file: ${file}`);
  }
}

console.log('\n=== STEP 2: VALIDATING SVG SYNTAX ===');
const assetsDir = path.join(repoPath, 'assets');
const svgs = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.svg'));

for (const svg of svgs) {
  const full = path.join(assetsDir, svg);
  const content = fs.readFileSync(full, 'utf8');
  if (content.startsWith('<svg') && content.trim().endsWith('</svg>')) {
    pass(`${svg} root tags valid`);
  } else {
    fail(`${svg} does not have proper <svg>...</svg> enclosure`);
  }

  const openSvg = (content.match(/<svg\b/g) || []).length;
  const closeSvg = (content.match(/<\/svg>/g) || []).length;
  if (openSvg === 1 && closeSvg === 1) {
    pass(`${svg} tag balance confirmed`);
  } else {
    fail(`${svg} tag balance error: open=${openSvg}, close=${closeSvg}`);
  }

  // Check for unescaped ampersands outside XML entities and comments
  const withoutComments = content.replace(/<!--[\s\S]*?-->/g, '');
  const rawAmp = withoutComments.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g);
  if (!rawAmp) {
    pass(`${svg} XML entities clean`);
  } else {
    fail(`${svg} contains unescaped '&' (${rawAmp.length} occurrences)`);
  }
}

console.log('\n=== STEP 3: VALIDATING README ASSET PATHS ===');
const readmePath = path.join(repoPath, 'README.md');
const readme = fs.readFileSync(readmePath, 'utf8');

const imgRegex = /src=["'](\.\/assets\/[^"']+)["']/g;
const referencedAssets = new Set();
let match;
while ((match = imgRegex.exec(readme)) !== null) {
  const relPath = match[1];
  referencedAssets.add(relPath);
  const target = path.join(repoPath, relPath.replace(/^\.\//, ''));
  if (fs.existsSync(target)) {
    pass(`README asset reference valid: ${relPath}`);
  } else {
    fail(`README asset reference missing: ${relPath}`);
  }
}

console.log('\n=== STEP 4: VALIDATING NAVIGATION ANCHORS & HEADING IDS ===');
const headingRegex = /^(#{1,6})\s+(.+)$/gm;
const headingIds = new Set();
const seenHeadings = new Map();
while ((match = headingRegex.exec(readme)) !== null) {
  const rawText = match[2].trim();
  const slug = githubSlug(rawText);
  if (seenHeadings.has(slug)) {
    fail(`Duplicate heading ID "${slug}" from heading "${rawText}"`);
  } else {
    seenHeadings.set(slug, rawText);
    headingIds.add(slug);
  }
}
pass(`Discovered ${headingIds.size} unique heading IDs`);

const anchorRegex = /(?:href=["']#([^"']+)["']|\]\(#([^)]+)\))/g;
const testedAnchors = new Set();
while ((match = anchorRegex.exec(readme)) !== null) {
  const anchor = match[1] || match[2];
  testedAnchors.add(anchor);
  if (headingIds.has(anchor)) {
    pass(`Anchor "#${anchor}" matches heading "${seenHeadings.get(anchor)}"`);
  } else {
    fail(`Broken anchor "#${anchor}" — no matching heading ID found`);
  }
}

const requiredNavAnchors = [
  'explore-systems',
  'tech-matrix',
  'core-architecture',
  'analytics',
  'get-in-touch',
];
for (const nav of requiredNavAnchors) {
  if (testedAnchors.has(nav) && headingIds.has(nav)) {
    pass(`Required navigation target "#${nav}" verified`);
  } else {
    fail(`Missing required navigation target "#${nav}"`);
  }
}

console.log('\n=== STEP 5: VALIDATING CONTACT INFO & NO PLACEHOLDERS ===');
const requiredStrings = [
  'https://www.linkedin.com/in/sanjusri-v',
  'https://github.com/Sanjusri21',
  'mailto:kit28.24bad140@gmail.com',
];
for (const req of requiredStrings) {
  if (readme.includes(req)) {
    pass(`Verified required link: ${req}`);
  } else {
    fail(`Missing required link: ${req}`);
  }
}

const forbiddenPatterns = [
  'YOUR-LINKEDIN-HANDLE',
  'sanjusri.dev@example.com',
  'github-readme-stats.vercel.app',
  'github-readme-activity-graph.vercel.app',
  'Sanjusriportfolio#',
  '#pipeline',
  '#showcase',
  '#live-demo',
  '#preview',
  '#architecture',
  'demo_traumaX_ai#demo',
];
for (const bad of forbiddenPatterns) {
  if (!readme.includes(bad)) {
    pass(`No broken/placeholder reference: ${bad}`);
  } else {
    fail(`Found forbidden/broken reference: ${bad}`);
  }
}

console.log('\nValidation Completed. Status: ' + (allPassed ? 'ALL TESTS PASSED' : 'TESTS FAILED'));
if (!allPassed) process.exit(1);
