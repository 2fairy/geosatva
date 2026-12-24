import {wingStudy,standingStudy} from './timber-checks.js';

// The section solver intersects projected edges. Keep this quadratic step
// off the orbit thread, and never re-use the result after a parameter edit.
self.onmessage=({data})=>self.postMessage(['wing','garden'].includes(data.config.type)?wingStudy(data):standingStudy(data));
