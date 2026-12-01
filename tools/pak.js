// Read the Warspear MDPK directory and extract selected entries.
// Usage: node tools/pak.js list [pattern] | extract <exact-path> [output-path]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const archive = path.resolve(__dirname, '../data/warspear.pak');
const fd = fs.openSync(archive, 'r');
const header = Buffer.alloc(26);
fs.readSync(fd, header, 0, header.length, 0);
if (header.toString('ascii', 0, 4) !== 'MDPK') throw Error('Invalid MDPK header');
const version = header.readUInt16LE(4);
const count = version < 5 ? header.readUInt16LE(6) : header.readUInt32LE(6);
const entriesOffset = version < 5 ? 24 : 26;
const entrySize = 68;
const directory = Buffer.alloc(count * entrySize);
fs.readSync(fd, directory, 0, directory.length, entriesOffset);
const entries = [];
for (let i = 0; i < count; i++) {
  const offset = i * entrySize;
  const nameBytes = directory.subarray(offset + 13, offset + entrySize);
  const zero = nameBytes.indexOf(0);
  entries.push({
    name: nameBytes.subarray(0, zero < 0 ? nameBytes.length : zero).toString('utf8'),
    offset: directory.readUInt32LE(offset),
    packedSize: directory.readUInt32LE(offset + 4),
    size: directory.readUInt32LE(offset + 8),
    compression: directory[offset + 12]
  });
}

const command = process.argv[2] || 'list';
if (command === 'list') {
  const pattern = (process.argv[3] || '').toLowerCase();
  for (const entry of entries) {
    if (entry.name.toLowerCase().includes(pattern)) console.log(JSON.stringify(entry));
  }
} else if (command === 'extract') {
  const name = process.argv[3];
  const entry = entries.find(item => item.name === name);
  if (!entry) throw Error('Entry not found: ' + name);
  const packed = Buffer.alloc(entry.packedSize);
  fs.readSync(fd, packed, 0, packed.length, entry.offset);
  const data = entry.compression === 0 ? packed
    : entry.compression === 2 ? zlib.brotliDecompressSync(packed)
    : (() => { throw Error('Unsupported compression: ' + entry.compression); })();
  if (data.length !== entry.size) throw Error('Unpacked size mismatch');
  const output = path.resolve(process.argv[4] || path.join(__dirname, '../data/pak-extracted', name));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, data);
  console.log(output, data.length);
} else {
  throw Error('Unknown command: ' + command);
}
fs.closeSync(fd);
