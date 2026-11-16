# Источники моделей и звуков 0.3

На 28.10.2026 банк содержит 59 готовых GLB, дополнительно к географическому экспорту карты. Модели нормализуются по размеру в метрах. Их авторы — Kenney и Quaternius; они не выдаются за созданные специально для Волжского Утёса. Исходные публикации и текущие SHA-256 находятся в `research/asset_provenance.json` и `data/asset_manifest.json`. Предыдущие 27 моделей описаны в `ASSETS_v02.md`.

| Новые модели | Автор / источник | Изменения |
| --- | --- | --- |
| gun_pistol, gun_rifle | Quaternius, [Low Poly Guns Pack](https://opengameart.org/content/low-poly-guns-pack), CC0 | Pistol_1 и AssaultRifle_1 из OBJ+MTL официального архива переведены в GLB. Размеры и положение меняются в игре. Названия «пистолет» и «карабин» — игровые классы; не заявляется точная копия реального оружия. |
| zombie, raider | Quaternius, [Animated Characters Pack](https://opengameart.org/content/animated-characters-pack), CC0 | FBX Zombie_Male и Soldier_Male переведены в GLB с анимациями. Удалены TRS-каналы самого skinned mesh, которые по glTF не влияют на скин. Костные каналы сохранены. Персонажи и оружие переведены на облегчённые Lambert-материалы с игровой палитрой по именам материалов; лишнее умножение вершинным цветом отключено. |
| deer | Quaternius, [Ultimate Animated Animals](https://quaternius.com/packs/ultimateanimatedanimals.html), CC0 на странице пакета | Полная GLB-конверсия из crisleyhguimaraes/space-ship, public/models/adventurers/deer.glb: Walk/Gallop/Idle. Исправлен необязательный корень скелета на фактического общего предка. Геометрия, веса и клипы сохранены. |
| horse | Quaternius, [Farm Animal Pack](https://quaternius.com/packs/farmanimal.html), [авторская CC0-публикация](https://opengameart.org/content/lowpoly-animated-farm-animal-pack) | Открытая конверсия tilakpatell.com/public/kit/farm/horse.glb. В 0.3 декоративная модель. |
| sedan, van, firetruck | Kenney, [Car Kit](https://kenney.nl/assets/car-kit), CC0 | Самодостаточные GLB из открытого конверсионного репозитория [Hidencod/tge-assets](https://github.com/Hidencod/tge-assets). Седан масштабирован до длины 4,2 м и управляется в игре; van — запасная модель. |
| apple, bottle-oil, bowl-soup, bread, can, carrot, cooking-knife, cup-tea, fish, meat-raw, mug, pot, pot-lid | Kenney, [Food Kit](https://kenney.nl/assets/food-kit), CC0 | Те же открытые GLB-конверсии. Посуда, продукты и часть запасных пропов; не каждому предмету меню соответствует своя видимая упаковка. |
| candle, character-zombie, lantern-glass, rocks | Kenney, [Graveyard Kit](https://kenney.nl/assets/graveyard-kit), CC0 | Пропы; character-zombie оставлен как запасной анимированный вариант, основной враг использует Quaternius. |
| animal-parrot | Kenney, [Cube Pets](https://kenney.nl/assets/cube-pets), CC0 | Перекрашен в тёмные цвета в рантайме для условной игровой птицы. Форма сохраняет стилизацию оригинала. |
| campfire-logs, crop-carrot, flower-purplea, log, plant-bushsmall | Kenney, [Nature Kit](https://kenney.nl/assets/nature-kit), CC0 | Готовые природные пропы. Исправлены ссылки на корень сцены: временный тождественный tmpParent ссылался на уже выбранный корень. Геометрия и пиксели сохранены. |

Для исторических CC0-пакетов сохраняются ссылки на конкретные авторские публикации. Текущая общая лицензия сайта Quaternius может отличаться от лицензии старого файла: основание этой сборки — явно опубликованные CC0-пакеты, а не предположение, что любой новый пакет автора всегда CC0.

## Новое аудио

| Файл | Автор, лицензия, источник | Обработка |
| --- | --- | --- |
| music.mp3 | TokyoGeisha, **Dream 2 Ambience**, CC0. [Авторская публикация](https://opengameart.org/content/dream-2-ambience) | Моно 22,05 кГц, MP3 64 кбит/с. Фоновая музыкальная композиция, не запись местности. |
| pistol.mp3, rifle.mp3 | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney, **The Free Firearm Sound Library**, CC0. [Источник](https://opengameart.org/content/the-free-firearm-sound-library) | Взяты A_34P.wav / C_27P.wav, начальная тишина сокращена, короткие отрывки перекодированы в моно MP3. Звуки являются библиотечными, не заявляются точными под конкретную игровую модель. |
| zombie.mp3 | Darsycho, **Zombie moans**, CC0. [Источник](https://opengameart.org/content/zombie-moans) | Короткий отрывок перекодирован в MP3. |
| engine.mp3 | **Car Engine Loop 96kHz, 4s**, qubodup, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). [Источник](https://opengameart.org/content/car-engine-loop-96khz-4s) | Перекодирован в моно 22,05 кГц, MP3; в игре меняются громкость и скорость воспроизведения. Авторство и ссылка на лицензию обязательны и сохранены в сборке. |

Прежние forest.mp3/lake.mp3 и шесть шагов Kenney сохранены. `click` и `hit` в коде используют короткие звуки из уже включённых шагов как ограниченный первый вариант фоли; это не отдельно записанные перезарядка и удар монтировкой. Окружение, музыка и эффекты включаются пользователем через настройки звука. Озвучки диалогов нет.

`game/js/world/asset-data.js` и `audio-data.js` содержат точные копии готовых файлов в base64. Поэтому текстовый патч также работает офлайн. `restore_assets.ps1` восстанавливает отдельные бинарные файлы для редакторов. Библиотека SFX целиком и FBX/Blender-архивы в игру не включены — только используемые производные.

Самостоятельно созданы модульные оболочки интерьеров, полки магазина, примитивная монтировка, игровые сооружения лагеря, электростанции, площадки, трава и снег. Основа — существующая геометрия проекта и перечисленные референсы. Фотографии, панорамы и чужие игровые ассеты SurrounDead в архив не включены.
