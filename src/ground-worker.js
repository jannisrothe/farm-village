// Paints ground in the background, so that the game doesn't have to wait for it.
import { pixels } from './ground.js';

onmessage = ({ data: { key, mark, tiles, look, bx, by } }) => { const d = pixels(tiles, look, bx, by); postMessage({ key, mark, look, d }, [d.buffer]); };
