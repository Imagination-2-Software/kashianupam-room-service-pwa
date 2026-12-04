import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_FRONTEND_PATTERNS = [
  /SERVICE_ROLE_KEY/i,
  /GUEST_JWT_SECRET/i,
  /SUPABASE_JWT_SECRET/i,
  /QR_ENCRYPTION_KEY/i,
  /VITE_.*SECRET/i,
  /VITE_.*SERVICE_ROLE/i,
  /sk_live_[A-Za-z0-9]{10,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z\-_]{30,}/,
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|html|json|env|example)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

let violations = 0;

// 1. Ensure .env is never tracked by Git
try {
  const trackedEnv = execSync('git ls-files .env', { encoding: 'utf8' }).trim();
  if (trackedEnv) {
    console.error('SECURITY VIOLATION: .env is tracked in Git!');
    violations += 1;
  }
} catch {
  // Ignore if git is unavailable
}

// 2. Scan src/, index.html, and dist/ for confidential secret patterns
const filesToScan = [
  ...walkFiles('src'),
  ...walkFiles('dist'),
  ...(fs.existsSync('index.html') ? ['index.html'] : []),
];

for (const file of filesToScan) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of FORBIDDEN_FRONTEND_PATTERNS) {
    if (pattern.test(content)) {
      console.error(`SECURITY VIOLATION: Pattern ${pattern} matched in ${file}`);
      violations += 1;
    }
  }
}

if (violations > 0) {
  process.exit(1);
}

console.log(`Secret scan passed (${filesToScan.length} files checked, 0 confidential keys exposed).`);
