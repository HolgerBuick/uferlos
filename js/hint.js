// Rechnet den Tipp nebenbei, damit das Spiel dabei weiterlaeuft
import { hintFor } from './plan.js';
onmessage = e => postMessage(hintFor(e.data));
