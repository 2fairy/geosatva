import {weave} from './room-weave.js';

const bytes=weave(512);
self.postMessage(bytes,[bytes.buffer]);
