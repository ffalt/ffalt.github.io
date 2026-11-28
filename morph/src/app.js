import { buildTypefaces, buildTools, loadData } from './morphs.js';

const ICONS = {
	clear: 'M6 1h4l1 1h3v2H2V2h3zm-3 4h10l-1 10H4z',
	copy: 'M5 1h6l3 3v8H5zm-3 3h2v9h7v2H2z'
};

const el = (tag, props = {}, children = []) => {
	const node = Object.assign(document.createElement(tag), props);
	for (const child of [].concat(children)) if (child) node.append(child);
	return node;
};

function iconButton(icon, label, onClick) {
	const button = el('button', { type: 'button', className: 'icon-button', title: label, onclick: onClick });
	button.setAttribute('aria-label', label);
	button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[icon]}"/></svg>`;
	return button;
}

function measure(text) {
	const points = [...text].length;
	return points === text.length ? `${points}` : `${points} cp / ${text.length} utf-16`;
}

let toastTimer;
function showToast(message, duration = 2500) {
	const toast = document.querySelector('.toast');
	toast.textContent = message;
	toast.setAttribute('data-visible', '');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast.removeAttribute('data-visible'), duration);
}

async function copyToClipboard(text) {
	try {
		await navigator.clipboard.writeText(text);
		showToast('Text has been copied.');
	} catch {
		showToast('Could not copy. Select the text and press ctrl+c or cmd+c.', 3500);
	}
}

class MorphInput extends HTMLElement {
	connectedCallback() {
		const id = `input-${Math.random().toString(36).slice(2, 8)}`;
		this.textarea = el('textarea', { id, rows: 8, value: this.initialValue ?? '' });
		this.counter = el('span');
		this.textarea.addEventListener('input', () => this.emit());
		this.append(
			el('div', { className: 'pane-head' }, el('label', { className: 'label', htmlFor: id,
				textContent: `Input · ${this.getAttribute('label') || 'any string'}` })),
			this.textarea,
			el('div', { className: 'pane-foot' }, [
				el('span', { className: 'label' }, this.counter),
				iconButton('clear', 'Clear', () => { this.textarea.value = ''; this.emit(); })
			])
		);
		this.updateCounter();
	}

	get value() { return this.textarea ? this.textarea.value : this.initialValue ?? ''; }
	set value(next) { this.initialValue = next; if (this.textarea) { this.textarea.value = next; this.updateCounter(); } }

	updateCounter() { this.counter.textContent = measure(this.textarea.value); }

	emit() {
		this.updateCounter();
		this.dispatchEvent(new CustomEvent('morph-input', { bubbles: true }));
	}
}

class MorphOutput extends HTMLElement {
	connectedCallback() {
		const id = `output-${Math.random().toString(36).slice(2, 8)}`;
		this.textarea = el('textarea', { id, rows: 8, readOnly: true, className: 'specimen-field' });
		this.counter = el('span');
		this.append(
			el('div', { className: 'pane-head' }, el('label', { className: 'label', htmlFor: id, textContent: 'Output' })),
			this.textarea,
			el('div', { className: 'pane-foot' }, [
				el('span', { className: 'label' }, this.counter),
				iconButton('copy', 'Copy to clipboard', () => copyToClipboard(this.textarea.value))
			])
		);
	}

	set value(next) {
		this.textarea.value = next;
		this.counter.textContent = measure(next);
	}
}

customElements.define('morph-input', MorphInput);
customElements.define('morph-output', MorphOutput);

function selfTitle(morph) {
	if (morph.self === undefined) {
		try {
			const rendered = morph.morph(morph.name);
			morph.self = rendered && rendered !== morph.name ? rendered : null;
		} catch { morph.self = null; }
	}
	return morph.self;
}

function selfName(morph, className) {
	const self = selfTitle(morph);
	const node = el('span', { className, textContent: self ?? morph.name });
	if (self) node.setAttribute('aria-hidden', 'true');
	return node;
}

function checkbox(label, checked, onChange) {
	const input = el('input', { type: 'checkbox', checked, onchange: event => onChange(event.target.checked) });
	return el('label', {}, [input, document.createTextNode(' ' + label)]);
}

function slider(value, onChange) {
	return el('input', {
		type: 'range', min: 0, max: 20, step: 1, value,
		oninput: event => onChange(Number(event.target.value))
	});
}

function renderOptions(morph, onChange) {
	const options = morph.options;
	if (!options || !options.template) return null;
	const grid = el('div', { className: 'options-grid' });

	if (options.template === 'offset') {
		const box = el('div');
		if (options.hasBold) box.append(checkbox('Bold', options.bold, v => { options.bold = v; onChange(); }));
		if (options.hasItalic) box.append(checkbox('Italic', options.italic, v => { options.italic = v; onChange(); }));
		grid.append(box);
	} else if (options.template === 'choice') {
		const group = `choice-${Math.random().toString(36).slice(2, 8)}`;
		const box = el('div', {}, options.choices.map(choice => {
			const radio = el('input', {
				type: 'radio', name: group, value: choice, checked: options.value === choice,
				onchange: () => { options.value = choice; onChange(); }
			});
			return el('label', {}, [radio, document.createTextNode(' ' + choice)]);
		}));
		grid.append(el('div', {}, [el('p', { className: 'label', textContent: options.label }), box]));
	} else if (options.template === 'zalgo') {
		for (const [key, count, label] of [
			['up', 'num_up', 'fuck up going up'],
			['mid', 'num_mid', 'fuck up the middle'],
			['down', 'num_down', 'fuck up going down']
		]) {
			const amount = slider(options[count], v => { options[count] = v; onChange(); });
			grid.append(el('div', {}, [
				checkbox(label, options[key], v => { options[key] = v; onChange(); }),
				amount
			]));
		}
		grid.append(el('div', { className: 'zalgo-presets' }, options.modes.map(mode =>
			el('button', {
				type: 'button', className: 'link-button', textContent: `${mode} fuck up`,
				onclick: () => { morph.randomize(mode); onChange(); }
			}))));
	}

	return el('div', { className: 'options' }, [el('p', { className: 'label', textContent: 'Options' }), grid]);
}

function renderInfo(morph) {
	if (!morph.info) return null;
	const link = el('a', { href: morph.info.link, target: '_blank', rel: 'noopener', textContent: morph.info.name });
	return el('p', { className: 'info' }, [document.createTextNode('Info: '), link]);
}

function renderTabs(items, activeId, hrefFor) {
	return el('ul', { className: 'tabs morph-tabs' }, items.map(item => {
		const link = el('a', { href: hrefFor(item), textContent: item.name });
		if (item.id === activeId) link.setAttribute('aria-current', 'page');
		return el('li', {}, link);
	}));
}

function renderSpecimen(morph, index, total) {
	const head = el('p', { className: 'label' }, [
		document.createTextNode(total > 1 ? 'Typeface' : 'Tool'),
		el('span', { className: 'specimen-index', textContent: `${String(index + 1).padStart(2, '0')} / ${total}` })
	]);
	const parts = [head, el('p', { className: 'specimen-face' }, selfName(morph, ''))];
	if (selfTitle(morph)) parts.push(el('p', { className: 'specimen-plain', textContent: morph.name }));
	return el('header', { className: 'specimen' }, parts);
}

const DEFAULT_TEXT = [
	'To invoke the hive-mind representing chaos.',
	'Invoking the feeling of chaos.',
	'With out order.',
	'The Nezperdian hive-mind of chaos. Zalgo.',
	'He who Waits Behind The Wall.',
	'ZALGO!'
].join('\n');

// Typefaces share one text so they can be compared. Tools do not: a list of numbers
// means nothing to Box, so each tool remembers its own input, seeded from its sample.
const state = { text: DEFAULT_TEXT, toolText: {} };

function singleMorphView({ items, active, hrefFor, read, write }) {
	const input = el('morph-input');
	input.setAttribute('label', active.input);
	input.value = read();
	const output = el('morph-output');

	const update = () => {
		write(input.value);
		output.value = active.morph(input.value);
	};
	input.addEventListener('morph-input', update);

	const view = el('div', {}, [
		renderTabs(items, active.id, hrefFor),
		renderSpecimen(active, items.indexOf(active), items.length),
		el('div', { className: 'panes' }, [input, output]),
		renderOptions(active, update),
		renderInfo(active)
	]);
	queueMicrotask(update);
	return view;
}

function allTypefacesView(typefaces) {
	const input = el('morph-input');
	input.setAttribute('label', 'any string');
	input.value = state.text;

	const rows = typefaces.map(morph => {
		const text = el('div', { className: 'preview-text' });
		const length = el('span', { className: 'label' });
		const row = el('div', { className: 'preview' }, [
			el('div', { className: 'preview-head' }, [
				selfName(morph, 'preview-face'),
				el('span', { className: 'preview-meta' }, [
					el('span', { className: 'label', textContent: morph.name }),
					length,
					iconButton('copy', `Copy ${morph.name}`, () => copyToClipboard(text.textContent))
				])
			]),
			text
		]);
		const render = () => {
			text.textContent = morph.morph(input.value);
			length.textContent = measure(text.textContent);
		};
		const options = renderOptions(morph, render);
		if (options) row.append(options);
		return { row, render };
	});

	const update = () => {
		state.text = input.value;
		for (const row of rows) row.render();
	};
	input.addEventListener('morph-input', update);
	queueMicrotask(update);

	return el('div', {}, [
		el('header', { className: 'specimen' }, [
			el('p', { className: 'label' }, [
				document.createTextNode('Specimen sheet'),
				el('span', { className: 'specimen-index', textContent: `${typefaces.length} typefaces` })
			])
		]),
		el('div', { className: 'panes' }, input),
		el('div', { className: 'previews' }, rows.map(row => row.row))
	]);
}

function parseRoute() {
	const raw = location.hash.replace(/^#/, '') || '/typeface';
	const [path, query] = raw.split('?');
	return { path, id: new URLSearchParams(query || '').get('id') };
}

async function start() {
	const data = await loadData();
	const typefaces = buildTypefaces(data);
	const tools = buildTools();
	const byId = list => id => list.find(m => m.id === id) || list[0];
	const view = document.getElementById('view');

	const render = () => {
		const wasFocused = document.activeElement;
		const focusedHref = wasFocused && wasFocused.getAttribute
			? wasFocused.getAttribute('href') : null;

		const { path, id } = parseRoute();
		view.replaceChildren();
		for (const link of document.querySelectorAll('.app-nav a')) {
			if (link.getAttribute('href') === `#${path}`) link.setAttribute('aria-current', 'page');
			else link.removeAttribute('aria-current');
		}
		if (path === '/typefaces') {
			view.append(allTypefacesView(typefaces));
		} else if (path === '/tool') {
			const tool = byId(tools)(id);
			view.append(singleMorphView({
				items: tools, active: tool,
				hrefFor: t => `#/tool?id=${t.id}`,
				read: () => state.toolText[tool.id] ?? tool.sample ?? '',
				write: value => { state.toolText[tool.id] = value; }
			}));
		} else {
			view.append(singleMorphView({
				items: typefaces, active: byId(typefaces)(id),
				hrefFor: typeface => `#/typeface?id=${typeface.id}`,
				read: () => state.text,
				write: value => { state.text = value; }
			}));
		}

		if (focusedHref && document.activeElement !== wasFocused) {
			const again = [...view.querySelectorAll('a')]
				.find(link => link.getAttribute('href') === focusedHref);
			if (again) again.focus();
		}
	};

	addEventListener('hashchange', render);
	render();
}

start().catch(error => {
	document.getElementById('view').append(
		el('p', { className: 'noscript', textContent: `Could not load the typeface data: ${error.message}` })
	);
});
