// Convert extracted Warspear string tables and raw RGBA IMGP icons.
// Usage: node tools/pak-assets.js strings <input.dat> <output.json>
//        node tools/pak-assets.js icon <input.imgp> <output.png>
const fs = require('fs');
const zlib = require('zlib');

const [kind, input, output] = process.argv.slice(2);
if (!kind || !input || !output) throw Error('Expected kind, input and output');
const data = fs.readFileSync(input);

if (kind === 'strings') {
  const strings = {};
  let position = 0;
  while (position + 6 <= data.length) {
    const id = data.readUInt32LE(position);
    position += 4;
    const start = position;
    while (position + 2 <= data.length && data.readUInt16LE(position) !== 0) position += 2;
    if (position + 2 > data.length) throw Error('Unterminated UTF-16 string at ' + start);
    strings[id] = data.subarray(start, position).toString('utf16le');
    position += 2;
  }
  fs.writeFileSync(output, JSON.stringify(strings, null, 2));
  console.log(Object.keys(strings).length, 'strings');
} else if (kind === 'icon') {
  if (data.toString('ascii', 0, 2) !== '32') throw Error('Unsupported IMGP pixel format');
  const width = data.readUInt32LE(4);
  const height = data.readUInt32LE(8);
  if (width < 1 || height < 1 || width * height * 4 + 12 !== data.length) throw Error('Invalid IMGP dimensions');
  const pixels = Buffer.alloc(height * (width * 4 + 1));
  for (let row = 0; row < height; row++) {
    data.copy(pixels, row * (width * 4 + 1) + 1, 12 + row * width * 4, 12 + (row + 1) * width * 4);
  }
  const table = (() => {
    const values = [];
    for (let i = 0; i < 256; i++) {
      let crc = i;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      values.push(crc >>> 0);
    }
    return values;
  })();
  function chunk(type, body) {
    const name = Buffer.from(type);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    let crc = 0xffffffff;
    for (const byte of Buffer.concat([name, body])) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, name, body, checksum]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  fs.writeFileSync(output, Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0))
  ]));
  console.log(width + 'x' + height, output);
} else {
  throw Error('Unknown kind: ' + kind);
}
