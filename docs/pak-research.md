# Исследование `data/warspear.pak`

Архив датирован `2026-09-24`, имеет сигнатуру `MDPK`, версию 6 и содержит 93 587 записей. Заголовок занимает 26 байт; каждая запись оглавления занимает 68 байт: смещение (4), сжатый размер (4), исходный размер (4), код сжатия (1), имя UTF-8 (55). Код 0 означает хранение без сжатия, код 2 — Brotli. Это подтверждено успешной распаковкой таблиц и XML.

## Полезные записи

| Данные | Пути внутри архива |
| --- | --- |
| Таланты и схема деревьев | `talents.csd`, `talents_by_class.csd`, `talents_tree.csd`, `talents_tree_v2.csd`, `talents_subtrees.csd`, `talents_milestones.csd` |
| Навыки и книги | `skills.csd`, `skill_matrix.csd`, `skill_book_items.csd`, `skill_book_items2.dat`, `guild_skills.csd` |
| Экипировка и улучшения | `armors.csd`, `crystal_items.csd`, `rune_items.csd`, `amplifier_items.csd`, `bonuses.dat`, `formula_flexible_bonus.csd` |
| Локализация | `strings_ru.dat`, `client_ui_strings_ru.dat` и аналогичные файлы других языков |
| Иконки | `icons/db_icons/{large,small}/*.imgp`, `icons/talents_subtrees/{large,small}/*.imgp`, `icons/buffs/{large,small}/*.imgp` |

`strings_ru.dat` содержит 85 201 пару `uint32 ID` + строка UTF-16LE с нулевым терминатором. Например, ID 70795 — «Путь мага», 54447 — «Кладбище кораблей. Айвондил», 90818 — «Гильдия Авантюристов - Альмахад». Иконка `icons/talents_subtrees/large/1.imgp` содержит 12-байтовый заголовок и RGBA 128×128; конвертер создал корректный PNG.

`talents.csd` состоит из 1175 записей по 34 байта. Уже восстановлены ID таланта, ID русского названия и описания, а также ID иконки. [Экспортированный каталог](../data/pak-talents-ru.json) содержит все 1175 названий и описаний; путь иконки существует в архиве для каждой записи. Остальные поля сохранены как `raw`, поскольку их назначение пока не подтверждено. Координаты дерева и требования открытия хранятся в других таблицах.

`talents_tree_v2.csd` разобран полностью: 27 деревьев, 2734 узла. Узел содержит строку, колонку, ID таланта, список ID предшествующих узлов и ID подветки. Все ID узлов найдены в каталоге талантов; все зависимости ведут к узлам того же дерева. [Каталог деревьев](../data/pak-trees-ru.json) включает 20 классовых деревьев, дерево репутации Тритонов, три дерева гильдий Альмахада и три временных дерева. Отдельная таблица `talents_subtrees.csd` содержит 64 названия подветок и их иконки. В `talents_by_class.csd` обнаружены 12 записей по 20 соответствий, но их семантика ещё требует проверки.

`skills.csd` содержит 870 навыков с именами, описаниями и ID иконок. `skill_matrix.csd` задаёт стартовые навыки 20 классов. `skill_book_items.csd` связывает 259 предметов-учебников с навыками, из них 78 имеют ID класса 0 (внеклассовые). [Каталог навыков и книг](../data/pak-skills-ru.json) содержит эти связи. Для 12 технических/монстровых навыков соответствующей иконки в `icons/db_icons/large` нет; остальные найденные иконки и 64 иконки подветок преобразованы в PNG в `assets/pak-icons/`.

`guild_skills.csd` содержит 24 записи по 134 байта. Названия, описания и иконки восстановлены в [каталоге навыков гильдии](../data/pak-guild-skills-ru.json). Числовые значения по уровням требуют отдельной проверки.

Таблицы `crystal_items.csd` и `rune_items.csd` содержат соответственно 198 и 69 записей по 42 байта. [Каталог зачарований](../data/pak-enchants-ru.json) восстанавливает ID предметов, русские названия и иконки. Числовые бонусы и формула усиления в этих записях ещё не подтверждены.

## Повторить извлечение

```powershell
node tools/pak.js list talents
node tools/pak.js extract talents.csd
node tools/pak.js extract strings_ru.dat
node tools/pak-assets.js strings data/pak-extracted/strings_ru.dat data/pak-extracted/strings_ru.json
node tools/export-talents.js
node tools/pak.js extract talents_tree_v2.csd
node tools/pak.js extract talents_subtrees.csd
node tools/export-trees.js
node tools/pak.js extract skills.csd
node tools/pak.js extract skill_matrix.csd
node tools/pak.js extract skill_book_items.csd
node tools/export-skills.js
node tools/pak.js extract guild_skills.csd
node tools/export-guild-skills.js
node tools/pak.js extract crystal_items.csd
node tools/pak.js extract rune_items.csd
node tools/export-enchants.js
node tools/export-icons.js
node tools/pak.js extract icons/talents_subtrees/large/1.imgp
node tools/pak-assets.js icon data/pak-extracted/icons/talents_subtrees/large/1.imgp data/pak-extracted/sample.png
```

Вывод `data/pak-extracted/` игнорируется Git. Для экранов калькулятора требуется следующий этап: декодировать записи `.csd`, связать ID локализации и иконок с навыками/талантами, восстановить координаты и зависимости дерева, затем проверить формулы усиления и кристаллов по игровым значениям. Пока эти связи не установлены, показывать их в интерфейсе как игровые данные было бы недостоверно.

Описание сжатия MDPK подтверждается [скриптом QuickBMS](https://www.extractor.ru/ipb/index.php?showtopic=2212); структура текущего архива проверена локально.
