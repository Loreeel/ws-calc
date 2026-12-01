// Decode the shared 42-byte crystal and rune item records.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../data');
const strings = require('../data/pak-extracted/strings_ru.json');
function parse(filename, marker) {
  const data = fs.readFileSync(path.join(root, 'pak-extracted', filename));
  if (data.length % 42) throw Error(`Invalid ${filename} length`);
  const result = [];
  for (let offset = 0; offset < data.length; offset += 42) {
    if (data.readUInt16LE(offset) !== marker) throw Error(`Invalid ${filename} marker at ${offset}`);
    const itemId = data.readUInt32LE(offset + 2);
    const nameId = data.readUInt32LE(offset + 12);
    const iconId = data.readUInt32LE(offset + 16);
    result.push({ itemId, name: strings[nameId] || null, iconId,
      iconPath: `icons/db_icons/large/${iconId}.imgp`,
      iconUrl: `assets/pak-icons/db/${iconId}.png` });
  }
  return result;
}
const crystals = parse('crystal_items.csd', 0x283a);
const runes = parse('rune_items.csd', 0x2839);
const output = path.join(root, 'pak-enchants-ru.json');
fs.writeFileSync(output, JSON.stringify({ crystals, runes }, null, 2));
console.log(output, crystals.length, 'crystals,', runes.length, 'runes');
