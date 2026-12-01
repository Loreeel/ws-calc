// Export only icons referenced by the decoded talent, skill, book and subtree catalogs.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const root = path.resolve(__dirname, '..');
const talent = require('../data/pak-talents-ru.json');
const tree = require('../data/pak-trees-ru.json');
const skill = require('../data/pak-skills-ru.json');
const enchants = require('../data/pak-enchants-ru.json');
const guild = require('../data/pak-guild-skills-ru.json');

const source = path.join(root, 'data/warspear.pak');
const fd = fs.openSync(source, 'r');
const header = Buffer.alloc(26);
fs.readSync(fd, header, 0, 26, 0);
if (header.toString('ascii', 0, 4) !== 'MDPK') throw Error('Invalid archive');
const count = header.readUInt32LE(6);
const index = Buffer.alloc(count * 68);
fs.readSync(fd, index, 0, index.length, 26);
const entries = new Map();
for (let i = 0; i < count; i++) {
  const offset = i * 68;
  const name = index.subarray(offset + 13, offset + 68).toString('utf8').split('\0')[0];
  entries.set(name, { offset: index.readUInt32LE(offset), packed: index.readUInt32LE(offset + 4),
    size: index.readUInt32LE(offset + 8), compression: index[offset + 12] });
}

const crcTable = Array.from({ length: 256 }, (_, i) => {
  let crc = i;
  for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc >>> 0;
});
function chunk(type, body) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  let crc = 0xffffffff;
  for (const byte of name) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  for (const byte of body) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, name, body, checksum]);
}
function toPng(imgp) {
  if (imgp.toString('ascii', 0, 2) !== '32') throw Error('Unsupported IMGP format');
  const width = imgp.readUInt32LE(4);
  const height = imgp.readUInt32LE(8);
  if (width * height * 4 + 12 !== imgp.length) throw Error('Invalid image size');
  const pixels = Buffer.alloc(height * (width * 4 + 1));
  for (let row = 0; row < height; row++) {
    imgp.copy(pixels, row * (width * 4 + 1) + 1, 12 + row * width * 4, 12 + (row + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

const dbIds = new Set([
  ...talent.map(item => item.iconId), ...skill.skills.map(item => item.iconId),
  ...skill.books.map(item => item.itemIconId),
  ...enchants.crystals.map(item => item.iconId), ...enchants.runes.map(item => item.iconId),
  ...guild.map(item => item.iconId)
]);
const subtreeIds = new Set(tree.subtrees.map(item => item.iconId));
const tasks = [
  ...[...dbIds].map(id => [`icons/db_icons/large/${id}.imgp`, `assets/pak-icons/db/${id}.png`]),
  ...[...subtreeIds].map(id => [`icons/talents_subtrees/large/${id}.imgp`, `assets/pak-icons/subtrees/${id}.png`])
];
let exported = 0;
let missing = 0;
for (const [name, destination] of tasks) {
  const entry = entries.get(name);
  if (!entry) { missing++; continue; }
  const packed = Buffer.alloc(entry.packed);
  fs.readSync(fd, packed, 0, packed.length, entry.offset);
  const data = entry.compression === 2 ? zlib.brotliDecompressSync(packed) : packed;
  if (data.length !== entry.size) throw Error('Invalid decompressed size: ' + name);
  const output = path.join(root, destination);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, toPng(data));
  exported++;
}
fs.closeSync(fd);
console.log('Exported', exported, 'PNG icons; missing', missing);
