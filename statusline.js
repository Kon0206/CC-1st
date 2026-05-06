#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

let raw = '';
try {
  raw = fs.readFileSync(0, 'utf8');
} catch (_) {}

let data = {};
try { data = JSON.parse(raw || '{}'); } catch (_) {}

const cwd = data.cwd || data.workspace?.current_dir || process.cwd();
const modelName = data.model?.display_name || data.model?.id || 'unknown';

const shortCwd = (() => {
  const home = process.env.HOME || process.env.USERPROFILE || '';
  const norm = cwd.replace(/\\/g, '/');
  const normHome = home.replace(/\\/g, '/');
  if (normHome && norm.toLowerCase().startsWith(normHome.toLowerCase())) {
    return '~' + norm.slice(normHome.length);
  }
  return norm;
})();

function getContextLeftPercent() {
  const tp = data.transcript_path;
  if (!tp || !fs.existsSync(tp)) return null;

  let content;
  try { content = fs.readFileSync(tp, 'utf8'); } catch { return null; }
  const lines = content.split(/\r?\n/).filter(Boolean);

  let usage = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(lines[i]);
      const u = obj?.message?.usage;
      if (u && (u.input_tokens != null || u.cache_read_input_tokens != null)) {
        usage = u;
        break;
      }
    } catch (_) {}
  }
  if (!usage) return null;

  const used =
    (usage.input_tokens || 0) +
    (usage.cache_read_input_tokens || 0) +
    (usage.cache_creation_input_tokens || 0);

  const id = (data.model?.id || '').toLowerCase();
  const max = id.includes('1m') ? 1_000_000 : 200_000;

  const pct = Math.max(0, Math.min(100, ((max - used) / max) * 100));
  return pct;
}

const pct = getContextLeftPercent();
const ctxStr = pct == null ? '' : ` | ctx: ${pct.toFixed(0)}% left`;

process.stdout.write(`${shortCwd} | ${modelName}${ctxStr}`);
