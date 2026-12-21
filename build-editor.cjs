const fs = require("node:fs");
const result = require("esbuild").buildSync({
  entryPoints:["live-editor.mjs"],bundle:true,format:"iife",globalName:"LiveMarkdown",
  minify:true,metafile:true,outfile:"live-editor.min.js"
});
const packages = new Set();
for(const file of Object.keys(result.metafile.inputs)){
  const match=file.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/);
  if(match)packages.add(match[0]);
}
const licenses=Array.from(packages,p=>{
  const license=fs.readdirSync(p).find(f=>/^license(\.|$)/i.test(f));
  if(!license)throw Error("License missing: "+p);
  return p.slice(13)+"\n"+fs.readFileSync(p+"/"+license,"utf8");
});
fs.writeFileSync("live-editor.LICENSE",licenses.join("\n\n"));
