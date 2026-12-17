import {assemblePages} from './assemble-pages.mjs';
import {buildProjects} from './build-projects.mjs';

await assemblePages('site',process.env.GITHUB_SHA);
await buildProjects('site/projects',{version:process.env.GITHUB_SHA.slice(0,12)});
