# Источники, авторы и лицензии

## OpenStreetMap

© OpenStreetMap contributors. Данные доступны по Open Database License 1.0 (ODbL).

- https://www.openstreetmap.org/copyright
- https://opendatacommons.org/licenses/odbl/1-0/

Исходная выгрузка, `data/location.json`, производные векторы в GeoJSON и картографическая геометрия сохраняют происхождение OSM. Производная база картографических данных предоставляется под ODbL 1.0. Это не заявление об исключительных правах на чужие данные. В интерфейсе и на карте приведена атрибуция. Авторский код отделён от базы данных.

## Рельеф Mapzen / Tilezen Terrain Tiles

Terrain Tiles accessed 2026-10-27 from https://registry.opendata.aws/terrain-tiles/.

Источник: открытый bucket elevation-tiles-prod, файл skadi/N53/N53E049.hgt.gz. Мозаика может включать несколько поставщиков; состав конкретных пикселей этого файла не был независимо установлен. Сохранён полный список указаний поставщиков в `research/terrain_provider_attribution.md`.

Поставщик требует сохранять соответствующие исходникам указания. Среди глобальных поставщиков: USGS SRTM / GMTED2010; для европейских слоёв также указаны данные Copernicus EU-DEM. Нельзя объявлять всю мозаику данными одного спутника без проверки происхождения.

- https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- https://github.com/tilezen/joerd/tree/master/docs

## Three.js

Three.js 0.158.0. Copyright © 2010–2023 three.js authors. MIT License. Полный текст: `game/vendor/THREE_LICENSE.txt`. Библиотека включена локально; CDN для запуска не используется.

## Звук

| Файл | Автор / работа | Лицензия | Что загружено |
| --- | --- | --- | --- |
| game/assets/audio/forest.mp3 | deadrobotmusic — Forest Ambience 1 | CC0 1.0 | Публичный HQ MP3 preview |
| game/assets/audio/lake.mp3 | TRP — 200906 Water waves lapping, lake, gentle, close, PEC 9am.flac | CC0 1.0 | Публичный HQ MP3 preview |

- https://freesound.org/people/deadrobotmusic/sounds/687053/
- https://freesound.org/people/TRP/sounds/568819/
- https://creativecommons.org/publicdomain/zero/1.0/

Имена авторов указаны добровольно. Ни авторы, ни Freesound не заявляли поддержку проекта. Это не локальные записи Волжского Утёса. Оригинальные WAV/FLAC не загружались через авторизованный аккаунт; в сборке используется общедоступная MP3-версия.

## Фотографии, схемы, панорамы и видео

Фото/видео volgacliff.ru, схема Путёвка.ком, изображения и панорамы Google Maps, фотографии и схемы администрации использованы для исследования. Они не объявлены CC0, не включены в игровые текстуры и не перепакованы в пользовательский архив. Ссылки и результаты сопоставления находятся в исследовании. Источники сохраняют свои права.

## Собственные материалы

Процедурные текстуры в `game/assets/textures`, генераторы, интерфейс и код сцены созданы для этого проекта. Они не содержат скопированных пикселей фотографий. Геометрия, происходящая из OSM, отмечена отдельно от оригинального кода и декоративных деталей. В этой сборке нет позаимствованного кода или ассетов Last Day on Earth, Synty либо SurrounDead.
