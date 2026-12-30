export type Attributes = Record<string, any>;
export type Block = string | { kind: string; attrs?: Attributes; children?: Block[] };
/** Whether the block sits in (or is) a column that renders full-width at the medium breakpoint. */
export type Stack = { medium?: boolean };

export function columnStack(a: Attributes, parent: Stack): Stack {
  const medium = a.type_medium ?? a.type ?? a.layout;
  return { medium: parent.medium || !medium || medium === '1_1' };
}

const length = (value: string) => /^-?\d+(?:\.\d+)?$/.test(value) ? value + 'px' : value;

function percentage(value: string) {
  if (!value) return undefined;
  const [numerator, denominator] = value.split('_').map(Number);
  return (denominator ? numerator / denominator * 100 : numerator) + '%';
}

// Desktop values from the original builder are scaled down with the viewport
// (full size from 1280px up) unless a medium/small value was set explicitly.
const DESIGN_WIDTH = 1280;
function fluid(property: string, value: string, kind: string) {
  // Viewport-tall sections leave a blank band when their content is shorter.
  if (property === 'min_height' && value.includes('vh')) return `min(${value}, 40rem)`;
  const px = /^(-?\d+(?:\.\d+)?)px$/.exec(value);
  if (!px) return value;
  const n = Number(px[1]);
  const vw = +(Math.abs(n) / DESIGN_WIDTH * 100).toFixed(3);
  if (property === 'font_size') {
    return n >= 20 ? `clamp(${Math.max(18, Math.round(n * 0.6))}px, ${vw}vw, ${n}px)` : n < 16 && kind === 'text' ? '1rem' : value;
  }
  const vertical = /^(margin|padding)_(top|bottom)$/.test(property);
  if (vertical && Math.abs(n) >= 60 || /^(margin|padding)_(left|right)$/.test(property) && Math.abs(n) >= 30) {
    const size = `clamp(${Math.round(Math.abs(n) * (vertical ? 0.3 : 0.2))}px, ${vw}vw, ${Math.abs(n)}px)`;
    return n < 0 ? `calc(-1 * ${size})` : size;
  }
  return value;
}

export function visibility(attrs: Attributes) {
  if (!attrs.hide_on_mobile?.includes('-visibility')) return [];
  const hidden = ['small', 'medium', 'large'].filter(size => !attrs.hide_on_mobile.includes(size + '-visibility'));
  // Content shown on desktop stays visible on smaller screens: the original
  // builder hid the home intro on phones and the circus photos on tablets,
  // which left empty decorative frames behind.
  return hidden.includes('large') ? hidden.map(size => 'hide-' + size) : [];
}

export function blockStyle(a: Attributes, kind: string, stack: Stack = {}) {
  const rules: Record<string, string> = {};
  const add = (property: string, value?: string) => {
    if (value && !/[;{}<>]/.test(value)) rules[property] = value;
  };
  const layout = /builder_column/.test(kind);
  if (layout) {
    add('--column-width', percentage(a.type ?? a.layout));
    add('--column-width-medium', percentage(a.type_medium));
    add('--column-width-small', percentage(a.type_small));
    add('--order-small', a.order_small);
  }
  for (const size of ['', '_medium', '_small']) {
    for (const property of ['min_height', 'font_size', ...['padding','margin'].flatMap(prefix => ['top','right','bottom','left'].map(side => prefix + '_' + side))]) {
      const value = a[property + size];
      if (value && value !== 'auto') add('--' + (property + size).replaceAll('_','-'), size ? length(value) : fluid(property, length(value), kind));
    }
  }
  if (/vh/.test(a.min_height ?? '') && !a.min_height_medium) add('--min-height-medium', '0px');
  // Large top/bottom offsets only align text beside an image; once the
  // columns stack they become empty gaps, so they shrink to a regular rhythm.
  for (const property of ['margin_top', 'margin_bottom']) {
    if (!(parseFloat(a[property]) >= 100)) continue;
    const medium = '--' + property.replace('_', '-') + '-medium';
    if (stack.medium && !a[property + '_medium']) add(medium, 'clamp(24px, 4vw, 40px)');
    if (!a[property + '_small'] && !a[property + '_medium']) add(medium.replace('medium', 'small'), '32px');
  }
  for (const key of ['line_height','letter_spacing','max_width','background_color','background_size','background_position','background_repeat','align_self']) {
    if (a[key] && a[key] !== 'custom') add(key.replaceAll('_','-'), ['letter_spacing','max_width'].includes(key) ? length(a[key])
      : key === 'line_height' && kind === 'text' ? String(Math.max(Number(a[key]) || 0, 1.35))
      : a[key]);
  }
  add('color', a.text_color);
  add('text-align', a.content_alignment || a.title_alignment || a.alignment);
  // Only the two bundled families are used; system fallbacks (Arial) fall back to Work Sans.
  if (a.fusion_font_family_title_font === 'Libre Franklin') add('font-family', '"Libre Franklin Variable", "Work Sans Variable", Arial, sans-serif');
  const [weight, italic] = /^(\d*)(italic)?$/.exec(a.fusion_font_variant_title_font ?? '')?.slice(1) ?? [];
  add('font-weight', weight);
  if (italic) add('font-style', 'italic');
  if (kind === 'title') add('--heading-weight', weight);
  add('align-items', a.flex_align_items);
  add('justify-content', a.flex_justify_content);
  const layers = [];
  if (a.gradient_start_color && a.gradient_end_color) {
    layers.push(`linear-gradient(${a.angle || 180}deg,${a.gradient_start_color} ${a.gradient_start_position || 0}%,${a.gradient_end_color} ${a.gradient_end_position || 100}%)`);
  }
  if (a.background_image && !a.slides?.length) layers.push(`url("${encodeURI(a.background_image)}")`);
  if (layers.length) add('background-image', layers.join(','));
  if (kind === 'button' || kind === 'form_submit') {
    add('--button-bg', a.button_gradient_top_color);
    add('--button-ink', a.accent_color);
    if (a.border_radius_top_left) add('--button-radius', length(a.border_radius_top_left));
  }
  return Object.entries(rules).map(([k,v]) => k + ':' + v).join(';');
}
