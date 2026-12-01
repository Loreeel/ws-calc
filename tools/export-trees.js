// Decode talents_tree_v2.csd and talents_subtrees.csd into a UI-ready catalog.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../data');
const read = name => fs.readFileSync(path.join(root, 'pak-extracted', name));
const strings = JSON.parse(read('strings_ru.json'));
const talents = JSON.parse(fs.readFileSync(path.join(root, 'pak-talents-ru.json')));
const byId = new Map(talents.map(talent => [talent.id, talent]));

const subtreeData = read('talents_subtrees.csd');
if (subtreeData.length % 18) throw Error('Invalid subtree table length');
const subtrees = [];
for (let offset = 0; offset < subtreeData.length; offset += 18) {
  if (subtreeData.readUInt16LE(offset) !== 0x1055) throw Error('Invalid subtree marker');
  const id = subtreeData.readUInt32LE(offset + 2);
  const nameId = subtreeData.readUInt32LE(offset + 6);
  const descriptionId = subtreeData.readUInt32LE(offset + 10);
  const iconId = subtreeData.readUInt32LE(offset + 14);
  subtrees.push({ id, name: strings[nameId], description: strings[descriptionId], iconId,
    iconPath: `icons/talents_subtrees/large/${iconId}.imgp`,
    iconUrl: `assets/pak-icons/subtrees/${iconId}.png` });
}
const subtreeById = new Map(subtrees.map(subtree => [subtree.id, subtree]));
const classByTree = {
  12: 'chieftain', 13: 'templar', 14: 'mage', 15: 'rogue', 17: 'paladin',
  18: 'warden', 19: 'barbarian', 20: 'death_knight', 21: 'seeker',
  22: 'blade_dancer', 23: 'ranger', 24: 'hunter', 25: 'warlock',
  26: 'priest', 27: 'druid', 28: 'shaman', 29: 'necromancer',
  31: 'charmer', 39: 'beastmaster', 40: 'reaper'
};

const data = read('talents_tree_v2.csd');
const trees = [];
let offset = 0;
while (offset < data.length) {
  const treeId = data.readUInt32LE(offset + 3);
  const nameId = data.readUInt32LE(offset + 7);
  const nodeCount = data[offset + 15];
  let position = offset + 16;
  const nodes = [];
  for (let index = 0; index < nodeCount; index++) {
    const row = data.readUInt16LE(position);
    const column = data.readUInt16LE(position + 2);
    const talentId = data.readUInt32LE(position + 4);
    const prerequisiteCount = data[position + 8];
    const prerequisites = [];
    for (let parent = 0; parent < prerequisiteCount; parent++) {
      prerequisites.push(data.readUInt32LE(position + 9 + parent * 4));
    }
    const subtreeId = data.readUInt32LE(position + 9 + prerequisiteCount * 4);
    const talent = byId.get(talentId);
    if (!talent) throw Error(`Unknown talent ${talentId} in tree ${treeId}`);
    nodes.push({ row, column, talentId, prerequisites, subtreeId: subtreeId || null,
      name: talent.name, description: talent.description, iconId: talent.iconId,
      iconPath: talent.iconPath, iconUrl: talent.iconUrl });
    position += 13 + prerequisiteCount * 4;
  }
  const ids = new Set(nodes.map(node => node.talentId));
  for (const node of nodes) {
    if (node.prerequisites.some(parent => !ids.has(parent))) throw Error(`External prerequisite in tree ${treeId}`);
    if (node.subtreeId && !subtreeById.has(node.subtreeId)) throw Error(`Unknown subtree ${node.subtreeId}`);
  }
  const type = data.readUInt32LE(position);
  const owner = data.readUInt32LE(position + 4);
  const marker = data.readUInt16LE(position + 8);
  const name = strings[nameId];
  if (!name) throw Error(`Missing tree name ${nameId}`);
  const kind = type === 1 ? 'class' : type === 2 ? 'tritons'
    : type === 3 || type === 4 || type === 5 ? 'almahad_guild' : 'event';
  trees.push({ id: treeId, name, kind, classId: classByTree[treeId] || null,
    owner, marker, nodes });
  offset = position + 10;
}
if (offset !== data.length) throw Error('Tree table parse incomplete');
const output = path.join(root, 'pak-trees-ru.json');
fs.writeFileSync(output, JSON.stringify({ trees, subtrees }, null, 2));
console.log(output, trees.length, 'trees,', trees.reduce((n, tree) => n + tree.nodes.length, 0), 'nodes,', subtrees.length, 'subtrees');
