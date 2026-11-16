"""Author the original RUBEZH ruleset; all values are game balance, not medical advice."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
items = {}

def item(key, name, category, mass, value, **extra):
    items[key] = dict(name=name, category=category, mass=mass, value=value, stack=extra.pop('stack', 10), **extra)

for key, name, mass, value in [
    ('wood', 'Сухие ветки', .35, 2), ('stone', 'Камень', .4, 1), ('scrap', 'Металлолом', .3, 6),
    ('cloth', 'Ткань', .08, 4), ('rope', 'Верёвка', .15, 9), ('wire', 'Провод', .1, 10),
    ('tape', 'Изолента', .08, 8), ('nails', 'Гвозди', .06, 3), ('charcoal', 'Уголь', .1, 5),
    ('electronics', 'Электродетали', .2, 30), ('empty_can', 'Пустая банка', .04, 1),
    ('bottle', 'Пустая бутылка', .04, 2), ('compost', 'Компост', .3, 2), ('seed', 'Семена овощей', .01, 7)]:
    item(key, name, 'material', mass, value, stack=30)

for key, name, mass, value in [
    ('pot', 'Походный котелок', .65, 35), ('knife', 'Нож', .22, 28), ('axe', 'Топор', 1.4, 50),
    ('tools', 'Набор инструментов', 1.1, 65), ('matches', 'Спички', .02, 8),
    ('repair_kit', 'Ремкомплект', .8, 45), ('filter', 'Фильтр', .12, 20),
    ('battery', 'Батарейки', .08, 12), ('warm_coat', 'Тёплая куртка', 1.2, 70),
    ('mask', 'Респиратор', .3, 80), ('backpack', 'Походный рюкзак', .7, 90)]:
    item(key, name, 'tool', mass, value, stack=1)
item('fuel', 'Бензин · 1 л', 'fuel', .76, 28, stack=20)
item('bandage', 'Бинт', 'medical', .05, 15)
item('medicine', 'Медикаменты', 'medical', .07, 45)
item('herbal_pack', 'Травяной сбор', 'medical', .03, 12)

for key, name, kcal, water, mass, life in [
    ('water', 'Чистая вода · 0,5 л', 0, .5, .52, 720),
    ('dirty_water', 'Сырая вода · 0,5 л', 0, .5, .52, 240),
    ('berries', 'Лесные ягоды', 80, .08, .16, 24),
    ('herbs', 'Игровые лекарственные травы', 0, 0, .03, 72),
    ('tea_leaf', 'Чай', 0, 0, .03, 1440),
    ('tea', 'Горячий чай', 0, .45, .48, 24),
    ('herbal_tea', 'Травяной чай', 0, .45, .48, 18),
    ('bread', 'Хлеб', 390, 0, .18, 72),
    ('canned', 'Консервы', 440, .08, .36, 8760),
    ('raw_meat', 'Сырое мясо', 310, .02, .3, 10),
    ('cooked_meat', 'Жареное мясо', 310, .01, .25, 24),
    ('raw_fish', 'Сырая рыба', 210, .04, .3, 8),
    ('cooked_fish', 'Запечённая рыба', 210, .02, .24, 20),
    ('vegetable', 'Овощи', 130, .15, .3, 120),
    ('potato', 'Картофель', 230, .03, .3, 480),
    ('stew', 'Мясная похлёбка', 335, .35, .65, 24),
    ('porridge', 'Каша', 350, .18, .45, 36),
    ('grain', 'Крупа', 350, 0, .15, 1440),
    ('salt', 'Соль', 0, 0, .03, 8760),
    ('pepper', 'Чёрный перец', 0, 0, .01, 8760),
    ('spice_herb', 'Сушёная зелень', 0, 0, .02, 720)]:
    item(key, name, 'food', mass, max(4, round(kcal / 20 + water * 20)), kcal=kcal, water=water, life=life,
         edible=key not in ['herbs', 'tea_leaf', 'grain', 'salt', 'pepper', 'spice_herb'],
         risky=key in ['dirty_water', 'raw_meat', 'raw_fish'], warm=key in ['tea', 'herbal_tea', 'stew', 'porridge'])
item('pistol', 'Пистолет', 'weapon', .8, 180, stack=1, weapon=True)
item('rifle', 'Карабин', 'weapon', 3.1, 420, stack=1, weapon=True)
item('crowbar', 'Монтировка', 'weapon', 1.1, 35, stack=1, weapon=True)
item('ammo9', 'Патрон 9 мм', 'ammo', .012, 5, stack=50)
item('ammo_rifle', 'Патрон карабина', 'ammo', .018, 8, stack=40)
item('library_note', 'Журнал энергетика', 'quest', .03, 0, stack=1)
item('relay', 'Реле питания', 'quest', .2, 0, stack=1)
item('bunker_key', 'Ключ от убежища', 'quest', .04, 0, stack=1)
item('beacon', 'Аварийный радиомаяк', 'quest', .8, 0, stack=1)

recipes = []
def recipe(key, name, station, seconds, needs, output, tools=None):
    recipes.append(dict(id=key, name=name, station=station, seconds=seconds, needs=needs, output=output, tools=tools or []))
recipe('bandage', 'Чистые бинты', 'hand', 4, {'cloth': 2, 'water': 1}, {'bandage': 3})
recipe('rope', 'Плетёная верёвка', 'hand', 5, {'cloth': 4}, {'rope': 1})
recipe('herbal_pack', 'Подготовить травяной сбор', 'hand', 5, {'herbs': 3, 'cloth': 1}, {'herbal_pack': 1}, ['knife'])
recipe('filter', 'Собрать сменный фильтр', 'bench', 12, {'charcoal': 2, 'cloth': 2, 'bottle': 1}, {'filter': 1}, ['tools'])
recipe('repair_kit', 'Ремкомплект', 'bench', 15, {'scrap': 4, 'tape': 2, 'wire': 1}, {'repair_kit': 1}, ['tools'])
recipe('relay', 'Восстановить реле', 'bench', 18, {'electronics': 2, 'wire': 2, 'scrap': 1}, {'relay': 1}, ['tools'])
recipe('boil', 'Вскипятить воду', 'heat', 8, {'dirty_water': 1}, {'water': 1}, ['pot'])
recipe('tea', 'Заварить чай', 'heat', 8, {'water': 1, 'tea_leaf': 1}, {'tea': 1}, ['pot'])
recipe('herbal_tea', 'Травяной чай', 'heat', 9, {'water': 1, 'herbs': 2}, {'herbal_tea': 1}, ['pot'])
recipe('meat', 'Приготовить мясо', 'heat', 12, {'raw_meat': 1}, {'cooked_meat': 1}, ['pot'])
recipe('fish', 'Приготовить рыбу', 'heat', 11, {'raw_fish': 1}, {'cooked_fish': 1}, ['pot'])
recipe('stew', 'Мясная похлёбка', 'heat', 18, {'raw_meat': 1, 'potato': 1, 'vegetable': 1, 'water': 1}, {'stew': 2}, ['pot'])
recipe('porridge', 'Сварить кашу', 'heat', 12, {'grain': 2, 'water': 1}, {'porridge': 2}, ['pot'])
recipe('dry_herbs', 'Высушить зелень', 'heat', 9, {'herbs': 2}, {'spice_herb': 2}, ['pot'])
recipe('compost', 'Переработать остатки', 'hand', 5, {'berries': 2, 'herbs': 1}, {'compost': 1})

tables = {
 'kitchen': [('water', 15, 1, 2), ('canned', 15, 1, 2), ('grain', 12, 1, 3), ('salt', 9, 1, 2), ('tea_leaf', 10, 1, 2), ('pot', 4, 1, 1), ('pepper', 5, 1, 1), ('bottle', 5, 1, 2)],
 'wardrobe': [('cloth', 15, 1, 3), ('warm_coat', 3, 1, 1), ('rope', 6, 1, 1), ('backpack', 1, 1, 1), ('bandage', 3, 1, 2)],
 'bathroom': [('bandage', 14, 1, 3), ('medicine', 3, 1, 1), ('cloth', 8, 1, 3), ('water', 5, 1, 1)],
 'garage': [('scrap', 14, 2, 5), ('fuel', 9, 1, 4), ('tools', 5, 1, 1), ('repair_kit', 4, 1, 1), ('wire', 9, 1, 3), ('electronics', 5, 1, 2), ('tape', 7, 1, 2), ('axe', 3, 1, 1)],
 'supermarket': [('canned', 15, 1, 3), ('grain', 14, 1, 3), ('water', 14, 1, 3), ('potato', 9, 1, 3), ('salt', 8, 1, 2), ('pepper', 5, 1, 2), ('tea_leaf', 9, 1, 3), ('seed', 7, 1, 2), ('bread', 5, 1, 1)],
 'security': [('pistol', 5, 1, 1), ('ammo9', 20, 6, 12), ('bandage', 5, 1, 2), ('battery', 4, 1, 2)],
 'bunker': [('ammo9', 14, 5, 14), ('ammo_rifle', 13, 4, 10), ('pistol', 3, 1, 1), ('rifle', 2, 1, 1), ('mask', 5, 1, 1), ('filter', 8, 1, 2), ('medicine', 8, 1, 2), ('electronics', 7, 1, 2)],
 'forest': [('wood', 18, 1, 3), ('stone', 9, 1, 2)],
 'camp': [('cloth', 12, 1, 3), ('matches', 6, 1, 1), ('canned', 8, 1, 2), ('rope', 7, 1, 2), ('battery', 4, 1, 2)],
 'zombie': [('cloth', 15, 1, 2), ('bottle', 6, 1, 1), ('ammo9', 2, 1, 4)],
 'library': [('tea_leaf', 5, 1, 2), ('cloth', 5, 1, 2), ('battery', 5, 1, 1)],
 'firestation': [('axe', 6, 1, 1), ('bandage', 8, 1, 3), ('repair_kit', 8, 1, 1), ('fuel', 9, 1, 4)],
}
data = dict(version='0.3.0', items=items, recipes=recipes, loot=tables,
 weapons={
  'crowbar': dict(name='Монтировка', damage=31, reach=2, interval=.75, stamina=17, noise=7, model='crowbar'),
  'pistol': dict(name='Пистолет', damage=34, reach=65, interval=.32, mag=12, reload=1.8, ammo='ammo9', noise=95, model='gun_pistol'),
  'rifle': dict(name='Карабин', damage=57, reach=125, interval=.23, mag=20, reload=2.6, ammo='ammo_rifle', noise=160, model='gun_rifle')},
 seasons=[dict(id='summer',name='Лето',temperature=24,berries=True,crops=True),dict(id='autumn',name='Осень',temperature=10,berries=True,crops=True),dict(id='winter',name='Зима',temperature=-9,berries=False,crops=False),dict(id='spring',name='Весна',temperature=12,berries=False,crops=True)],
 starter={'water':1,'bread':1,'canned':1,'crowbar':1,'pot':1,'matches':1,'bandage':2,'wood':3,'tea_leaf':1,'seed':2},
 story=[
  dict(id='grandma',title='Лето, которого не было',text='Вы приехали на лето к бабушке. Над Волгой закрылся туман. Поговорите с ней: в квартире №1 дома №4.',kind='talk',target='grandma',goal=1),
  dict(id='supply',title='До темноты',text='В «Пятёрочке» найдите консервы и две бутылки воды. Вернитесь к бабушке.',kind='delivery',target='grandma',needs={'canned':1,'water':2}),
  dict(id='hot_tea',title='Свет после заката',text='Приготовьте чай на костре или на плите после 20:00. Инструменты и котелок не расходуются.',kind='craft',target='tea',goal=1),
  dict(id='library',title='Журнал энергетика',text='Найдите журнал в библиотеке главного корпуса санатория. Записи указывают на ночной ветер над Светёлкой.',kind='item',target='library_note',goal=1),
  dict(id='relay',title='Дежурная частота',text='Найдите в гаражах детали. На верстаке соберите реле и передайте механику у мастерской.',kind='delivery',target='mechanic',needs={'relay':1}),
  dict(id='bunker',title='Ниже уровня тумана',text='Механик дал ключ. Спуститесь в учебное убежище у посёлка и прочитайте аварийный протокол.',kind='visit',target='bunker',goal=1),
  dict(id='ending',title='Рубеж',text='Доставьте радиомаяк на вертолётную площадку ночью. Вы узнаете: туман не выпускает заражение, а удерживает его. Эвакуацию придётся ждать вместе с жителями.',kind='visit',target='helipad',goal=1)
 ])
# 0.4 gameplay additions. Values are tunable game balance.
item('thermos', 'Пустой термос', 'tool', .45, 42, stack=1)
item('thermos_tea', 'Чай в термосе', 'food', .9, 50, stack=1, kcal=0, water=.45, life=30, edible=True, warm=True, hotHours=8)
item('salted_meat', 'Солёное вяленое мясо', 'food', .22, 32, kcal=310, water=-.03, life=120, edible=True)
item('veg_soup', 'Овощной суп', 'food', .55, 20, kcal=180, water=.3, life=24, edible=True, warm=True)
item('fish_soup', 'Рыбная похлёбка', 'food', .6, 25, kcal=170, water=.3, life=18, edible=True, warm=True)
item('berry_tea', 'Ягодный чай', 'food', .55, 16, kcal=80, water=.48, life=18, edible=True, warm=True)
item('car_battery', 'Автомобильный аккумулятор', 'tool', 12, 100, stack=1)
item('cassette', 'Кассета «Зарница»', 'quest', .04, 0, stack=1)
item('weather_record', 'Метеозапись базы', 'quest', .03, 0, stack=1)
item('port_note', 'Записка портового дежурного', 'quest', .03, 0, stack=1)
recipe('thermos', 'Собрать термос', 'bench', 14, {'scrap':2,'bottle':1,'cloth':1}, {'thermos':1}, ['tools'])
recipe('fill_thermos', 'Чай в термос', 'hand', 2, {'tea':1,'thermos':1}, {'thermos_tea':1})
recipe('salted_meat', 'Солёная дорожная заготовка', 'heat', 30, {'raw_meat':1,'salt':1}, {'salted_meat':1}, ['pot'])
recipe('veg_soup', 'Овощной суп', 'heat', 16, {'vegetable':1,'potato':1,'water':1}, {'veg_soup':2}, ['pot'])
recipe('fish_soup', 'Рыбная похлёбка', 'heat', 18, {'raw_fish':1,'vegetable':1,'water':1}, {'fish_soup':2}, ['pot'])
recipe('berry_tea', 'Заварить ягодный чай', 'heat', 10, {'berries':1,'tea_leaf':1,'water':1}, {'berry_tea':1}, ['pot'])
recipe('charcoal', 'Получить уголь из веток', 'heat', 25, {'wood':2}, {'charcoal':2}, ['matches'])
data['version']='0.4.0'
data['items']=items
data['recipes']=recipes
data['items']['stew']['water']=.32
# The same pot is an instrument, the liquid's bottle is returned by SurvivalState.
data['story'][1]['text']='Найдите где угодно консервы и две бутылки чистой воды. Можно обыскать Пятёрочку или соседние квартиры. Передайте припасы бабушке.'
data['story'][4]['text']='Механик оставил набор деталей в ящике слева от верстака. Соберите реле на верстаке и передайте ему. Обычные гаражи дадут запас для других ремонтов.'
data['story'][6].update(kind='action',target='beacon',text='Принесите радиомаяк на вертолётную площадку. После 20:00 лично установите его и дождитесь ответа по радио.')
data['weapons']['fists']=dict(name='Кулаки', damage=10, reach=1.35, interval=.65, stamina=12, noise=4, innate=True)
data['sideQuests']=[
 dict(id='pot_help',title='К ужину',npc='grandma',text='Принесите бабушке горячий ягодный чай. Заодно узнайте, как сохранить воду на утро.',needs={'berry_tea':1},hot=['berry_tea'],reward={'water':2,'cloth':2},money=10,result='Бабушка: «Такой чай мы пили до тумана. Возьми запас воды, а бутылки сохрани».'),
 dict(id='pump_help',title='Вода к утру',npc='caretaker',text='Замените фильтр насоса, выберите его в щитке и наберите бутылку из накопителя.',event='water:pump',hint='Отремонтируйте насос у смотрителя, ночью запитайте его в щитке, затем наберите воду.',reward={'seed':3,'grain':2},money=25,result='Смотритель: «Первый запас есть. Теперь огород и люди переживут ещё день».'),
 dict(id='battery_help',title='Ключ от бокса',npc='mechanic',text='Аккумулятор лежит в подписанном ящике гаражного двора. Привезите или принесите его механику: вес 12 кг.',needs={'car_battery':1},reward={'fuel':3,'repair_kit':1},money=30,result='Ильич установил привезённый аккумулятор. Запуск теперь тише; в мастерской появился рабочий запас.'),
 dict(id='camp_help',title='Кассета «Зарница»',npc='grandma',text='Найдите кассету в центральном павильоне лагеря и принесите батарейки. Бабушка узнает голос.',needs={'cassette':1,'battery':1},reward={'warm_coat':1},money=20,result='На кассете слышен голос летнего вожатого: «После восьми свет в горе. Не идите за голосами в тумане». Бабушка узнала знакомого.'),
 dict(id='fire_help',title='Красный рукав',npc='caretaker',text='Принесите топор и перевязку с пожарной точки. Смотритель расчистит проход к запасному вентилю.',needs={'axe':1,'bandage':1},reward={'filter':1,'wire':2},money=20,result='Смотритель подготовил запасной водозабор. Материалы помогут запустить насос.'),
 dict(id='port_help',title='На том берегу',npc='portkeeper',text='После 20:00 прочитайте сигнальную запись у крайнего настила. Дежурный знает старую частоту.',needs={'port_note':1},reward={'raw_fish':2,'bottle':2},money=15,result='Дежурный сверил световой ритм: это старая частота 04. На другом берегу кто-то ещё отвечает.'),
 dict(id='slope_help',title='Тёплый склон',npc='portkeeper',text='Найдите метеозапись на лыжной базе и передайте дежурному. Подготовьте одежду к длинной дороге.',needs={'weather_record':1},reward={'thermos':1,'medicine':1},money=25,result='Дежурный добавил сведения базы к прогнозу. Теперь перемены погоды можно планировать заранее.')]
# Household-specific supplemental loot, used only in compatible furniture containers.
data['householdLoot']={'pensioner':{'kitchen':['grain',2],'wardrobe':['cloth',2]},'mechanic':{'wardrobe':['wire',2]},'family':{'kitchen':['canned',1],'wardrobe':['cloth',2]},'medic':{'bathroom':['bandage',2]},'fisher':{'kitchen':['salt',1],'wardrobe':['rope',1]}}

(ROOT/'data/survival.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(ROOT/'game/js/world/survival-data.js').write_text('window.RUBEZH_RULES = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print(len(items),'items,',len(recipes),'recipes')
