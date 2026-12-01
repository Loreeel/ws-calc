// Decode skills.csd, skill_matrix.csd and skill_book_items.csd.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../data');
const read = name => fs.readFileSync(path.join(root, 'pak-extracted', name));
const strings = JSON.parse(read('strings_ru.json'));
const data = read('skills.csd');
const skills = [];
for (let offset = 0; offset + 19 <= data.length; offset++) {
  if (data[offset] !== 8) continue;
  const id = data.readUInt32LE(offset + 3);
  const nameId = data.readUInt32LE(offset + 7);
  const descriptionId = data.readUInt32LE(offset + 11);
  const iconId = data.readUInt32LE(offset + 15);
  if (id < 1 || id > 2000 || iconId < 1 || iconId > 20000
      || !Object.hasOwn(strings, nameId) || !Object.hasOwn(strings, descriptionId)
      || strings[nameId].length > 100) continue;
  skills.push({ id, name: strings[nameId], description: strings[descriptionId],
    iconId, iconPath: `icons/db_icons/large/${iconId}.imgp`,
    iconUrl: `assets/pak-icons/db/${iconId}.png` });
}
const byId = new Map(skills.map(skill => [skill.id, skill]));
if (byId.size !== skills.length) throw Error('Duplicate skill IDs; header detection is ambiguous');

const classIds = [
  'rogue', 'barbarian', 'shaman', 'blade_dancer', 'ranger', 'druid',
  'paladin', 'priest', 'mage', 'death_knight', 'necromancer', 'warlock',
  'seeker', 'hunter', 'warden', 'charmer', 'templar', 'chieftain',
  'beastmaster', 'reaper'
];
const matrix = read('skill_matrix.csd');
const classes = {};
let position = 0;
for (const classId of classIds) {
  if (matrix[position] !== 7) throw Error('Invalid skill matrix record at ' + position);
  const count = matrix[position + 3];
  const ids = [];
  for (let index = 0; index < count; index++) {
    const id = matrix.readUInt32LE(position + 4 + index * 4);
    if (!byId.has(id)) throw Error(`Missing base skill ${id}`);
    ids.push(id);
  }
  classes[classId] = { baseSkillIds: ids, bookSkillIds: [] };
  position += 4 + count * 4;
}
if (position !== matrix.length) throw Error('Skill matrix parse incomplete');

// Class number in the book table matches the game's original 1..20 class IDs.
const bookClasses = [null, 'paladin', 'priest', 'mage', 'barbarian', 'rogue',
  'shaman', 'blade_dancer', 'ranger', 'druid', 'death_knight', 'necromancer',
  'warlock', 'seeker', 'warden', 'hunter', 'charmer', 'templar', 'chieftain',
  'beastmaster', 'reaper'];
const bookData = read('skill_book_items.csd');
if (bookData.length % 42) throw Error('Invalid book table length');
const books = [];
for (let offset = 0; offset < bookData.length; offset += 42) {
  if (bookData.readUInt16LE(offset) !== 0x2844) throw Error('Invalid book marker');
  const itemId = bookData.readUInt32LE(offset + 2);
  const nameId = bookData.readUInt32LE(offset + 12);
  const itemIconId = bookData.readUInt32LE(offset + 16);
  const skillId = bookData.readUInt32LE(offset + 34);
  const classNumber = bookData.readUInt32LE(offset + 38);
  const classId = bookClasses[classNumber] || null;
  if (classNumber && !classId) throw Error(`Unknown book class ${classNumber}`);
  if (skillId && !byId.has(skillId)) throw Error(`Missing book skill ${skillId}`);
  books.push({ itemId, name: strings[nameId] || null, itemIconId, skillId,
    classId, itemIconPath: `icons/db_icons/large/${itemIconId}.imgp`,
    itemIconUrl: `assets/pak-icons/db/${itemIconId}.png` });
  if (classId && skillId) classes[classId].bookSkillIds.push(skillId);
}
const output = path.join(root, 'pak-skills-ru.json');
fs.writeFileSync(output, JSON.stringify({ skills, classes, books }, null, 2));
console.log(output, skills.length, 'skills,', books.length, 'books,', classIds.length, 'classes');
