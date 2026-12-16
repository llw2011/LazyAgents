// The LazyAgents mark as an SVG: `node packages/ui/scripts/favicon.mjs`. It is the boot screen's picture and the
// app's logo for connectors; the tab's icon is favicon.ico, from app-icons.mjs. The same file is docs/brand/lazyagents.svg.
import { writeFileSync } from "node:fs";
import { markSvg } from "../src/brand/lazyagents.js";

const svg = markSvg({ size: 32 });
writeFileSync(new URL("../../../apps/web/public/favicon.svg", import.meta.url), svg);
writeFileSync(new URL("../../../docs/brand/lazyagents.svg", import.meta.url), markSvg());
console.log(svg.length);
