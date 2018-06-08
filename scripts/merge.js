const { join } = require("path");
const { readFileSync, writeFileSync } = require("fs");

async function merge() {
  const page_break =
    '<div style="display: block; page-break-before: always;"></div>';

  const toc = await getBody(join(process.cwd(), "tmp", "toc-fixed.html"));
  const front = await getBody(join(process.cwd(), "front.html"));

  const content = readFileSync(
    join(process.cwd(), "tmp", "content-fixed.html"),
    "utf-8"
  );
  const full = content.replace(
    "<body>",
    "<body>" + front + page_break + toc + page_break
  );
  writeFileSync(join(process.cwd(), "tmp", "full.html"), full);
}

async function getBody(file) {
  const content = readFileSync(file, "utf-8");
  // console.dir(content)
  // console.dir(content.match(/<body>(.+?(<\/body>))/m))
  return content.match(/<body>((.|\n)+?(<\/body>))/m)[1];
}

merge();
