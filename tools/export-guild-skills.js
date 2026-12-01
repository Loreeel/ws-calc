// Decode names, descriptions and icons from guild_skills.csd.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../data');
const strings = require('../data/pak-extracted/strings_ru.json');
const data = fs.readFileSync(path.join(root, 'pak-extracted/guild_skills.csd'));
if (data.length % 134) throw Error('Invalid guild_skills.csd length');
const skills = [];
for (let offset = 0; offset < data.length; offset += 134) {
  if (data[offset] !== 2 || data[offset + 1] !== 0x83 || data[offset + 2] !== 1) throw Error('Invalid guild skill marker');
  const id = data[offset + 3];
  const nameId = data.readUInt32LE(offset + 5);
  const iconId = data.readUInt32LE(offset + 9) & 0xffffff;
  const descriptionId = data.readUInt32LE(offset + 14);
  skills.push({ id, name: strings[nameId], description: strings[descriptionId], iconId,
    iconUrl: `assets/pak-icons/db/${iconId}.png` });
}
const output = path.join(root, 'pak-guild-skills-ru.json');
fs.writeFileSync(output, JSON.stringify(skills, null, 2));
console.log(output, skills.length, 'guild skills');
