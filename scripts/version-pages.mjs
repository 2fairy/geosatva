import {assemblePages} from './assemble-pages.mjs';

await assemblePages('site',process.env.GITHUB_SHA);
