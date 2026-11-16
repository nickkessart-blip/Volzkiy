(function(R){
  'use strict';
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(text,fn,cls='')=>{const b=el('button',cls,text);b.addEventListener('click',fn);return b;};
  R.GameUI=class GameUI{
    constructor(app){
      this.app=app;this.game=app.game;this.damageTime=0;this.overlay=el('div','game-overlay');this.overlay.id='game-overlay';document.body.append(this.overlay);this.hud=el('section','survival-hud');this.hud.id='survival-hud';this.hud.innerHTML='<div class="hud-title"><span class="hud-dot"></span> РУБЕЖ <small>ТУМАН НАД ВОЛГОЙ</small></div><div id="survival-vitals" class="vital-grid"></div><div id="survival-meta" class="survival-meta"></div><div id="survival-weapon" class="weapon-readout"></div><div id="survival-job" class="job-readout"></div>';document.body.append(this.hud);
      this.objective=el('div','survival-objective');document.body.append(this.objective);this.toastNode=el('div','game-toast');this.toastNode.hidden=true;document.body.append(this.toastNode);this.prompt=el('div','game-prompt');this.prompt.hidden=true;document.body.append(this.prompt);this.crosshair=el('div','game-crosshair','+');document.body.append(this.crosshair);
      this.actionbar=el('div','game-actionbar');for(const [label,kind] of [['I · Рюкзак','inventory'],['C · Крафт','craft'],['J · Журнал','journal'],['M · Карта','map']])this.actionbar.append(button(label,()=>this.game.openPanel(kind)));this.actionbar.append(button('Ⅱ',()=>this.game.pause()));document.body.append(this.actionbar);
      this.touch=el('div','game-touch-actions');const fire=button('УДАР',()=>this.game.combat.attack()),interact=button('E',()=>this.game.interact()),reload=button('R',()=>this.game.combat.reload());this.touch.append(fire,interact,reload);document.body.append(this.touch);
      this.showMenu();
    }
    toast(text){this.toastNode.textContent=text;this.toastNode.hidden=false;}
    close(){this.overlay.hidden=true;this.overlay.replaceChildren();}
    shell(title,wide=false){
      this.overlay.hidden=false;this.overlay.replaceChildren();const panel=el('article','game-window'+(wide?' wide':'')),header=el('header','game-window-header');header.append(el('div','eyebrow','РУБЕЖ · 0.4 · ОФЛАЙН'));header.append(button('×',()=>{if(this.game.menu)this.game.pause();else this.game.closePanel();},'game-close'));panel.append(header,el('h2','',title));this.overlay.append(panel);return panel;
    }
    showMenu(){
      this.game.menu=true;this.game.paused=true;const g=this.game,p=this.shell(g.active?'Передышка':'Туман над Волгой');p.classList.add('main-game-menu');p.append(el('p','menu-lead',g.active?'Мир остановлен. Время, голод и враги ждут вашего возвращения.':'Лето у бабушки. Последний автобус ушёл. Над посёлком закрылся туман, а электричество появляется только ночью.'));
      const actions=el('div','menu-actions');
      if(g.active)actions.append(button('Продолжить',()=>{g.menu=false;g.paused=false;this.app.input.pressed.clear();this.app.input.keys.clear();this.close();},'game-primary'));
      else actions.append(button('Начать историю',()=>g.newGame(),'game-primary'));
      this.continueButton=button('Загрузить сохранение',()=>g.continue());this.continueButton.disabled=!g.saved;actions.append(this.continueButton);
      if(g.active)actions.append(button('Сохранить',async()=>{await g.save();this.showMenu();}));
      actions.append(button('Настройки',()=>this.settings()),button('Экспорт / импорт сохранения',()=>this.savePanel()),button('Осмотреть карту',()=>g.atlas()));p.append(actions);
      if(g.active)p.append(button('Новая история',()=>{this.confirmNew();},'quiet-button'));
      p.append(el('p','game-help','WASD — движение · Shift — бег · мышь / ПКМ — камера и прицел · ЛКМ — удар / выстрел · R — перезарядка · E — действие · F — фонарь · Space — рывок.'));
      p.append(el('p','game-footnote','Игровая версия реального посёлка. Квартиры, убежище, персонажи и история реконструированы или вымышлены.'));
    }
    confirmNew(){const p=this.shell('Начать заново?');p.append(el('p','','Новая история заменит текущее состояние после следующего сохранения. Старое сохранение можно предварительно экспортировать.'),button('Экспортировать текущую историю',()=>this.game.saveManager.export(this.game.snapshot())),button('Начать новую историю',()=>this.game.newGame(),'game-primary'),button('Назад',()=>this.showMenu()));}
    nav(panel){const bar=el('nav','inventory-tabs');for(const [kind,title] of [['inventory','Рюкзак'],['craft','Крафт'],['journal','Журнал'],['map','Карта']])bar.append(button(title,()=>this.game.openPanel(kind),this.game.panel?.kind===kind?'selected':''));panel.append(bar);}
    showPanel(){
      const g=this.game,{kind,context}=g.panel||{kind:'inventory',context:null},titles={inventory:'Снаряжение',loot:context?.node?.name||'Добыча',craft:'Мастерская и готовка',journal:'Полевой журнал',map:'Волжский Утёс',dialog:context?.name||'Разговор',vehicle:'Машина',power:'Ночная электросеть',pump:'Вода к утру',elevator:'Лифт',beacon:'Утёс-04',radio:'Ответ на частоте',ownership:'Вещи жильцов'};const p=this.shell(titles[kind]||'Рюкзак',true);this.nav(p);
      p.append(el('p','panel-subline','Мир на паузе · '+g.state.inventory.slots.length+' / '+g.state.inventory.limit+' ячеек · '+g.state.inventory.weight().toFixed(1)+' / '+g.state.inventory.maxMass+' кг · '+g.state.money+' талонов'));
      if(kind==='inventory')this.inventoryPanel(p);
      if(kind==='loot')this.lootPanel(p,context);
      if(kind==='craft')this.craftPanel(p,context);
      if(kind==='journal')this.journalPanel(p);
      if(kind==='map')this.mapPanel(p);
      if(kind==='dialog')this.dialogPanel(p,context);
      if(kind==='vehicle')this.vehiclePanel(p);
    }
    inventoryGrid(inventory,{use=false,transfer=null,sell=false}={}){
      const grid=el('div','inventory-grid'),s=this.game.state;
      inventory.slots.forEach((slot,index)=>{const def=s.rules.items[slot.id];if(this.game.panel?.kind==='inventory'&&this.itemFilter&&this.itemFilter!=='all'&&def.category!==this.itemFilter)return;const card=el('div','item-card'),top=el('div','item-top');top.append(el('span','item-category',({food:'Еда',material:'Ресурс',tool:'Снаряжение',weapon:'Оружие',medical:'Медицина',ammo:'Патроны',quest:'Сюжет',fuel:'Топливо'})[def.category]),el('b','item-qty','×'+slot.qty));card.append(top,el('h3','',def.name),el('p','item-weight',(def.mass*slot.qty).toFixed(2)+' кг'));
        if(def.edible)card.append(el('p','item-nutrition',(def.kcal||0)+' ккал'+(def.water?' · '+def.water.toFixed(2)+' л воды':'')));
        if(def.life){const fresh=s.freshness(slot);card.append(el('p','freshness '+(fresh<.2?'bad':''),fresh<=0?'Испорчено':'Свежесть '+Math.round(fresh*100)+'%'));}
        if(slot.spice)card.append(el('p','item-spice','Приправа: '+s.rules.items[slot.spice].name.toLowerCase()));
        const actions=el('div','item-actions');if(transfer)actions.append(button('Взять',()=>{inventory.transferTo(transfer,index,slot.qty);s.checkQuest();this.showPanel();}));
        if(use){if(def.edible||['bandage','medicine','herbal_pack','warm_coat','mask','filter','backpack'].includes(slot.id))actions.append(button('Использовать',()=>{s.use(index);this.showPanel();}));if(def.weapon)actions.append(button('В руки',()=>{this.game.combat.setWeapon(slot.id);this.showPanel();}));if(this.game.panel?.kind==='loot')actions.append(button('Положить',()=>{inventory.transferTo(this.game.panel.context.inventory,index,slot.qty);this.showPanel();}));else if(def.category!=='quest')actions.append(button('Выбросить 1',()=>this.drop(index)));}
        if(sell)actions.append(button('Продать · '+Math.floor(def.value*.45),()=>this.game.sell(index)));
        card.append(actions);grid.append(card);
      });if(!inventory.slots.length)grid.append(el('p','empty-state','Пусто'));return grid;
    }
    inventoryPanel(p){
      const filters=el('div','inventory-filters');for(const [id,title]of [['all','Всё'],['food','Еда'],['material','Материалы'],['tool','Снаряжение'],['weapon','Оружие'],['medical','Медицина']])filters.append(button(title,()=>{this.itemFilter=id;this.showPanel();},(this.itemFilter||'all')===id?'selected':''));p.append(filters);const v=this.game.state.vitals;p.append(el('p','condition-list','Температура тела '+v.body.toFixed(1)+' °C · усталость '+Math.round(v.fatigue)+'% · намокание '+Math.round(v.wet*100)+'% · аномальное воздействие '+Math.round(v.exposure)+'%'+(this.game.state.flags.coat?' · куртка надета':'')));p.append(this.inventoryGrid(this.game.state.inventory,{use:true}));p.append(el('p','game-help','1 — монтировка · 2 — пистолет · 3 — карабин. Вес и число ячеек ограничены. Испорченные продукты могут вызвать болезнь. Пустые бутылки сохраняются после питья.'));
      if(this.game.state.job)p.append(button('К текущей работе',()=>this.game.openPanel('craft')));
    }
    drop(index){const g=this.game,s=g.state,slot=s.inventory.slots[index];if(!slot)return;const id='drop_'+s.hours.toFixed(5)+'_'+index,inv=new R.Inventory(s.rules,24,100);inv.add(slot.id,1,slot);s.containers[id]={created:s.hours,slots:inv.slots,table:'corpse'};slot.qty--;if(!slot.qty)s.inventory.slots.splice(index,1);s.reconcileEquipment();g.corpses.push({id,type:'corpse',name:'Оставленные вещи',position:this.app.player.position.clone(),context:g.world.contextKey(),table:'corpse'});this.showPanel();}
    lootPanel(p,context){
      if(!context?.inventory)return;if(Object.keys(this.game.state.flags.packagingPending||{}).length)p.append(button('Забрать отложенную возвратную тару',()=>{this.game.state.claimPackaging();this.showPanel();}));p.append(button('Забрать всё',()=>this.game.takeAll(),'game-primary'));const columns=el('div','loot-columns'),left=el('section'),right=el('section');left.append(el('h3','','На месте'),this.inventoryGrid(context.inventory,{transfer:this.game.state.inventory}));right.append(el('h3','','Ваш рюкзак'),this.inventoryGrid(this.game.state.inventory,{use:true}));columns.append(left,right);p.append(columns);p.append(el('p','game-help','При нехватке места часть добычи останется в контейнере. Повторное открытие не создаёт новые предметы.'));
    }
    craftPanel(p,context){
      const g=this.game,s=g.state,station=context?.type||g.station(),names={hand:'Вручную',stove:'Электроплита',fire:'Костёр',bench:'Верстак'};p.append(el('p','station-info','Станция: '+(names[station]||'Вручную')+(station==='stove'?(s.circuit('kitchen',this.app.engine.hour)?' · кухня включена':' · питание отключено, с 20:00'):station==='fire'?' · топливо на '+s.fireHours.toFixed(1)+' ч':'')));
      if(station==='fire')p.append(button('Подбросить ветки / разжечь',()=>{const error=s.lightFire();if(error)g.notice(error);this.showPanel();}));
      if(station==='bench')p.append(button('Обслужить оружие · металлолом ×1 + изолента ×1',()=>{if(s.inventory.consume({scrap:1,tape:1})){g.combat.condition[g.combat.equipped]=100;g.notice('Оружие обслужено.');}else g.notice('Не хватает материалов.');this.showPanel();}));
      const label=el('label','spice-label','Приправа к блюду '),spice=el('select');for(const [id,name] of [['','Без приправы'],['salt','Соль'],['pepper','Перец'],['spice_herb','Сушёная зелень']]){const option=el('option','',name);option.value=id;spice.append(option);}label.append(spice);p.append(label,el('p','game-help','Соль замедляет порчу, но усиливает жажду. Перец снижает усталость на 4 только в горячем блюде; зелень — на 2. Котелок и инструменты остаются у вас.'));
      if(s.job){const r=s.rules.recipes.find(r=>r.id===s.job.id);p.append(el('div','job-panel','В работе: '+r.name+' · '+(s.job.ready?'готово у станции':Math.ceil(s.job.remaining)+' сек.')));if(s.job.ready)p.append(button('Забрать результат',()=>{s.tickJob(0,station,this.app.engine.hour,g.stationLocation());this.showPanel();}));}
      const list=el('div','recipe-grid');for(const r of s.rules.recipes){const card=el('article','recipe-card');card.append(el('h3','',r.name),el('p','',Object.entries(r.needs).map(([id,n])=>s.rules.items[id].name+' ×'+n).join(' · ')));card.append(el('p','recipe-output','Получится: '+Object.entries(r.output).map(([id,n])=>s.rules.items[id].name+' ×'+n).join(', ')));if(r.tools.length)card.append(el('p','tool-required','Инструмент: '+r.tools.map(id=>s.rules.items[id].name).join(', ')));card.append(el('small','',r.seconds+' сек. · '+({hand:'вручную',heat:'источник тепла',bench:'верстак'})[r.station]));const craft=button('Изготовить',()=>{const error=s.craft(r.id,station,this.app.engine.hour,spice.value,g.stationLocation());if(error)g.notice(error);else{g.notice('Работа начата. Закройте окно. Станция продолжит работу; результат заберите здесь.');g.closePanel();}},'craft-button');craft.disabled=Boolean(s.job)||!s.inventory.has(r.needs)||r.tools.some(id=>!s.inventory.count(id));card.append(craft);list.append(card);}p.append(list);
      p.append(el('p','game-help','Пока окно открыто, время остановлено. После закрытия станция работает автономно, в том числе во сне. При пропадании питания или топлива прогресс ждёт. Вернитесь к той же станции за результатом.'));
    }
    journalPanel(p){
      const s=this.game.state,q=s.currentQuest();p.append(el('div','journal-chapter',q?'Глава '+(s.questIndex+1)+' из '+s.rules.story.length:'История завершена · свободное выживание'));
      if(q)p.append(el('h3','quest-title',q.title),el('p','quest-description',q.text));else p.append(el('p','quest-description','Радиомаяк включён. Теперь выживайте вместе с поселенцами: заготавливайте пищу, обслуживайте машину и готовьтесь к зиме.'));
      p.append(el('h3','','Люди и отношения'),el('p','','Поселенцы: '+s.reputation.settlers+' · мародёры: '+s.reputation.raiders));p.append(el('h3','','Записи'));for(const note of s.log.slice(0,16))p.append(el('p','journal-note','День '+(Math.floor(note.hours/24)+1)+'. '+note.text));
      p.append(el('h3','','Правила тумана'),el('p','','Свет работает с 20:00 до 06:00. Костёр требует сухих веток. Шум привлекает заражённых. Вещи остаются на месте смерти. На паузе и при закрытой игре время не идёт. Один сезон длится 14 игровых суток.'));
    }
    mapPanel(p){
      const canvas=el('canvas','journal-map');canvas.width=800;canvas.height=650;const c=canvas.getContext('2d');c.drawImage(this.app.ui.mapBackground,0,0,800,650);for(const poi of this.game.world.pois){const q=this.app.ui.toMini(poi.position.x,poi.position.z);c.fillStyle=poi.id===this.game.navigation?.id?'#ffcc72':'#f2e5c2';c.beginPath();c.arc(q[0]*2.5,q[1]*2.5,4,0,6.28);c.fill();}const pos=this.app.interiors.context?this.app.interiors.outdoor?.position:this.app.player.position;if(pos){const q=this.app.ui.toMini(pos.x,pos.z);c.fillStyle='#fbc559';c.fillRect(q[0]*2.5-4,q[1]*2.5-4,8,8);}p.append(canvas);
      const list=el('div','poi-grid');for(const poi of this.game.world.pois){const card=el('article','poi-card');card.append(el('h3','',poi.name),el('p','',poi.evidence),button('Отметить маршрут',()=>{this.game.navigation=poi;this.game.notice('Цель: '+poi.name);this.game.closePanel();}));list.append(card);}p.append(list);
    }
    dialogPanel(p,node){
      const g=this.game,s=g.state,npc=g.world.npcs.find(n=>n.id===node.npc),text=node.npc==='grandma'?'Я ждала тебя к ужину. За туман не ходи. Принеси воды и консервов, а ночью вскипятим чай.':npc?.text||'Свет идёт от горы. Мы пока держимся вместе.';p.append(el('p','npc-speech','«'+text+'»'));
      if(node.npc==='grandma'){p.append(button('Поговорить / передать припасы',()=>{s.talk('grandma');this.showPanel();}),button('Задание',()=>g.openPanel('journal')));return;}
      p.append(button('Передать детали по заданию',()=>{s.talk('mechanic');this.showPanel();}));const stock=g.trader();p.append(el('h3','','Обмен · запас торговца обновляется раз в сутки'),el('p','','У торговца '+stock.budget+' талонов. У вас '+s.money+'.'));const list=el('div','trade-list');for(const [id,n] of Object.entries(stock.stock)){if(!n)continue;const d=s.rules.items[id],price=Math.ceil(d.value*(1.25-Math.min(.2,s.reputation.settlers*.002)));list.append(button(d.name+' ×'+n+' · '+price+' т.',()=>g.buy(id)));}p.append(list,el('h3','','Продать'),this.inventoryGrid(s.inventory,{sell:true}));
    }
    vehiclePanel(p){const v=this.game.vehicle;p.append(el('p','vehicle-facts','Бак '+v.fuel.toFixed(1)+' / 35 л · состояние '+Math.round(v.health)+'%'),button('Сесть за руль',()=>{if(v.enter())this.game.closePanel();},'game-primary'),button('Заправить из рюкзака',()=>{v.refuel();this.showPanel();}),button('Ремонт · 1 ремкомплект',()=>{if(!v.repair())this.game.notice('Нужен ремкомплект.');this.showPanel();}),button('Багажник',()=>this.game.openPanel('loot',{node:{name:'Багажник'},inventory:v.trunk})));p.append(el('p','game-help','W / S — газ и задний ход · A / D — руль · Space — тормоз · E — выйти. По бездорожью машина медленнее; столкновения повреждают кузов.'));
    }
    settings(){
      const p=this.shell('Настройки'),s=this.game.settings;
      const row=(name,control)=>{const l=el('label','setting-row',name);l.append(control);p.append(l);};
      const quality=el('select');for(const [id,name] of [['minimum','Минимум · без теней'],['low','620M · низкая'],['balanced','Средняя']]){const o=el('option','',name);o.value=id;quality.append(o);}quality.value=s.quality;quality.onchange=()=>{s.quality=quality.value;this.game.applySettings();};row('Графика',quality);
      for(const [key,name] of [['toon','Ступенчатое освещение'],['grass','Трава рядом с игроком']]){const input=el('input');input.type='checkbox';input.checked=s[key];input.onchange=()=>{s[key]=input.checked;this.game.applySettings();};row(name,input);}
      for(const [key,name,max] of [['master','Общая громкость',1],['music','Музыка',.5]]){const input=el('input');input.type='range';input.min=0;input.max=max;input.step=.01;input.value=s[key];input.oninput=()=>{s[key]=Number(input.value);this.game.applySettings();};row(name,input);}
      p.append(button(this.app.sound.enabled?'Выключить звук':'Включить звук',async()=>{await this.app.sound.toggle();this.settings();}),button('Назад',()=>this.showMenu()));
    }
    savePanel(){const p=this.shell('Сохранение истории');p.append(el('p','','Игра сохраняется в этом браузере. JSON позволяет перенести историю на другой компьютер или в другую папку. Пока игра закрыта, выживание и огороды не рассчитываются.'));
      if(this.game.active)p.append(button('Скачать сохранение JSON',()=>this.game.saveManager.export(this.game.snapshot()),'game-primary'));
      const input=el('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Импорт сохранения');input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>10*1024*1024)throw new Error('Файл слишком большой.');const data=this.game.saveManager.parse(await f.text());this.game.loadData(data);await this.game.save(false);}catch(error){this.game.notice(error.message);}};p.append(input,button('Назад',()=>this.showMenu()));
    }
    update(dt){
      const g=this.game,active=g.active;this.hud.hidden=!active;this.objective.hidden=!active;this.actionbar.hidden=!active;this.touch.hidden=!active;this.crosshair.hidden=!active||g.menu||Boolean(g.panel)||g.vehicle.driving;this.damageTime=Math.max(0,this.damageTime-dt);document.body.classList.toggle('damaged',this.damageTime>0);
      if(g.messageTime<=0)this.toastNode.hidden=true;if(!active){this.prompt.hidden=true;return;}
      const s=g.state,v=s.vitals,bars=[['Здоровье',v.health,100,'health'],['Вода',v.water,3,'water'],['Энергия',v.energy,3000,'energy'],['Силы',v.stamina,100,'stamina']];const vitals=document.getElementById('survival-vitals');vitals.replaceChildren();for(const [name,value,max,kind] of bars){const bar=el('div','vital '+kind);bar.append(el('span','',name),el('b','',kind==='water'?value.toFixed(1)+' л':kind==='energy'?Math.round(value)+' ккал':Math.round(value)));const track=el('i'),fill=el('em');fill.style.width=R.clamp(value/max*100,0,100)+'%';track.append(fill);bar.append(track);vitals.append(bar);}
      const minute=Math.floor(this.app.engine.hour*60),time=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');document.getElementById('survival-meta').textContent='День '+(Math.floor(s.hours/24)+1)+' · '+s.season().name+' · '+time+' · '+(s.powered(this.app.engine.hour)?'Сеть включена':'Сеть отключена')+' | '+s.inventory.weight().toFixed(1)+' кг'+(v.bleed?' · КРОВОТЕЧЕНИЕ':'')+(v.illness?' · НЕДОМОГАНИЕ':'');
      const spec=s.rules.weapons[g.combat.equipped];document.getElementById('survival-weapon').textContent=g.combat.equipped==='fists'&&!g.vehicle.driving?'Кулаки · 4 · вещи отмечены на карте':g.vehicle.driving?Math.round(Math.abs(g.vehicle.speed)*3.6)+' км/ч · '+g.vehicle.fuel.toFixed(1)+' л · E выйти':spec.name+(spec.mag?' · '+g.combat.rounds[g.combat.equipped]+' / '+s.inventory.count(spec.ammo):'')+(g.combat.reloadRemaining>0?' · ПЕРЕЗАРЯДКА':'');
      document.getElementById('survival-job').textContent=s.job?'В работе: '+s.rules.recipes.find(r=>r.id===s.job.id).name+' · '+(s.job.ready?'освободите рюкзак':Math.ceil(s.job.remaining)+' c')+(g.station()!==s.job.station&&s.job.station!=='hand'?' · вернитесь к станции':''):'';
      const q=s.currentQuest();this.objective.replaceChildren(el('small','','ТЕКУЩАЯ ЗАДАЧА'),el('b','',q?.title||'Продолжайте выживать'),el('span','',q?.text||'Готовьтесь к следующему сезону.'));if(g.navigation){const source=this.app.interiors.context?this.app.interiors.outdoor?.position:this.app.player.position;if(source)this.objective.append(el('em','','Личная метка: '+g.navigation.name+' · '+Math.round(source.distanceTo(g.navigation.position))+' м'));}
      const target=g.interactionTarget();this.prompt.hidden=g.paused||!target;if(!this.prompt.hidden)this.prompt.replaceChildren(button('E',()=>g.interact()),el('span','',target.label));this.crosshair.classList.toggle('hit',g.hitMarker>0);
    }
  };
})(window.RUBEZH);
