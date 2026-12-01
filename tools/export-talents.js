// Export the fixed-size talents.csd records with Russian names and descriptions.
// First run tools/pak.js extract for talents.csd and strings_ru.dat, then
// tools/pak-assets.js strings to create strings_ru.json.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../data');
const rows = fs.readFileSync(path.join(root, 'pak-extracted/talents.csd'));
const strings = JSON.parse(fs.readFileSync(path.join(root, 'pak-extracted/strings_ru.json'), 'utf8'));
if (rows.length % 34 !== 0) throw Error('Unexpected talents.csd length');
const talents = [];
for (let offset = 0; offset < rows.length; offset += 34) {
  if (rows.readUInt16LE(offset) !== 0x2023) throw Error('Unexpected record marker at ' + offset);
  const nameId = rows.readUInt32LE(offset + 10);
  const descriptionId = rows.readUInt32LE(offset + 14);
  const iconId = rows.readUInt32LE(offset + 18);
  talents.push({
    id: rows.readUInt32LE(offset + 2),
    name: strings[nameId] || null,
    description: strings[descriptionId] || null,
    iconId,
    iconPath: `icons/db_icons/large/${iconId}.imgp`,
    iconUrl: `assets/pak-icons/db/${iconId}.png`,
    raw: {
      field06: rows.readUInt32LE(offset + 6),
      field22: rows.readUInt32LE(offset + 22),
      field26: rows.readUInt32LE(offset + 26),
      field30: rows.readUInt32LE(offset + 30)
    }
  });
}
const output = path.join(root, 'pak-talents-ru.json');
fs.writeFileSync(output, JSON.stringify(talents, null, 2));
console.log(output, talents.length, 'talents');
