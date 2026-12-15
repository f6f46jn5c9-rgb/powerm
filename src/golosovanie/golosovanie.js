(function(){
'use strict';
/* ======================= НАСТРОЙКИ ======================= */
// Срок окончания голосования (московское время). После него формы опросов скрываются.
var DEADLINE='2026-12-25T23:59:59+03:00';
// Подпись даты окончания на странице.
var DEADLINE_LABEL='25 декабря';
// Фон шапки: имя файла-вложения страницы голосования.
var BG_FILE='chempionat-bg.jpg';
// Заглушка, пока фото нет (не менять).
var BG_LQIP='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA4KCw0LCQ4NDA0QDw4RFiQXFhQUFiwgIRokNC43NjMuMjI6QVNGOj1OPjIySGJJTlZYXV5dOEVmbWVabFNbXVn/2wBDAQ8QEBYTFioXFypZOzI7WVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVn/wAARCAAkAEADASIAAhEBAxEB/8QAGwAAAgMBAQEAAAAAAAAAAAAAAAMBAgUEBgf/xAAjEAACAgICAQQDAAAAAAAAAAABAgADBBESITEFIlFhQWJx/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAECA//EABgRAQEBAQEAAAAAAAAAAAAAAAABERIC/9oADAMBAAIRAxEAPwD53xhxlhJm3PVOMnjLywEYnRXGHGPCwKiXE6ICwKTqsqCBdHexuLIjDokKdS4qsI2FOprKMFgvD2n9oxktI41OhX6kwvpiaYeQZIablWLY/ttqB+5y341NLHasT9S4z1GcHl692WKo/JnQlaHwmv7O3DxlrsFpTxBbEep0BaEIHajuZBbc9HddiuStjEg+dCcBx8Ovk22f4AhJWOXO/MuLHUjTEQhMu1NGZeOhY2owZNrLotsQhKzZCHtcN0xjEzL1GhYdQhBkByLC3ZkW32fMIQmR/9k=';
// Селекторы нативного опроса Confluence. Их сверяют на странице-копии (см. README).
var POLL_SEL='div.poll';              // корень опроса
var VOTED_SEL='table.poll-results';   // результаты (после голоса)
var FORM_SEL='input[type="radio"]';  // форма голосования
var RESET_SEL='a.reset-votes';       // «отменить» скрывается
var KB='https://kb.severstal.com/pages/viewpage.action?pageId=';
/* Номинации и практики: [название, подразделение, ссылка].
   Ссылка — pageId (только цифры) или полный адрес страницы.
   '' — страницы пока нет: выводится метка «Страница готовится».
   Чтобы добавить ссылку, впишите pageId в третье поле — метка исчезнет сама.
   Стартовые номера (№ 01–34) считаются по порядку. */
var NOMS=[
{t:'Автономные и ИИ-инструменты без программирования',s:'ИИ-инструменты',p:[
['Внедрение макроса печати бирок и пересылочных документов','ЭЛС','550142884'],
['Внедрение макроса «Сборщик данных» в Excel','ЭЛС','598705512'],
['Автономные HTML-инструменты для цеховой аналитики без риска утечки данных','ЭЛС','550142935'],
['Конструктор СОП','ЛМЗ','595984669'],
['Конструктор стандартов рабочих мест, надписей, табличек','Реостат','592806991'],
['Монитор аналитики заданий в СПМ','ЛМЗ','584516719'],
['Конструктор тестов: проверка знаний по методу SMART','Реостат','584516742'],
['Анализ ТЕЕРа для отслеживания эффективности работы оборудования','ЭЛС','598704759']]},
{t:'Цифровизация и автоматизация',s:'Цифровизация',p:[
['Передача компетенций по разработке BI-отчетов','ИТ','330105599'],
['RPA-автоматизация учета ТМЦ в SAP для модели закупочного самообслуживания (функция закупок)','Закупки','598705438'],
['Дашборд качества плана и исполнения сменно-суточных заданий','ЛМЗ','573178415'],
['Монитор проектов','Инжиниринг','602538121'],
['Конструктор написания ТЗ для инвестиций','Закупки','601391260'],
['ВЗИ ВЗМ','Закупки','602538058']]},
{t:'Операционная эффективность и качество',s:'Эффективность',p:[
['Система «Поднятая рука» — оперативное оповещение о несоответствиях и их разбор','Качество','556171880'],
['Калькуляторы драйверной численности сбытовых подразделений','Сбыты','573178509'],
['Система управления затратами на инструмент','Инжиниринг','573178462'],
['Алгоритм выбора места хранения готовой продукции (система адресного хранения)','ЭЛС','573178374'],
['Блокировка передачи деталей без предъявления ОТК','ЛМЗ','573178340'],
['Дашборд повторяемости несоответствий','ЭЛС','584516762']]},
{t:'Клиентоориентированность',s:'Клиенты',p:[
['Внедрение единого контура управления обращениями клиентов','Сбыты','556171580'],
['Комплексное сервисное обслуживание','Дивизион сервиса','556171919'],
['Типовые программы обучения персонала заказчиков','Дивизион промышленной продукции','573178487'],
['Методика реагирования на обратную связь заказчиков','Дивизион сервиса','573178398']]},
{t:'Люди и компетенции',s:'Люди',p:[
['Журнал «Мастер-класс» для линейных руководителей на производстве','HR','483263495'],
['Формула идей','Реостат','508002436'],
['Карта регионов-доноров для привлечения вахтового персонала','HR','575668619'],
['Создание и использование внутреннего раздела Базы знаний','Закупки','598705720']]},
{t:'Безопасность труда',s:'Безопасность',p:[
['Безопасность как культура, а не контроль','ТКЗ','592807020'],
['Интерактивная карта цеха по зонам и опасным факторам','ЭЛС','575668860'],
['Проведение интерактивного инструктажа в цехе по охране труда (безопасные методы и приемы выполнения работ)','ЛМЗ','544014913'],
['Приложение для поиска схем строповки по номеру чертежа и система обзора слепых зон мостового крана','Дирекция по техническому и технологическому развитию','575668570'],
['Каталог технических решений для работ на высоте','ЛМЗ','573178437'],
['Матрица рисков и реестр рисков по профессии сварщика (сварка с подогревом)','ЛМЗ','584516805']]}
];
/* ========================================================= */

var me=document.currentScript;
var root=me&&me.previousElementSibling;
if(!root||!root.classList||!root.classList.contains('cgl')){var all=document.querySelectorAll('.cgl');root=all[all.length-1];}
if(!root||root.getAttribute('data-cgl-ready'))return;
root.setAttribute('data-cgl-ready','1');

var N=NOMS.length;
function q(s,c){return (c||root).querySelector(s);}
function qa(s,c){return Array.prototype.slice.call((c||root).querySelectorAll(s));}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pad(n){return n<10?'0'+n:String(n);}
function pl(n,f){var a=n%10,b=n%100;return f[a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2];}
function still(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;}
var ICON_OK='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
var ICON_EXT='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 3h4v4M13 3L7 9M11 9.5V13H3V5h3.5"/></svg>';
function arrow(d){return '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="'+(d<0?'M13 8H3M7 4L3 8l4 4':'M3 8h10M9 4l4 4-4 4')+'"/></svg>';}
var PR=['практика','практики','практик'];

/* ---------- тексты из настроек ---------- */
qa('[data-cgl-dl]').forEach(function(e){e.textContent=DEADLINE_LABEL;});

/* ---------- фон шапки: заглушка сразу, фото-вложение после загрузки ---------- */
(function(){
  var box=q('[data-cgl-bg]'),img=box&&box.querySelector('img');if(!box||!img)return;
  box.style.backgroundImage='url("'+BG_LQIP+'")';
  var meta=function(n){var m=document.querySelector('meta[name="'+n+'"]');return m?m.getAttribute('content')||'':'';};
  var id=meta('ajs-page-id');
  var src=id?meta('ajs-context-path')+'/download/attachments/'+id+'/'+encodeURIComponent(BG_FILE):'';
  if(!src)return;
  img.onload=function(){img.classList.add('is-on');};
  img.onerror=function(){img.removeAttribute('src');};
  img.src=src;
})();

/* ---------- разметка номинаций ---------- */
var tabsEl=q('[data-cgl-tabs]'),panelsEl=q('[data-cgl-panels]'),scaleEl=q('[data-cgl-scale]'),labelsEl=q('[data-cgl-labels]');
var num=0,th='',ph='',sh='',lh='';
NOMS.forEach(function(nm,i){
  var k=i+1,c=nm.p.length;
  th+='<button type="button" role="tab" class="cgl-mi" id="cgl-tab-'+k+'" aria-controls="nom-'+k+'" aria-selected="false" tabindex="-1">'+
    '<span class="cgl-mi-n">'+k+'</span><span class="cgl-mi-t">'+esc(nm.t)+'</span><span class="cgl-mi-c">'+c+'</span>'+
    '<span class="cgl-mi-v" hidden>'+ICON_OK+'голос</span></button>';
  var rows=nm.p.map(function(p){
    num++;
    var u=p[2]?(/^\d+$/.test(p[2])?KB+p[2]:p[2]):'';
    return '<li class="cgl-row"><span class="cgl-no">№ '+pad(num)+'</span><span class="cgl-row-b">'+
      (u?'<a class="cgl-pr" href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(p[0])+'</a>':'<span class="cgl-pr">'+esc(p[0])+'</span>')+
      '<span class="cgl-dep">'+esc(p[1])+'</span></span>'+(u?'<span class="cgl-open">Описание'+ICON_EXT+'</span>':'<span class="cgl-soon">Страница готовится</span>')+'</li>';
  }).join('');
  ph+='<section class="cgl-card cgl-panel" role="tabpanel" id="nom-'+k+'" aria-labelledby="cgl-tab-'+k+'" hidden>'+
    '<p class="cgl-panel-meta">Номинация '+k+' из '+N+' · '+c+' '+pl(c,PR)+'</p><h2>'+esc(nm.t)+'</h2>'+
    '<div class="cgl-info"><div class="cgl-bh"><span class="cgl-bn">1</span><div><h3>Описания практик</h3><p>Нажмите на название — страница практики откроется в новой вкладке. Здесь голосовать нельзя.</p></div></div>'+
    '<ol class="cgl-list">'+rows+'</ol></div>'+
    '<div class="cgl-vote"><div class="cgl-bh"><span class="cgl-bn">2</span><div><h3>Оставьте ваш голос здесь</h3><p class="cgl-vote-note">Один голос · изменить нельзя · до '+esc(DEADLINE_LABEL)+'</p></div></div>'+
    '<div class="cgl-slot" data-slot="'+k+'"></div><p class="cgl-empty">Опрос появится здесь после публикации страницы</p></div>'+
    '<div class="cgl-pn"><button type="button" class="cgl-btn cgl-btn-2" data-go="-1">'+arrow(-1)+'Предыдущая</button>'+
    '<button type="button" class="cgl-btn cgl-btn-2" data-go="1">Следующая номинация'+arrow(1)+'</button></div></section>';
  sh+='<span class="cgl-seg" data-k="'+k+'"></span>';
  lh+='<button type="button" class="cgl-sl" data-k="'+k+'"></button>';
});
tabsEl.innerHTML=th;panelsEl.innerHTML=ph;scaleEl.innerHTML=sh;labelsEl.innerHTML=lh;
var tabs=qa('.cgl-mi',tabsEl),panels=qa('.cgl-panel',panelsEl),slots=qa('.cgl-slot',panelsEl),segs=qa('.cgl-seg',scaleEl),labs=qa('.cgl-sl',labelsEl);

/* ---------- состояние ---------- */
var cur=0,voted=[],touched=false;
function shown(el,stop){
  for(;el&&el!==stop;el=el.parentElement){
    if(el.hidden)return false;
    var cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')return false;
  }
  return true;
}
function isVoted(slot){
  var res=qa(VOTED_SEL,slot).filter(function(e){return shown(e,slot);});
  if(!res.length)return false;
  return !qa(FORM_SEL,slot).some(function(e){return !e.disabled&&shown(e,slot);});
}
function refresh(){
  qa(RESET_SEL,panelsEl).forEach(function(a){
    var p=a.previousSibling,n=a.nextSibling;
    if(p&&p.nodeType===3)p.nodeValue=p.nodeValue.replace(/\s*\(\s*$/,'');
    if(n&&n.nodeType===3)n.nodeValue=n.nodeValue.replace(/^\s*\)/,'');
    a.parentNode.removeChild(a);
  });
  voted=slots.map(isVoted);
  var n=voted.filter(Boolean).length;
  q('[data-cgl-n]').textContent=n;
  scaleEl.setAttribute('aria-label','Голос отдан в '+n+' из '+N+' номинаций');
  NOMS.forEach(function(nm,i){
    var v=voted[i],c=nm.p.length,k=i+1;
    tabs[i].querySelector('.cgl-mi-c').hidden=v;
    tabs[i].querySelector('.cgl-mi-v').hidden=!v;
    tabs[i].setAttribute('aria-label','Номинация '+k+'. '+nm.t+'. '+c+' '+pl(c,PR)+(v?'. Голос отдан':''));
    segs[i].className='cgl-seg'+(v?' is-v':i===cur?' is-cur':'');
    labs[i].className='cgl-sl'+(i===cur?' is-on':'');
    labs[i].innerHTML=(v?ICON_OK:'')+'<span>'+esc(nm.s)+'</span>';
    labs[i].setAttribute('aria-label',nm.s+(v?': голос отдан':': голоса нет')+'. Открыть номинацию');
    var e=slots[i].nextElementSibling;if(e)e.hidden=!!slots[i].firstElementChild;
    var vb=slots[i].parentNode;vb.classList.toggle('is-v',v);
    vb.querySelector('h3').textContent=root.classList.contains('cgl-closed')?'Результаты голосования':v?'Ваш голос учтён':'Оставьте ваш голос здесь';
  });
}
var timer=0;
function later(){clearTimeout(timer);timer=setTimeout(refresh,60);}

/* ---------- переключение номинаций ---------- */
function select(i,focusTab){
  i=(i%N+N)%N;
  var was=cur;cur=i;
  tabs.forEach(function(t,j){t.setAttribute('aria-selected',j===i?'true':'false');t.tabIndex=j===i?0:-1;});
  panels.forEach(function(p,j){
    if(j===i){
      if(p.hidden||was!==i){p.classList.remove('cgl-fade');void p.offsetWidth;p.classList.add('cgl-fade');}
      p.hidden=false;
    }else p.hidden=true;
  });
  if(focusTab)tabs[i].focus();
  refresh();
}
function reveal(el){
  var r=el.getBoundingClientRect();
  if(r.top<0||r.top>(window.innerHeight||800)*0.75){try{el.scrollIntoView({behavior:still()?'auto':'smooth',block:'start'});}catch(e){el.scrollIntoView(true);}}
}
function setHash(i){try{history.replaceState(history.state,'','#nom-'+(i+1));}catch(e){}}
function fromHash(){var m=/^#nom-(\d+)$/.exec(location.hash||'');var k=m?+m[1]:0;return k>=1&&k<=N?k-1:-1;}

tabsEl.addEventListener('click',function(e){
  var t=e.target.closest('[role="tab"]');if(!t)return;
  touched=true;select(tabs.indexOf(t));setHash(cur);
});
tabsEl.addEventListener('keydown',function(e){
  var i=tabs.indexOf(e.target.closest('[role="tab"]'));if(i<0)return;
  var k=e.key,j=-1;
  if(k==='ArrowDown'||k==='ArrowRight')j=i+1;else if(k==='ArrowUp'||k==='ArrowLeft')j=i-1;else if(k==='Home')j=0;else if(k==='End')j=N-1;
  if(j<0)return;
  e.preventDefault();touched=true;select(j,true);setHash(cur);
});
panelsEl.addEventListener('click',function(e){
  var b=e.target.closest('[data-go]');if(!b)return;
  var d=+b.getAttribute('data-go');touched=true;select(cur+d);setHash(cur);
  var nb=panels[cur].querySelector('[data-go="'+d+'"]');if(nb)nb.focus();
  reveal(panels[cur]);
});
function openFromBallot(e){
  var b=e.target.closest('[data-k]');if(!b)return;
  touched=true;select(+b.getAttribute('data-k')-1);setHash(cur);reveal(panels[cur]);
}
scaleEl.addEventListener('click',openFromBallot);
labelsEl.addEventListener('click',openFromBallot);
window.addEventListener('hashchange',function(){var i=fromHash();if(i>=0){touched=true;select(i);reveal(panels[i]);}});

/* ---------- перенос нативных опросов в слоты ---------- */
function skip(n){if(/^(SCRIPT|STYLE)$/.test(n.tagName))return true;
  return n.tagName==='P'&&!n.textContent.trim()&&!n.querySelector('img,input,form,iframe');}
function nextBlock(n){while(n&&!/wiki-content/.test(n.className||'')&&n.id!=='main-content'){
  var s=n.nextElementSibling;while(s&&skip(s))s=s.nextElementSibling;if(s)return s;n=n.parentElement;}return null;}
function isPoll(b){return b.matches(POLL_SEL)||!!b.querySelector(POLL_SEL);}
var observer=window.MutationObserver?new MutationObserver(later):null;
function transfer(){
  var free=slots.filter(function(s){return !s.firstElementChild;});
  if(!free.length)return 0;
  var found=[],c=root;
  while(found.length<free.length){
    c=nextBlock(c);
    if(!c||!isPoll(c))break;
    found.push(c);
  }
  found.forEach(function(b,i){free[i].appendChild(b);});
  return found.length;
}
function pickStart(){
  var h=fromHash();
  if(h>=0){select(h);reveal(panels[h]);return;}
  var i=voted.indexOf(false);select(i<0?0:i);
}
function start(){
  transfer();
  if(observer)slots.forEach(function(s){observer.observe(s,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','disabled']});});
  refresh();
  pickStart();
  window.addEventListener('load',function(){if(transfer()){refresh();if(!touched)pickStart();}});
}
select(0);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();

/* ---------- обратный отсчёт: дни, часы, минуты; обновление раз в минуту, без анимации ---------- */
var dl=Date.parse(DEADLINE),cd=q('[data-cgl-cd]'),tt=0;
var nums=qa('.cgl-cd-num',cd),caps=qa('.cgl-cd-cap',cd);
var F=[['день','дня','дней'],['час','часа','часов'],['минута','минуты','минут']];
function tick(){
  clearTimeout(tt);
  var ms=dl-Date.now();
  if(isNaN(dl)||ms<=0){
    root.classList.add('cgl-closed');q('.cgl-hero-bot').hidden=true;
    q('#cgl-h1').textContent='Голосование завершено';
    qa('.cgl-vote-note').forEach(function(e){e.textContent='Голосование завершено';});
    refresh();return;
  }
  var m=Math.ceil(ms/60000),v=[Math.floor(m/1440),Math.floor(m%1440/60),m%60];
  v.forEach(function(x,i){
    var t=pad(x),c=pl(x,F[i]);
    if(nums[i].textContent!==t)nums[i].textContent=t;
    if(caps[i].textContent!==c)caps[i].textContent=c;
  });
  tt=setTimeout(tick,(ms%60000||60000)+50);
}
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick();});
tick();
})();
