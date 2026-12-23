import type { Tool } from '../types';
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
