'use strict';

/**
 * 新建一篇感悟：node scripts/new.js "标题" --tags 生活,读书 --mood 🌤
 * 也可以只写 node scripts/new.js 然后跟着提示输入。
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = path.resolve(__dirname, '..');
const ENTRIES_DIR = path.join(ROOT, 'entries');

function pad(n) {
  return String(n).padStart(2, '0');
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function slug(text) {
  return String(text)
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 50);
}

function parseArgs(argv) {
  const args = { title: '', tags: '', mood: '', _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--tags' || arg === '-t') args.tags = argv[++i] || '';
    else if (arg === '--mood' || arg === '-m') args.mood = argv[++i] || '';
    else if (arg === '--help' || arg === '-h') args.help = true;
    else args._.push(arg);
  }
  if (!args.title) args.title = args._.join(' ').trim();
  return args;
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function uniqueFile(base) {
  let candidate = path.join(ENTRIES_DIR, `${base}.md`);
  let n = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(ENTRIES_DIR, `${base}-${n}.md`);
    n += 1;
  }
  return candidate;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(`用法：
  node scripts/new.js "标题" [--tags 生活,读书] [--mood 🌤]

例子：
  node scripts/new.js "关于早睡这件事" --tags 生活,习惯 --mood 🌙`);
    return;
  }

  let title = args.title;
  if (!title) title = await ask('这篇感悟的标题：');
  if (!title) {
    console.error('没有标题就不写了，下次见。');
    process.exitCode = 1;
    return;
  }

  let tagList = args.tags;
  if (!tagList && process.stdin.isTTY && !args.title) {
    tagList = await ask('标签（用逗号分隔，可以留空）：');
  }

  const tags = String(tagList || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);

  fs.mkdirSync(ENTRIES_DIR, { recursive: true });
  const file = uniqueFile(`${today()}-${slug(title) || 'note'}`);

  const lines = ['---', `title: ${title}`, `date: ${today()}`];
  if (tags.length) lines.push(`tags: [${tags.join(', ')}]`);
  if (args.mood) lines.push(`mood: ${args.mood}`);
  lines.push('---', '', '');

  fs.writeFileSync(file, lines.join('\n'), 'utf8');

  console.log(`✓ 已创建 ${path.relative(ROOT, file)}`);
  console.log('  写好之后运行 npm run build（或者直接 git push，Actions 会自动构建）');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
