/**
 * Every source file must be clean UTF-8. Phase 3 left a few Windows-1252 characters
 * that showed as a replacement mark on the phone. Plain JS so it can use Node's fs.
 */
const fs = require('fs');
const path = require('path');

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? files(p) : /\.(ts|tsx|js)$/.test(d.name) ? [p] : [];
  });
}

describe('source files', () => {
  it('are valid UTF-8 with no replacement characters', () => {
    const bad = files(path.join(__dirname, '..', 'src')).filter((f) => {
      const buf = fs.readFileSync(f);
      const text = buf.toString('utf8');
      return text.includes('\uFFFD') || !Buffer.from(text, 'utf8').equals(buf);
    });
    expect(bad).toEqual([]);
  });
});
