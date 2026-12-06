import {cellSteps} from './cell-steps.js';
self.onmessage=({data})=>self.postMessage(cellSteps(data));
