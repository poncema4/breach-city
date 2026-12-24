import { Color, Vector4 } from 'three';

/** Who can be met inside the buildings, and in which colors. Shapes are in art/people/cast.py; the order of SLOTS is the contract between the two. */
export const SLOTS = ['skin', 'lips', 'hair', 'brow', 'lash', 'eye', 'mouth', 'teeth', 'top', 'collar', 'accent', 'over', 'trim', 'legs', 'belt', 'shoes', 'sole', 'metal', 'frame', 'badge', 'ink', 'strap', 'vest', 'strip', 'helmet', 'socks', 'hat', 'band', 'gloves', 'button', 'device', 'inner'] as const;
export type Slot = (typeof SLOTS)[number];
export type Who = 'nadia' | 'margot' | 'ruben' | 'grace' | 'theo' | 'yusuf' | 'sofia' | 'amara' | 'mei' | 'arthur' | 'joss' | 'marta' | 'intruder';

const enum Of { Cloth, Skin, Hair, Leather, Metal, Plastic, Shine, Eye, Dark }
export enum Weave { Plain, Pinstripe, Sailor, Check, Knit, Dots, Tweed, Denim, Window, Rib, Curl }
/** A color, or a color with a weave and the color of its pattern. */
type Paint = string | [color: string, weave: Weave, second?: string];
type Paints = Partial<Record<Slot, Paint>>;

const STUFF: Record<Slot, Of> = {
  skin: Of.Skin, lips: Of.Skin, hair: Of.Hair, brow: Of.Hair, lash: Of.Dark, eye: Of.Eye, mouth: Of.Dark, teeth: Of.Plastic, top: Of.Cloth, collar: Of.Cloth, accent: Of.Cloth, over: Of.Cloth, trim: Of.Cloth, legs: Of.Cloth, belt: Of.Leather, shoes: Of.Leather, sole: Of.Cloth, metal: Of.Metal, frame: Of.Leather,
  badge: Of.Plastic, ink: Of.Plastic, strap: Of.Cloth, vest: Of.Cloth, strip: Of.Shine, helmet: Of.Plastic, socks: Of.Cloth, hat: Of.Cloth, band: Of.Cloth, gloves: Of.Leather, button: Of.Plastic, device: Of.Plastic, inner: Of.Cloth,
};
const BASE: Paints = { skin: '#e0a883', hair: '#4a2c1c', brow: '#35211a', lash: '#1c1210', eye: '#5b7d55', mouth: '#2c0f10', teeth: '#efe6d6', top: '#eee3cc', collar: '#eee3cc', accent: '#a8402c', over: '#2f6d6a', trim: '#265a58', legs: '#33434d', belt: '#4a2c1c', shoes: '#3a2016', sole: '#1c1715', metal: '#d3a45c', frame: '#3a2418', badge: '#f6efdf', ink: '#2f6d6a', strap: '#2f8a7c', vest: '#e8762c', strip: '#e6ead8', helmet: '#e9b13c', socks: '#6a4a3a', hat: '#6b5a40', band: '#5e1f16', gloves: '#b98a4a', button: '#e9dfc8', device: '#1b2228', inner: '#5a4634' };

/** Colors of a 2D portrait (lookOf in src/tools/red/people.ts). A person met in a room wears the same. */
export interface Look { skin: string; hair: string; top: string; collar: string; tie?: string }

export interface Role { /** Against a grown-up of 1.7. */ size: number; paints: Paints; /** Clothes a stranger with this body may wear instead. */ wardrobe?: Paints[]; /** What a portrait calls the top: the garment that is seen first. */ main?: Slot[] }
const W = Weave;
export const CAST: Record<Who, Role> = {
  nadia: { size: 0.975, paints: { skin: '#e3ac85', hair: ['#7c3420', W.Plain, '#c4632f'], brow: '#57250f', eye: '#3f6b3a', top: ['#f3e8d2', W.Dots, '#c98d5a'], collar: '#f1e7d2', over: ['#2f6d6a', W.Knit], trim: ['#245654', W.Rib], legs: '#5b4636', shoes: '#7c3527', strap: '#cf943b', frame: '#c99a4a' }, wardrobe: [{ hair: ['#3a2318', W.Plain, '#6b4429'], brow: '#2e1c14', over: ['#3f7a78', W.Knit], trim: ['#2f605f', W.Rib], legs: '#5b4636', skin: '#c08a62', eye: '#5a3a22' }, { hair: ['#c0914c', W.Plain, '#ecca88'], brow: '#8f6a38', over: ['#a8483a', W.Knit], trim: ['#873527', W.Rib], legs: '#33434d', eye: '#3f6478' }] },
  margot: { size: 1.01, main: ['over', 'legs'], paints: { lips: '#a4443c', skin: '#f0c4a2', hair: ['#b9b2a6', W.Plain, '#ece7dc'], brow: '#6f665b', eye: '#3f6478', top: ['#efe4cd', W.Rib], collar: ['#f1e7d2', W.Rib], over: ['#22394f', W.Pinstripe, '#3d5872'], legs: ['#22394f', W.Pinstripe, '#3d5872'], accent: '#c0502f', shoes: '#1f1a1c', sole: '#7c2a22', button: '#d6a24a', belt: '#20181a' }, wardrobe: [{ hair: ['#2e2622', W.Plain, '#6d625a'], brow: '#2a211c', over: '#6b2f35', legs: '#33343c', skin: '#a8704a', eye: '#4a2c18' }, { hair: ['#c9a15c', W.Plain, '#ead09a'], brow: '#8a683a', over: ['#4d6150', W.Window, '#6f8570'], legs: '#3a4038', accent: '#d6972f' }] },
  ruben: { size: 1.035, paints: { skin: '#8c5a3c', hair: ['#2a1c15', W.Curl, '#4a3628'], brow: '#1c120d', eye: '#4a2a14', top: '#e7dcc4', collar: ['#40332b', W.Rib], over: '#6b7f6b', trim: ['#40332b', W.Rib], legs: ['#2e4258', W.Denim, '#7b93a8'], shoes: '#e9dfc8', sole: '#b4553a', metal: '#b9b2a2', strap: '#d08a35', frame: '#c99a4a' }, wardrobe: [{ skin: '#d29a72', hair: ['#4a2f1d', W.Curl, '#7a5233'], brow: '#3a2417', over: '#8d3c2d', legs: ['#3a3f4a', W.Denim, '#828898'], eye: '#5b7d55' }, { skin: '#a87048', over: '#2b4058', trim: ['#d6972f', W.Rib], legs: '#5b4a3a' }] },
  grace: { size: 0.945, paints: { skin: '#8c5a3c', hair: ['#15161a', W.Plain, '#5a5550'], brow: '#17120f', eye: '#3d2213', top: '#f4ecdb', collar: '#f1e7d2', accent: '#2f6d6a', over: ['#b4553a', W.Knit], trim: ['#94432d', W.Rib], legs: ['#3f4a58', W.Tweed, '#7c8794'], socks: '#5a3a28', shoes: '#4a2a26', button: '#f3ead6' }, wardrobe: [{ hair: ['#3a2a22', W.Plain, '#7d6a5a'], brow: '#33261f', skin: '#96613f', eye: '#4a2c18', over: ['#4f7d72', W.Knit], trim: ['#3b6158', W.Rib], accent: '#d6972f' }, { hair: ['#8d4a2c', W.Plain, '#c98a5a'], brow: '#6b3a22', over: ['#5d6f9a', W.Knit], trim: ['#465680', W.Rib], accent: '#c0502f' }] },
  theo: { size: 1.02, paints: { skin: '#6d452f', hair: ['#15161a', W.Curl, '#3b302a'], brow: '#120e0c', eye: '#3d2213', top: ['#f1e8d6', W.Window, '#6f97a8'], collar: '#f1e8d6', over: ['#cf943b', W.Knit], trim: ['#22394f', W.Rib], accent: '#22394f', legs: '#4a4f58', shoes: '#a8402c', sole: '#efe6d6', strap: '#2f8a7c' }, wardrobe: [{ hair: ['#1c1613', W.Plain, '#4a3a30'], brow: '#1a1411', skin: '#c48a5c', eye: '#4a2c18', over: ['#8d3c2d', W.Knit], legs: '#33434d' }, { hair: ['#7a5230', W.Plain, '#b98a58'], brow: '#5e3e24', skin: '#e3ac85', over: ['#33506a', W.Knit], legs: '#5b4636' }] },
  yusuf: { size: 0.985, paints: { skin: '#c98d63', hair: ['#15161a', W.Plain, '#4c423c'], brow: '#120f0e', eye: '#4a2a14', top: ['#f3ecdc', W.Pinstripe, '#8fa3bb'], collar: '#f6f0e2', over: ['#e0cfaa', W.Tweed, '#b79a6a'], trim: '#8a6a42', accent: ['#a8402c', W.Dots, '#f0d6a2'], legs: '#3b3a40', belt: '#2a1a14', shoes: '#4f2b1a' }, wardrobe: [{ hair: ['#7f7a72', W.Plain, '#c5c0b6'], brow: '#5b564f', skin: '#e6b290', over: '#2f4a4c', trim: '#1f3436', accent: '#d6972f' }, { skin: '#5f3c29', hair: ['#1a1411', W.Curl, '#3a2e26'], brow: '#15100d', over: ['#46506a', W.Window, '#7a86a4'], trim: '#30384c' }] },
  sofia: { size: 0.985, main: ['top'], paints: { lips: '#b0463c', skin: '#c98d63', hair: ['#2a1c15', W.Plain, '#6a4028'], brow: '#1d120c', eye: '#4a2c14', top: ['#eadcc0', W.Sailor, '#27435c'], accent: ['#a8402c', W.Dots, '#f3e2c0'], legs: '#27435c', belt: '#7c4a2a', shoes: '#a8402c', frame: '#c99a4a' }, wardrobe: [{ hair: ['#b98a4c', W.Plain, '#ecca88'], brow: '#8a6636', skin: '#eebd9c', eye: '#3f6478', top: ['#f3ead8', W.Sailor, '#8d3c2d'], accent: '#2f6d6a', legs: '#5b4636' }, { hair: ['#17120f', W.Plain, '#3c312b'], skin: '#8a5a3c', top: ['#e9d6a8', W.Dots, '#a8402c'], accent: '#d6972f', legs: '#33434d' }] },
  amara: { size: 1.0, paints: { skin: '#6e4530', hair: ['#1a1412', W.Curl, '#42342b'], brow: '#130e0c', eye: '#5c3517', top: ['#1f2a33', W.Rib], accent: '#2fa08c', over: '#24405e', trim: ['#d6972f', W.Rib], legs: '#2b2f38', shoes: '#4a2c1c', strap: '#2fa08c' }, wardrobe: [] },
  mei: { size: 0.955, main: ['legs'], paints: { skin: '#efc6a2', hair: ['#15141a', W.Plain, '#3d4458'], brow: '#17141a', eye: '#35200f', top: ['#efe4cd', W.Rib], legs: ['#a34a2c', W.Window, '#d99a5a'], belt: '#5a2a1c', socks: '#2c4a5a', shoes: '#33201a' }, wardrobe: [{ legs: ['#2f6d6a', W.Window, '#6fb0a4'], socks: '#8d3c2d', skin: '#e3ac85', hair: ['#4a2c1c', W.Plain, '#8a5a3a'], brow: '#35211a' }, { legs: ['#33425e', W.Tweed, '#7c8aa8'], socks: '#c39a55', skin: '#9c6644', hair: ['#1c1512', W.Plain, '#4a3a30'], top: ['#d6972f', W.Rib] }] },
  arthur: { size: 0.985, paints: { skin: '#eab898', hair: ['#d9d3c6', W.Plain, '#f8f4ea'], brow: '#cbc4b6', eye: '#456d86', top: '#f1ead8', collar: '#f6f0e2', accent: ['#2f6d6a', W.Dots, '#f1e7d2'], over: ['#7a6242', W.Tweed, '#b99a68'], trim: '#5a3320', legs: '#4a4a48', shoes: '#5a2f1a', frame: '#c99a4a' }, wardrobe: [{ skin: '#7d5036', over: ['#4f5c50', W.Tweed, '#8a9a86'], trim: '#3a2a1c', accent: '#a8402c' }, { over: ['#4a5670', W.Tweed, '#8592ae'], trim: '#2c3448', accent: ['#d6972f', W.Dots, '#7c3527'] }] },
  joss: { size: 1.04, main: ['top'], paints: { skin: '#dfa27c', hair: ['#a5672f', W.Plain, '#dca35c'], brow: '#8a5528', eye: '#38657c', top: ['#9c2f26', W.Check, '#1f2430'], collar: '#8a2a22', legs: ['#35485e', W.Denim, '#8199ae'], shoes: '#8a5a30', strap: '#2a2620', ink: '#c0502f', helmet: '#e8ae2e' }, wardrobe: [{ skin: '#6b432e', hair: ['#1a1411', W.Curl, '#3a2e26'], brow: '#15100d', eye: '#4a2c18', top: ['#2f5d6a', W.Check, '#16202a'], collar: '#27505c', helmet: '#e9e4d6' }, { skin: '#c48a5c', hair: ['#2a1d16', W.Plain, '#5b4433'], brow: '#231812', top: ['#4f6b46', W.Check, '#1f2a1e'], collar: '#435c3b', helmet: '#c8502c' }] },
  marta: { size: 0.985, main: ['top'], paints: { skin: '#e8b08e', hair: ['#b88a48', W.Plain, '#e9c987'], brow: '#8f6a38', eye: '#3c6a56', top: '#3f6480', collar: ['#2f4d64', W.Rib], vest: '#cfd22e', legs: '#3a3f3a', shoes: '#5a3a22', strap: '#2a2620', ink: '#2f6d6a', helmet: '#ece8dc', gloves: '#c0502f' }, wardrobe: [{ skin: '#8a5a3c', hair: ['#1c1512', W.Plain, '#4a3a30'], brow: '#17110e', eye: '#4a2c18', top: '#8d4a3a', collar: ['#6e382c', W.Rib], helmet: '#3f8fae' }] },
  intruder: { size: 1.015, paints: { skin: '#dba784', hair: ['#1d1a1c', W.Plain, '#4a464e'], brow: '#161214', eye: '#65753a', top: ['#ece6d8', W.Sailor, '#17191f'], over: '#94815a', belt: '#7a6742', trim: '#94815a', legs: '#1e2128', shoes: '#17140f', hat: '#4b4238', band: '#7c1f1a', gloves: '#191518', metal: '#c99a4a', button: '#3a2a1c', device: '#22262c' } },
};
/** How tall everybody is with hair, bun, hat or helmet. */
export const TOP: Record<Who, number> = { nadia: 1.72, margot: 1.72, ruben: 1.71, grace: 1.81, theo: 1.75, yusuf: 1.72, sofia: 1.73, amara: 1.84, mei: 1.72, arthur: 1.69, joss: 1.73, marta: 1.73, intruder: 1.77 };
/** First names in the game, and the figure that fits what is told about them. */
const FIRST: Record<string, Who> = {
  nadia: 'nadia', margot: 'margot', ruben: 'ruben', grace: 'grace', theo: 'theo', yusuf: 'yusuf', sofia: 'sofia', amara: 'amara', mei: 'mei', arthur: 'arthur', joss: 'joss', marta: 'marta',
  hana: 'mei', helena: 'margot', ingrid: 'margot', colette: 'nadia', tamsin: 'nadia', ines: 'sofia', priya: 'sofia', wanda: 'grace', ilse: 'grace', ria: 'marta', noor: 'marta', anneke: 'marta', kofi: 'ruben', marcus: 'yusuf', farid: 'yusuf', pavel: 'yusuf', diego: 'theo', jonah: 'theo', piet: 'arthur', bram: 'joss', jory: 'joss',
};
/** Who of the staff and the port is a man. A stranger the game calls "she" or "he" gets a figure to match. */
const HE = new Set<Who>(['ruben', 'theo', 'yusuf', 'arthur', 'joss', 'intruder']);
const ROLES: Record<string, Who[]> = { staff: ['nadia', 'theo', 'mei', 'yusuf', 'sofia', 'arthur', 'grace', 'ruben', 'margot'], dock: ['joss', 'marta'], analyst: ['amara'], intruder: ['intruder'] };
/** A namesake of somebody else wears other clothes, so two colleagues never look like twins. */
const LIKE: Record<string, number> = { hana: 0, helena: 2, ingrid: 0, colette: 2, tamsin: 1, ines: 2, priya: 0, wanda: 1, ilse: 2, ria: 0, noor: 1, anneke: 0, kofi: 0, marcus: 1, farid: 0, pavel: 1, diego: 1, jonah: 2, piet: 2, bram: 2, jory: 1 };

const pick = <T,>(list: readonly T[], seed: number): T => list[(((Math.imul(seed + 7, 2654435761) >>> 0) % 9973) + seed) % list.length];
/** The figure for a name, a role or a cast id. Anybody the game has not described becomes one of the office staff. */
export function castFor(who: string, seed = 0, figure?: 'she' | 'he'): Who {
  const fits = (l: Who[]) => { const f = figure ? l.filter((w) => HE.has(w) === (figure === 'he')) : l; return f.length ? f : l; };
  const k = who.toLowerCase().trim(), first = k.split(/[\s,]+/)[0]; if (k in CAST) return k as Who; if (k in ROLES) return pick(fits(ROLES[k]), seed); const known = FIRST[first]; return known && (!figure || HE.has(known) === (figure === 'he')) ? known : pick(fits(known && ROLES.dock.includes(known) ? ROLES.dock : ROLES.staff), seed + [...k].reduce((n, c) => n + c.charCodeAt(0), 0));
}
/** True when this person is that somebody, and not a stranger with the same body. */
export const isKnown = (who: string) => who.toLowerCase().trim().split(/[\s,]+/)[0] in FIRST;
/** Which clothes: 0 their own. Somebody with a name always wears the same. */
export function outfitFor(who: string, seed: number): number { const k = who.toLowerCase().trim(), first = k.split(/[\s,]+/)[0]; if (first in LIKE) return LIKE[first]; if (first in FIRST) return 0; const n = CAST[castFor(who, seed)].wardrobe?.length ?? 0; return n ? (Math.imul(seed + 3, 40503) >>> 4) % (n + 1) : 0; }

/** A portrait's colors on this figure. The weave of the clothes stays; its second color follows the first. */
function dressed(role: Role, l: Look): Paints {
  const shade = (hex: string, k: number, to = '#ffffff') => `#${new Color(hex).lerp(new Color(to), k).getHexString()}`, over = (p: Paint | undefined, hex: string): Paint => (typeof p === 'object' ? (new Color(p[0]).getHexString() === new Color(hex).getHexString() ? p : [hex, p[1], p[2] && shade(hex, 0.35, p[2])]) : hex), out: Paints = { skin: l.skin, hair: over(role.paints.hair, l.hair), brow: shade(l.hair, 0.35, '#0c0806') };
  for (const s of role.main ?? ['over']) out[s as Slot] = over(role.paints[s as Slot], l.top); if (role.paints.trim && !role.main) out.trim = over(role.paints.trim, shade(l.top, 0.25, '#101418')); if (l.tie) out.accent = over(role.paints.accent, l.tie); return out;
}

/** Colors for the shader: what a surface is made of travels in the fourth number. */
export function paletteOf(who: Who, outfit: number, colors: Partial<Record<Slot, string>> = {}, look?: Look): { a: Vector4[]; b: Vector4[] } {
  const role = CAST[who], other = outfit > 0 ? role.wardrobe?.[outfit - 1] : undefined, all: Paints = { ...BASE, ...role.paints, ...other, ...(look && dressed(role, look)), ...colors }, c = new Color(), a: Vector4[] = [], b: Vector4[] = [];
  if (!all.lips) { const k = new Color(typeof all.skin === 'string' ? all.skin : all.skin![0]); all.lips = `#${new Color(k.r * 0.80, k.g * 0.60, k.b * 0.60).getHexString()}`; } // bare lips are a shade of the skin around them
  for (const s of SLOTS) { const p = all[s] ?? '#888888', [hex, weave, second] = typeof p === 'string' ? [p, W.Plain, undefined] : p; c.set(hex); a.push(new Vector4(c.r, c.g, c.b, STUFF[s])); c.set(second ?? hex); b.push(new Vector4(c.r, c.g, c.b, weave)); }
  return { a, b };
}
