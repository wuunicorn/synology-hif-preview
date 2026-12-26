const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const src = fs.readFileSync("src/ui/view.js", "utf8");
const box = {};
vm.runInNewContext(
  src.slice(
    src.indexOf("function embedded"),
    src.indexOf("function nativeImage"),
  ),
  box,
);
// Synthetic marker stream with a 160 x 120 frame and scan header.
const sample = Buffer.from(
  "ffd8ffc0000b08007800a001011100ffda0008010100003f001122ffd9",
  "hex",
);
for (const offset of [0, 237, 155648]) {
  const bytes = Buffer.concat([Buffer.alloc(offset), sample, Buffer.alloc(29)]);
  assert.deepEqual(box.embedded(bytes), sample);
  assert.equal(
    box.embedded(bytes.subarray(0, offset + sample.length - 1)),
    undefined,
  );
}
assert.equal(box.embedded(Buffer.alloc(393216)), undefined);
