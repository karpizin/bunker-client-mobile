// Drives the app on the emulator the way a person does: signs in, opens the
// settings, asks for an invitation and opens the system's list of apps for it.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function screen() {
  adb('shell', 'rm', '-f', '/sdcard/window.xml'); // a failed dump leaves the old one
  adb('shell', 'uiautomator', 'dump', '/sdcard/window.xml');
  const xml = adb('exec-out', 'cat', '/sdcard/window.xml');
  writeFileSync(join(out, 'window.xml'), xml);
  return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const value = (name) => new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? '';
    const [left, top, right, bottom] = value('bounds').match(/\d+/g).map(Number);
    return { text: value('text') || value('content-desc'), hint: value('hint'), kind: value('class'), x: (left + right) >> 1, y: (top + bottom) >> 1 };
  });
}

function picture(name) {
  writeFileSync(join(out, name), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
}

async function find(what, matches) {
  let last = '';
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      const found = screen().filter(matches);
      if (found.length) return found;
      last = 'other content';
    } catch (error) {
      last = String(error.stderr || error.message).trim(); // the screen may still be moving
    }
    await pause(1500);
  }
  picture('missing.png');
  throw new Error(`not on the screen: ${what} (${last})`);
}

const tap = ({ x, y }) => adb('shell', 'input', 'tap', String(x), String(y));
const says = (text) => (node) => node.text.includes(text);

async function type(field, text) {
  tap(field);
  await pause(1000);
  adb('shell', 'input', 'text', text);
  adb('shell', 'input', 'keyevent', '111'); // hides the keyboard
  await pause(1000);
}

await type((await find('the sign-in form', (node) => node.kind.endsWith('EditText')))[0], 'owner');
await type((await find('the password field', (node) => node.kind.endsWith('EditText')))[1], 'smoke-password');
tap((await find('the sign-in button', (node) => node.text === 'Войти'))[0]);
tap((await find('the settings tab', says('Настройки')))[0]);
tap((await find('the invite button', says('Пригласить человека')))[0]);
await find('the invitation code', says('7KQ2-M9XT-4RBW'));
picture('invite.png');
tap((await find('the send button', (node) => node.text === 'Отправить'))[0]);
await pause(4000);
const focus = adb('shell', 'dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|mResumedActivity).*/)?.[0] ?? '';
if (!/chooser|resolver/i.test(focus)) throw new Error(`the list of apps did not open: ${focus}`);
if (!readFileSync(join(out, 'node.log'), 'utf8').includes('POST /v1/auth/invites origin=https://localhost')) {
  throw new Error('the node was not asked for an invitation');
}
console.log('the owner signed in and got an invitation to send');
