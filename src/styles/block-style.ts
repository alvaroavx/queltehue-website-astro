export type Attributes = Record<string, any>;
export type Block = string | { kind: string; attrs?: Attributes; children?: Block[] };
const length = (value: string) => /^-?\d+(?:\.\d+)?$/.test(value) ? value + 'px' : value;

function percentage(value: string) {
  if (!value) return undefined;
  const [numerator, denominator] = value.split('_').map(Number);
  return (denominator ? numerator / denominator * 100 : numerator) + '%';
}

export function visibility(attrs: Attributes) {
  if (!attrs.hide_on_mobile?.includes('-visibility')) return [];
  return ['small', 'medium', 'large'].filter(size => !attrs.hide_on_mobile.includes(size + '-visibility')).map(size => 'hide-' + size);
}

export function blockStyle(a: Attributes, kind: string) {
  const rules: Record<string, string> = {};
  const add = (property: string, value?: string) => {
    if (value && !/[;{}<>]/.test(value)) rules[property] = value;
  };
  const layout = /builder_column/.test(kind);
  if (layout) {
    add('--column-width', percentage(a.type ?? a.layout));
    add('--column-width-medium', percentage(a.type_medium));
    add('--column-width-small', percentage(a.type_small));
  }
  for (const size of ['', '_medium', '_small']) {
    for (const property of ['min_height', 'font_size', ...['padding','margin'].flatMap(prefix => ['top','right','bottom','left'].map(side => prefix + '_' + side))]) {
      const value = a[property + size];
      if (value && value !== 'auto') add('--' + (property + size).replaceAll('_','-'), length(value));
    }
  }
  for (const key of ['line_height','letter_spacing','max_width','background_color','background_size','background_position','background_repeat','align_self']) {
    if (a[key]) add(key.replaceAll('_','-'), ['letter_spacing','max_width'].includes(key) ? length(a[key]) : a[key]);
  }
  add('color', a.text_color);
  add('text-align', a.content_alignment || a.title_alignment || a.alignment);
  if (a.fusion_font_family_title_font) add('font-family', [a.fusion_font_family_title_font === 'Libre Franklin' ? '"Libre Franklin Variable"' : a.fusion_font_family_title_font, '"Work Sans Variable"', 'Arial', 'sans-serif'].join(', '));
  add('font-weight', a.fusion_font_variant_title_font);
  if (kind === 'title') add('--heading-weight', a.fusion_font_variant_title_font);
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
