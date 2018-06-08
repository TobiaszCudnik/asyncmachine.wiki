const { launch } = require("puppeteer");
const { join } = require("path");
const { writeFileSync } = require("fs");

const INPUT = process.argv[2];
const OUTPUT = INPUT.replace(/\.html$/, "-fixed.html");

console.log("Fixing", INPUT, "into", OUTPUT);

const PAGE_URL = "file://" + join(process.cwd(), INPUT);
const JQUERY_URL =
  "file://" + join(process.cwd(), "node_modules/jquery/dist/jquery.js");

(async () => {
  const browser = await launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(PAGE_URL, { waitUntil: "networkidle2" });
  await page.addScriptTag({
    url: JQUERY_URL
  });
  const ret = await page.waitForFunction(function() {
    $(".page").replaceWith($("article"));
    return "<!DOCTYPE HTML>" + document.documentElement.outerHTML;
  });
  const content = await ret.jsonValue(ret);
  writeFileSync(join(process.cwd(), OUTPUT), content);
  await page.close();
  await browser.close();
})();
