import type { AccentId, CustomTextPreset, QuoteItem } from '../types';

export const DURATIONS = [15, 30, 60, 120] as const;
export const WORD_TARGETS = [10, 25, 50, 100] as const;
export const SOUND_PACKS = ['off', 'click', 'thock', 'typewriter', 'beep'] as const;
export const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'] as const;

export const ACCENTS: { id: AccentId; label: string; color: string; hover: string }[] = [
  { id: 'sage', label: 'Jade', color: '#0e9384', hover: '#24b2a1' },
  { id: 'ocean', label: 'Fjord', color: '#2e78b8', hover: '#4c94d1' },
  { id: 'violet', label: 'Iris', color: '#6e65c8', hover: '#8b83db' },
  { id: 'amber', label: 'Ochre', color: '#b7822b', hover: '#cf9a42' },
  { id: 'ember', label: 'Clay', color: '#c45b4a', hover: '#d67464' },
];

export { CURATED_ENGLISH_WORDS as ENGLISH_WORDS } from './englishWords';

export const CODE_WORDS: string[] = [
  'const', 'let', 'function', 'return', 'async', 'await', 'export', 'import', 'default', 'interface',
  'type', 'enum', 'class', 'extends', 'implements', 'private', 'public', 'readonly', 'static', 'void',
  'boolean', 'string', 'number', 'null', 'undefined', 'unknown', 'never', 'promise', 'record', 'partial',
  'array', 'object', 'map', 'set', 'filter', 'reduce', 'forEach', 'splice', 'slice', 'concat',
  'find', 'some', 'every', 'includes', 'indexOf', 'trim', 'split', 'join', 'replace', 'match',
  'fetch', 'response', 'status', 'headers', 'json', 'parse', 'stringify', 'try', 'catch', 'finally',
  'throw', 'error', 'switch', 'case', 'break', 'continue', 'while', 'yield', 'typeof', 'keyof',
  'useState', 'useEffect', 'useMemo', 'useRef', 'callback', 'handler', 'event', 'target', 'value', 'props',
  'state', 'render', 'mount', 'update', 'window', 'document', 'query', 'params', 'route', 'schema',
  'table', 'index', 'cursor', 'stream', 'buffer', 'socket', 'worker', 'thread', 'cache', 'token',
  'def', 'lambda', 'range', 'tuple', 'dict', 'self', 'true', 'false', 'none', 'else',
  'elif', 'except', 'with', 'open', 'close', 'read', 'write', 'print', 'assert', 'pytest',
  'git', 'commit', 'merge', 'rebase', 'branch', 'stash', 'diff', 'push', 'pull', 'clone',
  'docker', 'build', 'deploy', 'linux', 'chmod', 'grep', 'curl', 'node', 'vite', 'config',
  '()=>{}', '===', '!==', '=>', '&&', '||', '??', '?.', '++', '+=',
  'foo()', 'bar[]', 'i++', 'x=0', 'fn(a,b)', 'arr[0]', 'obj.id', 'req.body', 'res.send', 'Math.max',
];

export const QUOTES: QuoteItem[] = [
  {
    id: 'q1',
    text: 'Simplicity is about subtracting the obvious and adding the meaningful.',
    author: 'John Maeda',
    length: 'short',
  },
  {
    id: 'q2',
    text: 'First, solve the problem. Then, write the code.',
    author: 'John Johnson',
    length: 'short',
  },
  {
    id: 'q3',
    text: 'Well begun is half done, and steady rhythm finishes the rest.',
    author: 'Adapted proverb',
    length: 'short',
  },
  {
    id: 'q4',
    text: 'Programs must be written for people to read, and only incidentally for machines to execute.',
    author: 'Harold Abelson',
    length: 'short',
  },
  {
    id: 'q5',
    text: 'Good design is as little design as possible. Less, but better, because it concentrates on the essential aspects.',
    author: 'Dieter Rams',
    length: 'medium',
  },
  {
    id: 'q6',
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit built one calm keystroke at a time.',
    author: 'Will Durant',
    length: 'medium',
  },
  {
    id: 'q7',
    text: 'The details are not the details. They make the design. Every pause, margin, and curve carries quiet intent.',
    author: 'Charles Eames',
    length: 'medium',
  },
  {
    id: 'q8',
    text: 'Optimism is an occupational hazard of programming; feedback is the treatment. Small iterations beat grand guesses.',
    author: 'Kent Beck',
    length: 'medium',
  },
  {
    id: 'q9',
    text: 'It is not enough to be busy; so are the ants. The question is: what are we busy about when we sit down to focus?',
    author: 'Henry David Thoreau',
    length: 'medium',
  },
  {
    id: 'q10',
    text: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand without losing the thread of the idea.',
    author: 'Martin Fowler',
    length: 'long',
  },
  {
    id: 'q11',
    text: 'Amateurs sit and wait for inspiration, the rest of us just get up and go to work. Most breakthroughs arrive only after the fingers are already moving across the keyboard.',
    author: 'Stephen King',
    length: 'long',
  },
  {
    id: 'q12',
    text: 'Precision and speed are rarely rivals in the long run. When your hands learn where to rest and your eyes stay one word ahead, accuracy pulls speed upward effortlessly.',
    author: 'Cadence notes',
    length: 'long',
  },
  {
    id: 'q13',
    text: 'There is a kind of quiet satisfaction in a well-tuned tool. Whether it is a mechanical switch, a sharp chisel, or a clean page, nothing fights you while you work.',
    author: 'Workshop journal',
    length: 'long',
  },
  {
    id: 'q14',
    text: 'Focus is a matter of deciding what things you are not going to do. Remove the noise, lower the lights, keep your hands home, and finish what is in front of you.',
    author: 'John Carmack',
    length: 'long',
  },
];

export const CUSTOM_PRESETS: CustomTextPreset[] = [
  {
    id: 'pangrams',
    title: 'Pangrams',
    text: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. Sphinx of black quartz, judge my vow.',
  },
  {
    id: 'typescript',
    title: 'TypeScript snippet',
    text: 'export function clamp(value: number, min: number, max: number): number { return Math.min(Math.max(value, min), max); }',
  },
  {
    id: 'prose',
    title: 'Morning coffee',
    text: 'Early light settled across the wooden desk while the kettle began to hum. I opened the window an inch, let the cool air move through the room, and began to write.',
  },
];
