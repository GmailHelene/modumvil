// SVG figures split into equal parts: pie, bar, triangle (fan from the top) and grid.
const GRID = { 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3], 10: [2, 5], 12: [3, 4], 16: [4, 4] };

export const gridOk = (parts) => !!GRID[parts];

export function shapesFor(parts) {
  const list = ['pie', 'bar'];
  if (parts <= 4) list.push('tri'); // thin slivers above 4 parts are hard to tap
  if (GRID[parts]) list.push('grid');
  return list;
}

const P = (x) => Math.round(x * 100) / 100;

function piePaths(parts) {
  if (parts === 1) return { view: '0 0 200 200', paths: ['M100 8 A92 92 0 1 1 99.99 8 Z'] };
  const paths = [];
  for (let i = 0; i < parts; i += 1) {
    const a0 = ((-90 + (360 * i) / parts) * Math.PI) / 180;
    const a1 = ((-90 + (360 * (i + 1)) / parts) * Math.PI) / 180;
    const large = 360 / parts > 180 ? 1 : 0;
    paths.push(`M100 100 L${P(100 + 92 * Math.cos(a0))} ${P(100 + 92 * Math.sin(a0))} A92 92 0 ${large} 1 ${P(100 + 92 * Math.cos(a1))} ${P(100 + 92 * Math.sin(a1))} Z`);
  }
  return { view: '0 0 200 200', paths };
}

function barPaths(parts) {
  const w = 250 / parts;
  const paths = [];
  for (let i = 0; i < parts; i += 1) paths.push(`M${P(5 + i * w)} 5 h${P(w)} v80 h${P(-w)} Z`);
  return { view: '0 0 260 90', paths };
}

function triPaths(parts) {
  const w = 184 / parts;
  const paths = [];
  for (let i = 0; i < parts; i += 1) paths.push(`M100 8 L${P(8 + i * w)} 186 L${P(8 + (i + 1) * w)} 186 Z`);
  return { view: '0 0 200 194', paths };
}

function gridPaths(parts) {
  const [rows, cols] = GRID[parts];
  const cw = 190 / cols;
  const ch = 190 / rows;
  const paths = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) paths.push(`M${P(5 + c * cw)} ${P(5 + r * ch)} h${P(cw)} v${P(ch)} h${P(-cw)} Z`);
  }
  return { view: '0 0 200 200', paths };
}

const MAKERS = { pie: piePaths, bar: barPaths, tri: triPaths, grid: gridPaths };

// shaded: indexes of coloured parts. interactive: parts become toggle buttons.
export function figureSvg({ shape, parts, shaded = [], interactive = false, label = '', cls = '' }) {
  const make = MAKERS[shape] && (shape !== 'grid' || GRID[parts]) ? MAKERS[shape] : piePaths;
  const { view, paths } = make(parts);
  const on = new Set(shaded);
  const body = paths.map((d, i) => {
    const state = on.has(i) ? ' fig-part--on' : '';
    const extra = interactive
      ? ` tabindex="0" role="button" aria-pressed="${on.has(i)}" aria-label="Del ${i + 1} av ${parts}"`
      : '';
    return `<path class="fig-part${state}" data-part="${i}" d="${d}"${extra}/>`;
  }).join('');
  const aria = interactive ? 'role="group"' : 'role="img"';
  return `<svg class="fig fig--${shape}${interactive ? ' fig--interactive' : ''}${cls ? ` ${cls}` : ''}" viewBox="${view}" ${aria} aria-label="${label}">${body}</svg>`;
}
