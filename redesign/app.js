(function () {
  'use strict';
  const FACTIONS = [
    { id: 'chosen', name: 'Избранные', sigil: '✺', classes: [['paladin','Паладин'],['priest','Жрец'],['mage','Маг'],['seeker','Искатель'],['templar','Храмовник']] },
    { id: 'firstborn', name: 'Перворожденные', sigil: '✧', classes: [['blade_dancer','Разящий клинок'],['ranger','Рейнджер'],['druid','Друид'],['warden','Страж'],['beastmaster','Ловчий']] },
    { id: 'mountain_clans', name: 'Горные кланы', sigil: '⟁', classes: [['barbarian','Варвар'],['rogue','Разбойник'],['shaman','Шаман'],['hunter','Охотник'],['chieftain','Вождь']] },
    { id: 'forsaken', name: 'Проклятые', sigil: '♜', classes: [['death_knight','Рыцарь смерти'],['necromancer','Некромант'],['warlock','Чернокнижник'],['charmer','Заклинатель'],['reaper','Жнец']] }
  ];
  const SLOT_NAMES = ['Плащ','Шлем','Амулет','Оружие','Доспех','Оружие или щит','Кольцо','Пояс','Кольцо','Перчатки','Реликвия','Браслет','Браслет','Ботинки','Браслет'];
  const SLOT_ICONS = ['◒','♙','◇','⚔','♜','⚔','◌','▰','◌','✣','▣','✧','◌','⌘','◌'];
  const GUILD_NAMES = ['Физическая защита гильдии','Магическая защита гильдии','Здоровье гильдии','Энергия гильдии','Регенерация здоровья гильдии','Регенерация энергии гильдии','Сила гильдии','Мощь гильдии','Превосходство гильдии','Меткость гильдии','Несокрушимость гильдии'];
  const CASTLES = ['Сердце леса','Логово ягуара','Драконий мыс','Небесный оплот','Морская Черепаха'];
  const STORAGE_KEY = 'ws-calc-redesign-v1';
  const $ = selector => document.querySelector(selector);
  const data = { trees: [], skills: [], guild: [] };
  let state = loadState();
  let activeTree = null;
  let focusedTalent = null;
  let activeTab = 'talents';

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      return { faction: saved.faction || 'chosen', classId: saved.classId || 'paladin', treeId: saved.treeId || null,
        selected: saved.selected || {}, guild: saved.guild || {}, castle: saved.castle || CASTLES[0],
        attackStacks: saved.attackStacks || 0, defenseStacks: saved.defenseStacks || 0,
        castleAttack: !!saved.castleAttack, castleHeal: !!saved.castleHeal };
    } catch (_) { return { faction: 'chosen', classId: 'paladin', treeId: null, selected: {}, guild: {}, castle: CASTLES[0], attackStacks: 0, defenseStacks: 0, castleAttack: false, castleHeal: false }; }
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function iconUrl(iconId) { return `../assets/pak-icons/db/${iconId}.png`; }
  function faction() { return FACTIONS.find(item => item.id === state.faction) || FACTIONS[0]; }
  function classLabel(classId) { return FACTIONS.flatMap(item => item.classes).find(item => item[0] === classId)?.[1] || classId; }
  function classIcon(classId) {
    const firstId = data.skills.classes[classId]?.baseSkillIds[0];
    const skill = data.skills.skills?.find(item => item.id === firstId);
    return skill ? iconUrl(skill.iconId) : '';
  }
  function image(src, alt = '') { const img = document.createElement('img'); img.src = src; img.alt = alt; img.loading = 'lazy'; img.onerror = () => { img.style.visibility = 'hidden'; }; return img; }
  function button(text, className, action) { const element = document.createElement('button'); element.type = 'button'; element.className = className; element.textContent = text; element.addEventListener('click', action); return element; }

  function renderEquipment() {
    const root = $('#equipmentGrid'); root.replaceChildren();
    SLOT_NAMES.forEach((name, index) => {
      const slot = document.createElement('div'); slot.className = 'equipment-slot'; slot.title = name; slot.setAttribute('aria-label', name + ': пусто');
      const symbol = document.createElement('span'); symbol.textContent = SLOT_ICONS[index]; symbol.style.cssText = 'position:relative;z-index:1;color:#68727a;font:32px Georgia,serif;filter:grayscale(1)';
      slot.appendChild(symbol); root.appendChild(slot);
    });
  }
  function renderCharacter() {
    $('#selectedClassName').textContent = classLabel(state.classId);
    $('#selectedFactionName').textContent = faction().name;
    $('#selectedClassIcon').src = classIcon(state.classId);
  }
  function renderPicker() {
    const factionRoot = $('#factionOptions'); factionRoot.replaceChildren();
    FACTIONS.forEach(item => {
      const option = button('', 'choice-card' + (item.id === state.faction ? ' is-active' : ''), () => {
        state.faction = item.id; state.classId = item.classes[0][0]; state.treeId = null; save(); renderPicker(); renderCharacter(); renderTrees();
      });
      option.dataset.faction = item.id;
      const sigil = document.createElement('span'); sigil.className = 'sigil'; sigil.textContent = item.sigil;
      const label = document.createElement('span'); label.textContent = item.name;
      option.append(sigil, label); factionRoot.appendChild(option);
    });
    const classRoot = $('#classOptions'); classRoot.replaceChildren();
    faction().classes.forEach(([id, label]) => {
      const option = button('', 'choice-card' + (id === state.classId ? ' is-active' : ''), () => {
        state.classId = id; state.treeId = null; save(); renderCharacter(); renderPicker(); renderTrees(); $('#classDialog').close();
      });
      option.append(image(classIcon(id)), document.createTextNode(label)); classRoot.appendChild(option);
    });
  }
  function chosenTrees() {
    return data.trees.trees.filter(tree => tree.classId === state.classId || tree.kind === 'tritons' || tree.kind === 'almahad_guild');
  }
  function renderTrees() {
    const options = chosenTrees();
    activeTree = options.find(tree => tree.id === state.treeId) || options.find(tree => tree.classId === state.classId) || options[0];
    if (!activeTree) return;
    state.treeId = activeTree.id; save(); focusedTalent = null;
    const chooser = $('#treeChooser'); chooser.replaceChildren();
    options.forEach(tree => {
      const shortName = tree.kind === 'class' ? 'Путь класса' : tree.kind === 'tritons' ? 'Тритоны' : tree.name.replace('Гильдия ', '');
      const tab = button(shortName, 'tree-choice' + (tree.id === activeTree.id ? ' is-active' : ''), () => {
        state.treeId = tree.id; save(); renderTrees(); $('#treeViewport').scrollTo(0, 0);
      });
      tab.role = 'tab'; tab.setAttribute('aria-selected', String(tree.id === activeTree.id)); chooser.appendChild(tab);
    });
    $('#treeHeading').textContent = activeTree.name;
    $('#treeSubtitle').textContent = activeTree.kind === 'class' ? `Дерево класса ${classLabel(state.classId).toLowerCase()} · ${activeTree.nodes.length} талантов`
      : activeTree.kind === 'tritons' ? 'Постоянные таланты репутации Айвондила' : 'Постоянные таланты гильдии Альмахада';
    renderTreeCanvas(); renderTalentDetails();
  }
  function treeSelection() { return state.selected[activeTree.id] || (state.selected[activeTree.id] = []); }
  function renderTreeCanvas() {
    const nodes = activeTree.nodes;
    const maxRow = Math.max(...nodes.map(item => item.row));
    const maxColumn = Math.max(...nodes.map(item => item.column));
    const width = Math.max(782, 45 + maxColumn * 96 + 100);
    const height = 60 + maxRow * 88 + 100;
    const canvas = $('#treeCanvas'); canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    const nodeRoot = $('#treeNodes'); nodeRoot.replaceChildren();
    const selected = new Set(treeSelection());
    const coordinates = new Map();
    nodes.forEach(node => {
      const x = 45 + node.column * 96; const y = 35 + node.row * 88;
      coordinates.set(node.talentId, { x, y });
      const tile = button('', 'talent-node' + (selected.has(node.talentId) ? ' is-selected' : '') + (node.subtreeId ? ' is-subtree' : '') + (focusedTalent === node.talentId ? ' is-focused' : ''), () => {
        focusedTalent = node.talentId; renderTreeCanvas(); renderTalentDetails();
      });
      tile.style.left = x + 'px'; tile.style.top = y + 'px'; tile.title = node.name;
      tile.setAttribute('aria-label', node.name + (selected.has(node.talentId) ? ', выбран' : ''));
      const selectedIcon = document.createElement('span'); selectedIcon.className = 'selected-indicator'; selectedIcon.textContent = '✓';
      tile.append(image(iconUrl(node.iconId)), selectedIcon); nodeRoot.appendChild(tile);
    });
    const svg = $('#treeLinks'); svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    nodes.forEach(node => node.prerequisites.forEach(parentId => {
      const start = coordinates.get(parentId); const end = coordinates.get(node.talentId);
      if (!start || !end) return;
      const parentX = start.x + 34; const parentY = start.y + 34; const childX = end.x + 34; const childY = end.y + 34;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let path;
      if (Math.abs(childY - parentY) < 20) path = `M ${parentX} ${parentY} L ${childX} ${childY}`;
      else { const midY = (parentY + childY) / 2; path = `M ${parentX} ${parentY} L ${parentX} ${midY} L ${childX} ${midY} L ${childX} ${childY}`; }
      line.setAttribute('d', path); line.setAttribute('class', 'tree-edge' + (selected.has(parentId) && selected.has(node.talentId) ? ' is-active' : ''));
      svg.appendChild(line);
    }));
    $('#selectionCounter').textContent = `${selected.size} выбрано`;
  }
  function renderTalentDetails() {
    const root = $('#talentDetails'); root.replaceChildren();
    const node = activeTree.nodes.find(item => item.talentId === focusedTalent);
    if (!node) { root.innerHTML = '<div class="details-empty"><span>✧</span><h3>Выберите талант</h3><p>Нажмите на узел дерева, чтобы увидеть его описание и связи.</p></div>'; return; }
    const head = document.createElement('div'); head.className = 'details-head';
    const title = document.createElement('div'); const titleName = document.createElement('h3'); titleName.textContent = node.name;
    const position = document.createElement('small'); position.textContent = `Ряд ${node.row + 1} · колонка ${node.column + 1}`;
    title.append(titleName, position); head.append(image(iconUrl(node.iconId)), title); root.appendChild(head);
    const description = document.createElement('p'); description.className = 'talent-description'; description.textContent = node.description || 'Описание отсутствует в архиве.'; root.appendChild(description);
    if (node.prerequisites.length) {
      const label = document.createElement('div'); label.className = 'prereq-label'; label.textContent = 'Связан с талантами';
      const list = document.createElement('p'); list.className = 'prereq-list'; list.textContent = node.prerequisites.map(id => activeTree.nodes.find(item => item.talentId === id)?.name || id).join(' · ');
      root.append(label, list);
    }
    if (node.subtreeId) {
      const subtree = data.trees.subtrees.find(item => item.id === node.subtreeId);
      if (subtree) { const text = document.createElement('p'); text.className = 'prereq-list'; text.textContent = `Подветка: ${subtree.name}`; root.appendChild(text); }
    }
    const selected = treeSelection().includes(node.talentId);
    root.appendChild(button(selected ? '✓ Выбран — убрать' : 'Выбрать талант', 'select-talent' + (selected ? ' is-selected' : ''), () => {
      const list = treeSelection(); const index = list.indexOf(node.talentId);
      if (index >= 0) list.splice(index, 1); else list.push(node.talentId);
      save(); renderTreeCanvas(); renderTalentDetails();
    }));
    const note = document.createElement('p'); note.className = 'details-note'; note.textContent = 'Выбор сохраняется в этом браузере. Ранги и бонусы пока не включены в расчёт.'; root.appendChild(note);
  }
  function renderGuild() {
    const root = $('#guildSkills'); root.replaceChildren();
    GUILD_NAMES.forEach(name => {
      const skill = data.guild.find(item => item.name === name); if (!skill) return;
      const row = document.createElement('div'); row.className = 'setting-row';
      const icon = document.createElement('span'); icon.className = 'setting-icon'; icon.append(image(iconUrl(skill.iconId)));
      const copy = document.createElement('span'); copy.className = 'setting-copy';
      const label = document.createElement('strong'); label.textContent = name;
      const desc = document.createElement('small'); desc.textContent = skill.description || '';
      copy.append(label, desc); const levels = document.createElement('span'); levels.className = 'level-options';
      for (let level = 0; level <= 3; level++) {
        const option = button(level ? String(level) : 'Нет', (state.guild[skill.id] || 0) === level ? 'is-active' : '', () => { state.guild[skill.id] = level; save(); renderGuild(); });
        option.setAttribute('aria-label', `${name}: ${level ? 'уровень ' + level : 'нет'}`); levels.appendChild(option);
      }
      row.append(icon, copy, levels); root.appendChild(row);
    });
  }
  function renderCastle() {
    const locations = $('#castleLocations'); locations.replaceChildren();
    CASTLES.forEach(name => locations.appendChild(button(name, name === state.castle ? 'is-active' : '', () => { state.castle = name; save(); renderCastle(); })));
    const root = $('#castleBuffs'); root.replaceChildren();
    const effects = [
      ['Атакующий инстинкт','attackStacks','До 5 уровней замкового усиления атаки.','⚔','stepper'],
      ['Защитный инстинкт','defenseStacks','До 5 уровней замкового усиления защиты.','⛨','stepper'],
      ['Исключительная атака','castleAttack','Эффект атакующих навыков членов гильдии.','✦','toggle'],
      ['Исключительное лечение','castleHeal','Эффект лечащих навыков членов гильдии.','✚','toggle']
    ];
    effects.forEach(([name,key,description,glyph,kind]) => {
      const row = document.createElement('div'); row.className = 'setting-row';
      const icon = document.createElement('span'); icon.className = 'setting-icon'; icon.textContent = glyph;
      const copy = document.createElement('span'); copy.className = 'setting-copy';
      const label = document.createElement('strong'); label.textContent = name;
      const desc = document.createElement('small'); desc.textContent = description; copy.append(label,desc); row.append(icon,copy);
      if (kind === 'stepper') {
        const control = document.createElement('span'); control.className = 'stepper';
        control.append(button('−','',() => { state[key] = Math.max(0, (state[key] || 0) - 1); save(); renderCastle(); }));
        const value = document.createElement('strong'); value.textContent = `${state[key] || 0} / 5`; control.append(value);
        control.append(button('+','',() => { state[key] = Math.min(5, (state[key] || 0) + 1); save(); renderCastle(); })); row.append(control);
      } else row.append(button(state[key] ? 'Активно' : 'Активировать', 'toggle-btn' + (state[key] ? ' is-active' : ''), () => { state[key] = !state[key]; save(); renderCastle(); }));
      root.appendChild(row);
    });
  }
  function bindEvents() {
    $('#openClassPicker').addEventListener('click', () => $('#classDialog').showModal());
    $('#closeClassPicker').addEventListener('click', () => $('#classDialog').close());
    $('#classDialog').addEventListener('click', event => { if (event.target === $('#classDialog')) $('#classDialog').close(); });
    document.querySelectorAll('.main-tab').forEach(tab => tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab;
      document.querySelectorAll('.main-tab').forEach(item => item.classList.toggle('is-active', item.dataset.tab === activeTab));
      $('#talentsView').classList.toggle('is-active', activeTab === 'talents');
      $('#guildView').classList.toggle('is-active', activeTab === 'guild');
    }));
  }
  async function start() {
    renderEquipment(); bindEvents();
    try {
      const files = ['pak-trees-ru.json','pak-skills-ru.json','pak-guild-skills-ru.json'];
      const responses = await Promise.all(files.map(file => fetch('../data/' + file)));
      if (responses.some(response => !response.ok)) throw Error('Файлы данных не найдены. Откройте страницу через локальный веб-сервер.');
      [data.trees, data.skills, data.guild] = await Promise.all(responses.map(response => response.json()));
      if (!FACTIONS.some(item => item.id === state.faction && item.classes.some(([id]) => id === state.classId))) {
        state.faction = 'chosen'; state.classId = 'paladin';
      }
      renderCharacter(); renderPicker(); renderTrees(); renderGuild(); renderCastle();
    } catch (error) {
      const box = document.createElement('p'); box.className = 'error-box'; box.textContent = 'Не удалось загрузить игровые данные: ' + error.message;
      $('#talentsView').replaceChildren(box);
    }
  }
  start();
})();
