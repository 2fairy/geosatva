import {wr01Height} from './forest-terrain.js';
// Offset the WR-01 valley so the deck straddles the gentle side slope.
export const relief=(x,z)=>.26*(wr01Height(x+4,z)-1);
