import { bus, isDark } from './env';
import { surprise } from './surprise';
import './shell.css';

const en = () => document.body.dataset.lang === 'en';
const local = (zh: string, english: string) => (en() ? english : zh);
const home = () => document.body.dataset.home || '/';
const shell = document.createElement('dialog');
shell.className = 'shell';
shell.setAttribute('aria-labelledby', 'shell-label');
shell.innerHTML = `<header><b aria-hidden="true">&gt;_&lt;</b><strong id="shell-label">AlpaCat Shell</strong><button type="button"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6"/></svg></button></header>
<div role="log" tabindex="0"></div>
<form><label for="command" translate="no">guest<span>@AlpaCat</span>:~$</label><input id="command" autofocus autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="180"/></form>`;
document.body.append(shell);
const input = shell.querySelector('input')!;
const log = shell.querySelector<HTMLElement>('[role=log]')!;
const close = () => {
  shell.close();
  // WebKit 有时会让已关闭的输入框继续接收下一次快捷键。
  if (document.activeElement === input) input.blur();
};
const commandsUsed: string[] = [];
let cursor = 0;
let midnight = false;
function print(value: string, kind = '') {
  const row = document.createElement('div');
  row.className = kind;
  row.textContent = value;
  log.append(row);
  while (log.childElementCount > 100) log.firstChild?.remove();
  log.scrollTop = log.scrollHeight;
}
export function openShell() {
  if (shell.open) return;
  shell.querySelector('button')!.ariaLabel = local('关闭终端', 'Close shell');
  input.ariaLabel = local('输入命令', 'Command');
  if (!log.childElementCount) {
    print(local('欢迎来到 ~/AlpaCat。', 'Welcome to ~/AlpaCat.'), 'welcome');
    print(local('输入 help 查看命令，按 Esc 退出。', 'Type help to explore. Press Esc to close.'), 'hint');
  }
  const now = new Date();
  if (!midnight && now.getHours() >= 2 && now.getHours() < 6) {
    print(`It's ${now.toTimeString().slice(0, 5)} AM. Still debugging the universe?`);
    midnight = true;
  }
  shell.showModal();
  input.focus({ preventScroll: true });
  cursor = commandsUsed.length;
  log.scrollTop = log.scrollHeight;
}
const commands = [
  'help',
  'whoami',
  'ls',
  'cd',
  'cat README.md',
  'git log',
  'theme',
  'lang',
  'shuffle',
  'reset',
  'dino',
  'version',
  'clear',
  'exit',
];
function help() {
  const zh = [
    '显示命令',
    '个人简介',
    '列出栏目',
    '前往栏目或首页',
    '阅读自述',
    '最近动态',
    '切换明暗',
    '切换语言',
    '换一张插画',
    '重置点阵',
    '启动小恐龙',
    '构建版本',
    '清屏',
    '退出',
  ];
  const english = [
    'Show commands',
    'About me',
    'List sections',
    'Go to section or home',
    'Read bio',
    'Recent news',
    'Set theme',
    'Set language',
    'New artwork',
    'Reset dots',
    'Play runner',
    'Build info',
    'Clear screen',
    'Close shell',
  ];
  const args: Record<string, string> = { cd: ' <dir> | ~', theme: ' light|dark', lang: ' zh|en' };
  print(commands.map((c, i) => (c + (args[c] || '')).padEnd(20) + (en() ? english : zh)[i]).join('\n'));
}
async function profile() {
  if (document.body.dataset.page === 'home') return document;
  const response = await fetch(home());
  if (!response.ok) throw new Error();
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
async function execute(line: string) {
  const cmd = line.toLowerCase().replace(/\s+/g, ' ');
  const dirs = Array.from(document.querySelectorAll<HTMLElement>('.nav [data-id]'), (el) => el.dataset.id!);
  if (cmd === 'help') return help();
  if (cmd === 'exit') return close();
  if (cmd === 'clear') return log.replaceChildren();
  if (cmd === 'ls') return print(dirs.map((d) => `${d}/`).join('  '));
  if (cmd === 'cd' || cmd.startsWith('cd ')) {
    const dest = cmd.slice(3).replace(/\/$/, '');
    if (!dest || dest === '~' || dest === '..' || dest === '~/alpacat') {
      close();
      if (document.body.dataset.page === 'home') {
        if (location.hash) window.history.replaceState(null, '', home());
        scrollTo({ top: 0 });
      } else location.assign(home());
      return;
    }
    if (!dirs.includes(dest)) return print('cd: no such directory', 'hint');
    close();
    location.assign(`${home()}#${dest}`);
    return;
  }
  if (cmd === 'whoami' || cmd === 'cat readme.md' || cmd === 'git log') {
    const page = await profile();
    if (cmd === 'git log') {
      for (const li of page.querySelectorAll<HTMLElement>('#news-list li')) {
        print(`commit news/${li.dataset.entry}  ·  ${li.querySelector('time')?.textContent}`, 'commit');
        print(li.querySelector('span')!.textContent!.trim());
      }
    } else {
      const nodes = page.querySelectorAll(
        cmd === 'whoami' ? '.name,.role,.hero .prose p:first-child' : '.name,.role,.hero .prose p',
      );
      print(Array.from(nodes, (el) => el.textContent!.trim().replace(/\s*·\s*/, ' · ')).join('\n'));
    }
    return;
  }
  if (cmd === 'theme dark' || cmd === 'theme light') {
    if (isDark() !== cmd.endsWith('dark')) document.getElementById('theme')?.click();
    return print(cmd.slice(6));
  }
  if (cmd === 'lang zh' || cmd === 'lang en') {
    const lang = document.querySelector<HTMLAnchorElement>('[data-lang-switch]');
    if (document.body.dataset.lang === cmd.slice(5)) return print(cmd.slice(5));
    if (!lang) return print('Language unavailable');
    close();
    lang.click();
    return;
  }
  if (cmd === 'reset') {
    close();
    const el = document.querySelector<HTMLElement>('[data-reset]');
    const r = el?.getBoundingClientRect();
    surprise(el && r && r.top > 0 && r.bottom < innerHeight ? el : document.body);
    return;
  }
  if (cmd === 'shuffle') {
    const button = document.querySelector<HTMLButtonElement>('#shuffle:not([hidden])');
    if (!button)
      return print(local('请先用 cd ~ 回到有插画的首页。', 'Use cd ~ to visit the gallery on the homepage.'));
    close();
    button.click();
    return;
  }
  if (cmd === 'dino') {
    close();
    bus.startRunner();
    return;
  }
  if (cmd === 'version') return print(`AlpaCat · ${document.body.dataset.build}\nBuilt with Astro & curiosity.`);
  const secrets = new Map([
    ['cat', 'Meow.'],
    ['uptime', 'Still learning.'],
    ['meaning-of-life', '42'],
    ['philosophy', local('有趣、有用、优雅。', 'Interesting, useful, elegant.')],
    ['sudo make me a sandwich', 'Okay. 🥪'],
  ]);
  print(secrets.get(cmd) ?? local('没有这个命令，试试 help。', 'Command not found. Try help.'));
}

shell.querySelector('button')!.onclick = close;
let backdropPress = false;
shell.addEventListener('pointerdown', (e) => {
  backdropPress = e.target === shell;
});
shell.addEventListener('click', (e) => {
  if (e.target !== shell || !backdropPress) return;
  const r = shell.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
shell.addEventListener('close', () => {
  input.value = '';
  backdropPress = false;
});
input.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if ((e.key === '`' || e.key === '~') && !input.value) {
    e.preventDefault();
    close();
    return;
  }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    cursor = Math.max(0, Math.min(commandsUsed.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = commandsUsed[cursor] || '';
  }
  if (e.key === 'Tab' && !e.shiftKey && input.value) {
    const matches = commands.filter((c) => c.startsWith(input.value));
    if (matches.length === 1 && matches[0] !== input.value) {
      e.preventDefault();
      input.value = matches[0];
    }
  }
});
shell.querySelector('form')!.onsubmit = async (e) => {
  e.preventDefault();
  const line = input.value.trim();
  if (!line || input.readOnly) return;
  commandsUsed.push(line);
  if (commandsUsed.length > 50) commandsUsed.shift();
  cursor = commandsUsed.length;
  print(`~ $ ${line}`, 'command');
  input.value = '';
  const remote = document.body.dataset.page !== 'home' && /^(git log|cat readme\.md|whoami)$/i.test(line);
  if (remote) input.readOnly = true;
  try {
    await execute(line);
  } catch {
    print(local('暂时无法读取内容。', 'Unable to load content.'));
  } finally {
    if (remote) input.readOnly = false;
  }
};
