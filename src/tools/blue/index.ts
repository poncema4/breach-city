import type { Tool } from '../types';
import { warm } from '../warm';
import { breaker } from './breaker';
import { gate } from './gate';
import { ledger } from './ledger';
import { locksmith } from './locksmith';
import { mail } from './mail';
import { net } from './net';
import { patch } from './patch';
import { phone } from './phone';
import { reader } from './reader';
import { rewind } from './rewind';
import { torch } from './torch';
import { vault } from './vault';

/** The defender's case, in the order they lie in it: look, ask, stop, repair. */
export const BLUE_TOOLS: Tool[] = [reader, mail, torch, net, phone, ledger, breaker, gate, locksmith, patch, rewind, vault];
/** Families that need no hands. */
export const NO_TOOL = ['buy-defense', 'sell-defense', 'open-city'];
warm(Object.values(import.meta.glob<string>('../art/{breaker,desk,gate,ledger,lock,mail,net,patch,phone,reader,rewind,rule,torch,vault}-*.webp', { eager: true, query: '?url', import: 'default' })));
