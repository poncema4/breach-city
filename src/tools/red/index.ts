import type { Tool } from '../types';
import { warm } from '../warm';
import { breakers } from './breakers';
import { eraser } from './eraser';
import { headset } from './headset';
import { keyring } from './keyring';
import { letterbox } from './letterbox';
import { lockbench } from './lockbench';
import { pen } from './pen';
import { routes } from './routes';
import { scanner } from './scanner';
import { sieve } from './sieve';
import { tap } from './tap';
import { tracing } from './tracing';

/** The attacker's tool belt, in the order of an attack. */
export const RED_TOOLS: Tool[] = [scanner, letterbox, headset, tracing, keyring, routes, sieve, lockbench, pen, eraser, tap, breakers];
warm(Object.values(import.meta.glob<string>('../art/{board,eraser,face,headset,hiding,keyring,letterbox,lockbench,pen,red,routes,scanner,seal,sieve,tap,tracing}-*.webp', { eager: true, query: '?url', import: 'default' })));
