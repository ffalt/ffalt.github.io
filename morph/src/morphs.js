import { Lunicode } from './lunicode.js';

const chars = text => [...text];
const reverse = text => chars(text).reverse().join('');
const randomItem = array => array[Math.floor(array.length * Math.random())];
const randomInt = max => Math.floor(Math.random() * max);
const toId = name => name.toLowerCase().replace(/ /g, '_');

class Morph {
	constructor({ name, info, input, sample }, morph) {
		this.name = name;
		this.id = toId(name);
		this.info = info;
		this.input = input || 'any string';
		this.sample = sample;
		this.morph = morph;
	}
}

function charMorph(definition, charToChars, final) {
	return new Morph(definition, text => {
		const result = chars(text).map(charToChars).join('');
		return final ? final(result) : result;
	});
}

function alphabetMorph(alphabet) {
	return charMorph(
		alphabet,
		c => {
			const key = alphabet.lowercase ? c.toLowerCase() : c;
			return alphabet.entries[key] ?? key;
		},
		text => (alphabet.reverse ? reverse(text) : text)
	);
}

function mapAlphabetMorph(alphabet) {
	return charMorph(
		alphabet,
		c => {
			const key = alphabet.lowercase ? c.toLowerCase() : c;
			const choices = alphabet.entries[key];
			return choices ? randomItem(choices) : key;
		},
		text => (alphabet.reverse ? reverse(text) : text)
	);
}

// Characters whose offset target is a reserved hole in the Mathematical Alphanumeric
// Symbols block; Unicode put the real glyph in the Letterlike Symbols block instead.
const OFFSET_EXCEPTIONS = {
	'1d455': '210e', '1d49d': '212c', '1d4a0': '2130', '1d4a1': '2131', '1d4a3': '210b',
	'1d4a4': '2110', '1d4a7': '2112', '1d4a8': '2133', '1d4ad': '211b', '1d4ba': '212f',
	'1d4bc': '210a', '1d4c4': '2134', '1d506': '212d', '1d50b': '210c', '1d50c': '2111',
	'1d515': '211c', '1d51d': '2128', '1d53a': '2102', '1d53f': '210d', '1d545': '2115',
	'1d547': '2119', '1d548': '211a', '1d549': '211d', '1d551': '2124'
};

function offsetMorph(definition) {
	const morph = charMorph(definition, c => {
		const { offset } = morph.options;
		if (offset === 0) return c;
		const code = c.charCodeAt(0);
		const inLetterRange = code > 64 && code < 123;
		if (!inLetterRange && !(code > 32 && offset < 100000)) return c;
		const metaOffset = offset > 100000 && code > 96 && code < 123 ? -6 : 0;
		const target = (offset + code + metaOffset).toString(16);
		return String.fromCodePoint(parseInt(OFFSET_EXCEPTIONS[target] ?? target, 16));
	});
	morph.info = definition.info || { name: 'twitalics', link: 'https://mothereff.in/twitalics' };
	morph.options = { offset: definition.offset };
	return morph;
}

function offsetGroupMorph(group) {
	const morph = offsetMorph({ name: group.name, offset: group.default, info: group.info });
	const options = morph.options;
	if (group.bold) { options.hasBold = true; options.bold = false; }
	if (group.italic) { options.hasItalic = true; options.italic = false; }
	options.hasVariations = Boolean(options.hasBold || options.hasItalic);
	options.template = 'offset';

	const base = morph.morph;
	morph.morph = text => {
		if (options.hasBold && options.bold && options.hasItalic && options.italic) options.offset = group.bolditalic;
		else if (options.hasBold && options.bold) options.offset = group.bold;
		else if (options.hasItalic && options.italic) options.offset = group.italic;
		else options.offset = group.default;
		return base(text);
	};
	return morph;
}

function breezah() {
	return new Morph({ name: 'Breezah' }, text =>
		chars(text).map((c, i) => (i % 2 ? c : c.toUpperCase())).join(''));
}

// Stacks one combining mark on every character, spaces included, so the line runs
// unbroken across words. Marks are written as escapes, never as bare characters.
function combiningMorph(name, mark) {
	return charMorph({ name }, c => c + mark);
}

function zalgoMorph(marks) {
	const options = {
		up: true, mid: false, down: true,
		num_up: 2, num_mid: 1, num_down: 2,
		modes: ['mini', 'normal', 'maxi'],
		template: 'zalgo'
	};
	const pile = (count, table) => {
		let out = '';
		for (let i = 0; i < count; i++) out += randomItem(table);
		return out;
	};
	const morph = charMorph({ name: 'Zalgo', info: marks.info }, c =>
		c +
		(options.up ? pile(options.num_up, marks.up) : '') +
		(options.mid ? pile(options.num_mid, marks.mid) : '') +
		(options.down ? pile(options.num_down, marks.down) : ''));
	morph.options = options;
	morph.randomize = mode => {
		if (mode === 'mini') {
			options.num_up = Math.round(randomInt(8) / 2) + 1;
			options.num_mid = Math.round(randomInt(2) / 2);
			options.num_down = Math.round(randomInt(8) / 2) + 1;
		} else if (mode === 'normal') {
			options.num_up = Math.round(randomInt(16) / 2) + 1;
			options.num_mid = Math.round(randomInt(6) / 2);
			options.num_down = Math.round(randomInt(16) / 2) + 1;
		} else {
			options.num_up = Math.round(randomInt(64) / 4) + 3;
			options.num_mid = Math.round(randomInt(16) / 4) + 1;
			options.num_down = Math.round(randomInt(64) / 4) + 3;
		}
	};
	return morph;
}

function ligatureMorph(ligatures) {
	const options = { goal: ligatures.goal, insensitive: false };
	const morph = new Morph({ name: 'Ligature', info: ligatures.info }, text => {
		const flags = options.insensitive ? 'gi' : 'g';
		for (const entry of ligatures.entries) {
			text = text.replace(new RegExp(entry.regex, flags), entry.u);
			if (text.length <= options.goal) return text;
		}
		return text;
	});
	morph.options = options;
	return morph;
}

const BAR_BLOCKS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

function barsTool() {
	return new Morph(
		{ name: 'Bars', input: 'comma-separated numbers e.g. -5, 3.3, 5, 30', sample: '10, 30, 60, 100, 40, 20' },
		text => {
			let min = 0;
			let max = null;
			const values = (text || '').split(',')
				.map(s => parseInt(s, 10))
				.filter(n => !isNaN(n));
			for (const n of values) {
				min = Math.min(min, n);
				max = max === null ? n : Math.max(max, n);
			}
			const range = max - min;
			return values
				.map(n => BAR_BLOCKS[Math.min(7, Math.max(0, Math.floor((n - min) / (range / 100) / 12.5)))])
				.join(' ');
		}
	);
}

// The table stays in ASCII so it can be read; the output uses the typographic
// middle dot and minus sign, which render in 165 and 148 fonts respectively.
const MORSE = {
	a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....',
	i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.',
	q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-',
	y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
	5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.'
};
const MORSE_DOT = '\u00B7';
const MORSE_DASH = '\u2212';

function morseMorph() {
	return new Morph({ name: 'Morse', info: { name: 'Morse code', link: 'https://en.wikipedia.org/wiki/Morse_code' } },
		text => text.toLowerCase().split('\n').map(line => line
			.split(/ +/)
			.map(word => [...word]
				.map(c => (MORSE[c] ?? c).replace(/\./g, MORSE_DOT).replace(/-/g, MORSE_DASH))
				.join(' '))
			.join(' / ')
		).join('\n'));
}

// Letter-spacing, the way it is done when there is no CSS to do it with.
function spacedMorph() {
	return new Morph({ name: 'Spaced' },
		text => text.split('\n').map(line => [...line].join(' ')).join('\n'));
}

// Reverses the word order while leaving the words themselves readable, which the
// character-level Reverse and Flip cannot do.
function reverseWordsMorph() {
	return new Morph({ name: 'Reverse Words' },
		text => text.split('\n').map(line => line.split(/( +)/).reverse().join('')).join('\n'));
}

// Lunicode is vendored third-party code that walks UTF-16 code units, so astral
// characters would come back as broken surrogate halves. Swap them for unused
// Private Use Area stand-ins, which no Lunicode map touches, and swap them back.
function encodeAstralSafe(text, encode) {
	const astral = [...new Set([...text].filter(c => c.codePointAt(0) > 0xffff))];
	if (astral.length === 0) return encode(text);
	const toAstral = new Map();
	let code = 0xe000;
	for (const c of astral) {
		while (code <= 0xf8ff && text.includes(String.fromCharCode(code))) code++;
		if (code > 0xf8ff) return encode(text);
		toAstral.set(String.fromCharCode(code++), c);
	}
	const toStandIn = new Map([...toAstral].map(([standIn, c]) => [c, standIn]));
	const masked = [...text].map(c => toStandIn.get(c) ?? c).join('');
	return [...encode(masked)].map(c => toAstral.get(c) ?? c).join('');
}

const numbers = text => (text || '').split(/[,;\s]+/).map(Number).filter(n => Number.isFinite(n));

const extent = values => {
	const max = Math.max(...values);
	const base = Math.min(0, ...values);
	return { base, span: max - base || 1 };
};

// A Braille cell is two columns of four dots, so it plots twice as many points per
// character as the block bars do. Bits run bottom to top in each column.
const BRAILLE_COLUMNS = [[0x40, 0x04, 0x02, 0x01], [0x80, 0x20, 0x10, 0x08]];

function brailleTool() {
	return new Morph({
		name: 'Braille Plot',
		input: 'comma-separated numbers',
		sample: '3, 9, 4, 12, 7, 2, 11, 5, 8, 1, 6, 10, 4, 13, 6, 9'
	}, text => {
		const values = numbers(text);
		if (!values.length) return '';
		const { base, span } = extent(values);
		const height = n => Math.min(4, Math.max(1, Math.ceil(((n - base) / span) * 4)));
		let out = '';
		for (let i = 0; i < values.length; i += 2) {
			let bits = 0;
			for (const [column, value] of [[0, values[i]], [1, values[i + 1]]]) {
				if (value === undefined) continue;
				for (let dot = 0; dot < height(value); dot++) bits |= BRAILLE_COLUMNS[column][dot];
			}
			out += String.fromCodePoint(0x2800 + bits);
		}
		return out;
	});
}

// Eighth blocks let a bar end partway through a character, so short series do not
// all round to the same length.
const EIGHTHS = ['', '\u258F', '\u258E', '\u258D', '\u258C', '\u258B', '\u258A', '\u2589'];
const FULL_BLOCK = '\u2588';

function barChartTool(width = 24) {
	return new Morph({
		name: 'Bar Chart',
		input: 'comma-separated numbers, one bar per line',
		sample: '10, 30, 60, 100, 40, 20'
	}, text => {
		const values = numbers(text);
		if (!values.length) return '';
		const { base, span } = extent(values);
		const labels = values.map(String);
		const pad = Math.max(...labels.map(l => l.length));
		return values.map((value, i) => {
			const cells = ((value - base) / span) * width;
			let full = Math.floor(cells);
			let eighth = Math.round((cells - full) * 8);
			if (eighth === 8) { full += 1; eighth = 0; }
			return `${labels[i].padStart(pad)} \u2502${FULL_BLOCK.repeat(full)}${EIGHTHS[eighth]}`;
		}).join('\n');
	});
}

// Written in the 2014 source as utils.unicodeEscape and never wired to anything.
// Restored here, with astral characters as \u{...} rather than surrogate halves.
function escapeTool() {
	return new Morph({
		name: 'Escape',
		input: 'any string',
		sample: 'Gr\u00fc\u00dfe \u{1F44B} \u2211 x\u00b2'
	}, text => [...text].map(c => {
		if (c === '\n') return c;
		const cp = c.codePointAt(0);
		if (cp >= 0x20 && cp <= 0x7e) return c;
		return cp > 0xffff
			? `\\u{${cp.toString(16).toUpperCase()}}`
			: `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`;
	}).join(''));
}

// The inverse of Zalgo: decompose, drop every combining mark, put back together.
// It flattens accents as well, so caf\u00e9 comes back as cafe.
function stripMarksTool() {
	return new Morph({
		name: 'Strip Marks',
		input: 'any string',
		sample: 'Z\u0338a\u0327l\u0353g\u0346o\u0355 \u2014 na\u00efve caf\u00e9'
	}, text => text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC'));
}

function normalizeTool() {
	const options = { template: 'choice', label: 'Form', choices: ['NFC', 'NFD', 'NFKC', 'NFKD'], value: 'NFC' };
	const morph = new Morph({
		name: 'Normalize',
		input: 'any string',
		sample: 'caf\u00e9 vs cafe\u0301 \u2014 \uFB01 \u2075 \u33A1'
	}, text => text.normalize(options.value));
	morph.options = options;
	return morph;
}

// Padding a box by code points is wrong for exactly the text this app produces:
// Zalgo is many code points but one column, and Fullwide is one code point but two.
// Count grapheme clusters, and give East Asian wide and fullwidth forms two columns.
const WIDE_RANGES = [
	[0x1100, 0x115f], [0x2e80, 0x303e], [0x3041, 0x33ff], [0x3400, 0x4dbf],
	[0x4e00, 0x9fff], [0xa000, 0xa4cf], [0xac00, 0xd7a3], [0xf900, 0xfaff],
	[0xfe10, 0xfe19], [0xfe30, 0xfe6f], [0xff00, 0xff60], [0xffe0, 0xffe6],
	[0x1f300, 0x1f64f], [0x1f900, 0x1f9ff], [0x20000, 0x3fffd]
];

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;

const clusters = text => segmenter
	? [...segmenter.segment(text)].map(part => part.segment)
	: [...text];

export function displayWidth(text) {
	return clusters(text).reduce((width, cluster) => {
		const cp = cluster.codePointAt(0);
		return width + (WIDE_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi) ? 2 : 1);
	}, 0);
}

const BOX_STYLES = {
	light: '\u250C\u2500\u2510\u2502\u2514\u2518',
	heavy: '\u250F\u2501\u2513\u2503\u2517\u251B',
	double: '\u2554\u2550\u2557\u2551\u255A\u255D',
	round: '\u256D\u2500\u256E\u2502\u2570\u256F'
};

function boxTool() {
	const options = { template: 'choice', label: 'Style', choices: Object.keys(BOX_STYLES), value: 'light' };
	const morph = new Morph({
		name: 'Box',
		input: 'any text, framed line by line',
		sample: 'ffalt\n\u0917\u0930\u092e \u092e\u0938\u093e\u0932\u093e'
	}, text => {
		const [tl, h, tr, v, bl, br] = [...BOX_STYLES[options.value]];
		const lines = text.split('\n');
		const width = Math.max(...lines.map(displayWidth));
		const rule = h.repeat(width + 2);
		return [
			tl + rule + tr,
			...lines.map(line => `${v} ${line}${' '.repeat(width - displayWidth(line))} ${v}`),
			bl + rule + br
		].join('\n');
	});
	morph.options = options;
	return morph;
}

function lunicodeMorph(name, tool) {
	return new Morph(
		{ name, info: { name: 'Lunicode', link: 'http://lunicode.com/' } },
		text => encodeAstralSafe(text, t => tool.encode(t))
	);
}

export function buildTypefaces(data) {
	const morphs = [
		...data.alphabets.map(alphabetMorph),
		breezah(),
		combiningMorph('Striked Out', '\u0336'),
		zalgoMorph(data.zalgo),
		ligatureMorph(data.ligatures),
		...data.offsets.single.map(offsetMorph),
		...data.offsets.groups.map(offsetGroupMorph),
		...data.maps.map(mapAlphabetMorph),
		// added after the port, so they sit after everything the 2014 app shipped
		...data.additions.map(alphabetMorph),
		combiningMorph('Underline', '\u0332'),
		combiningMorph('Overline', '\u0305'),
		combiningMorph('Slashed', '\u0338'),
		morseMorph(),
		spacedMorph(),
		reverseWordsMorph()
	];
	const luni = new Lunicode();
	// Lunicode's squares/roundsquares are deliberately left out: they emit enclosing
	// combining marks (U+20DE, U+20E3) that no font composes with Latin letters, so they
	// never rendered. The Squared and Negative Squared alphabets do the same job with
	// precomposed code points.
	for (const [name, key] of [
		['Flip 180', 'flip'], ['Mirror', 'mirror'], ['Bubbles', 'bubbles'],
		['Bent', 'bent'], ['Tiny', 'tiny']
	]) morphs.push(lunicodeMorph(name, luni.tools[key]));
	return morphs;
}

export function buildTools() {
	return [
		barsTool(),
		brailleTool(),
		barChartTool(),
		escapeTool(),
		stripMarksTool(),
		normalizeTool(),
		boxTool()
	];
}

export const DATA_FILES = ['alphabets', 'maps', 'offsets', 'zalgo', 'ligatures', 'additions'];

export async function loadData(base = new URL('../data/', import.meta.url)) {
	const loaded = await Promise.all(
		DATA_FILES.map(name => fetch(new URL(`${name}.json`, base)).then(r => {
			if (!r.ok) throw new Error(`${name}.json: ${r.status}`);
			return r.json();
		}))
	);
	return Object.fromEntries(DATA_FILES.map((name, i) => [name, loaded[i]]));
}
