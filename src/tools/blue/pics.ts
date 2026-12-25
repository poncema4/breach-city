/** Everything in the defender's tools that stands for a real thing is a picture of a Blender model, made by art/tools/blue_*.py. These are the ones that sit inside drawings. The rest are named in blue.css. */
const PICS = import.meta.glob<string>('../art/{desk,vault,breaker,patch,lock,rewind,torch}-*.webp', { eager: true, query: '?url', import: 'default' });
/** A picture at a place in a drawing. The numbers are the rectangle that it was photographed for. */
export const photo = (name: string, x: number, y: number, w: number, z: number, cls = '') => `<image href="${PICS[`../art/${name}.webp`] ?? ''}"${cls && ` class="${cls}"`} x="${x}" y="${y}" width="${w}" height="${z}" preserveAspectRatio="none"/>`;
/** The same address for a style, such as a background that is cut into pieces. */
export const address = (name: string) => `url("${PICS[`../art/${name}.webp`] ?? ''}")`;
