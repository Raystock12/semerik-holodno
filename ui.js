// The interface lives in CSS pixels. Render-scale changes never affect labels or touch targets.
const shapes = {
  bookmark:'<path d="M5 21V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17l-7-4-7 4Z"/><path d="M9 9h6m-3-3v6"/>',
  headphones:'<path d="M3 16v-4a9 9 0 0 1 18 0v4"/><rect x="3" y="12" width="5" height="9" rx="2"/><rect x="16" y="12" width="5" height="9" rx="2"/>',
  external:'<path d="M5 19 19 5M6 5h13v13"/>',
  cat: '<path fill="currentColor" stroke="none" d="M2 1l6 4h8l6-4-.7 9 2 4-2 5-5 3H8l-5-3-2-5 1.7-4z"/><path stroke="#181038" stroke-width="1.45" d="M6 12l3 3m0-3-3 3m9-3 3 3m0-3-3 3m-3-11v5m-2-2.5h4"/>',
  sound: '<path d="M11 3L5.5 8H2v8h3.5l5.5 5z" fill="currentColor" stroke="none"/><path d="M15 8a6 6 0 010 8m3-11a10 10 0 010 14"/>',
  muted: '<path d="M11 3L5.5 8H2v8h3.5l5.5 5z" fill="currentColor" stroke="none"/><path d="M16 9l6 6m-6 0 6-6"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink:'<path d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>',
  play:'<path d="M5 2l16 10L5 22z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M7.5 4v16m9-16v16" stroke-width="5" stroke-linecap="butt"/>',
  again:'<path d="M4 10a8.6 8.6 0 118 10.5A8 8 0 015 17M3 4v7h7"/>',
  swap:'<path d="M3 8h17l-5-5m6 13H4l5 5"/>',
  trophy:'<path fill="currentColor" stroke="none" d="M5 2h14v6q0 8-7 8T5 8z"/><path d="M5 5H1q0 7 6 7m12-7h4q0 7-6 7m-5 3v6m-5 0h10"/>',
  gem:'<g stroke="none"><path fill="#298cff" d="M12 1L4 12l8 11 8-11z"/><path fill="#c1ffff" d="M12 1L4 12h8z"/><path fill="#5ffbff" d="M12 1l8 11h-8z"/><path fill="#1fdcff" d="M12 23l8-11h-8z"/></g><path stroke="white" stroke-width=".8" d="M12 1L4 12l8 11 8-11z"/>',
  arrow:'<path d="M4 12l8-8 8 8M4 20l8-8 8 8" stroke-linejoin="miter" stroke-width="3"/>',
  tap:'<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="9"/>',
  lr:'<path d="M2 12h20M7 6l-5 6 5 6M17 6l5 6-5 6"/>',
  down:'<path d="M12 2v20M5 15l7 7 7-7"/>'
};
const svg = key => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${shapes[key]}</svg>`;
const text = (node,value) => {
  const str = String(value);
  if(node.textContent !== str) node.textContent=str;
};
const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2,'0')}`;
const points = score => String(score).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');
const primary = (name,label,glyph='play') => `<button class="sr-primary" data-action="${name}">${svg(glyph)}<b>${label}</b><kbd class="sr-desktop">Enter</kbd></button>`;
const secondary = (name,label,key='') => `<button class="sr-secondary" data-action="${name}"><b>${label}</b>${key ? `<kbd class="sr-desktop">${key}</kbd>` : ''}</button>`;
const hints = {
  jump: ['Прыжок','Пробел','Тап'], left: ['Влево','A','Свайп'],
  right: ['Вправо','D','Свайп'], slide: ['Подкат','S','Свайп']
};
const controls = `
  <div class="sr-keys sr-desktop">
    <span><kbd>A</kbd><kbd>D</kbd>Дорожка</span><span><kbd>Пробел</kbd>Прыжок</span>
    <span><kbd>S</kbd>Подкат</span><span><kbd>Esc</kbd>Пауза</span>
    <span class="sr-spare"><kbd>M</kbd>Звук</span><span class="sr-spare sr-full"><kbd>F</kbd>Весь экран</span>
  </div>
  <div class="sr-keys sr-mobile">
    <span>${svg('lr')}Дорожка</span><span>${svg('tap')}Прыжок</span><span>${svg('down')}Подкат</span>
  </div>`;
export const trackURL='https://band.link/gvhLf';
const listen = `<a class="sr-listen" href="${trackURL}" target="_blank" rel="noopener noreferrer">${svg('headphones')}<b>послушай трек</b>${svg('external')}</a>`;
const panel = `
  <div class="sr-wash"></div>
  <div class="sr-frame">
    <header class="sr-top">
      <div class="sr-brand">${svg('cat')}<b>семь минут до</b><span>Ритм-паркур</span></div>
      <nav class="sr-nav">
        ${listen}
        <button data-action="sound">${svg('sound')}${svg('muted')}</button>
        <button data-action="full" class="sr-full">${svg('expand')}${svg('shrink')}</button>
      </nav>
    </header>
    <div class="sr-menu">
      <div class="sr-mark">
        <img src="./title.png" width="575" height="274" alt="Чё-то холодно" draggable="false">
        <i></i><i></i><i></i><i></i><i></i><i></i>
      </div>
      <section class="sr-presave" aria-labelledby="presave-prompt">
        <h2 id="presave-prompt">Чтобы начать играть, сделайте <span>пресейв трека</span> на&nbsp;одной из&nbsp;площадок</h2>
        <a class="sr-primary sr-presave-link" href="${trackURL}" target="_blank" rel="noopener noreferrer">
          ${svg('bookmark')}<b>Пресейв</b>${svg('external')}
        </a>
        <p>После перехода вернитесь в игру</p>
      </section>
      <div class="sr-options">
        <div class="sr-row">
          ${primary('start','Играть')}
          <button data-action="mode" class="sr-secondary" title="Сменить сложность"><b data-ui="mode"></b>${svg('swap')}</button>
        </div>
        <div class="sr-rule" data-ui="rule"></div>
        <div class="sr-meta">
          <span>${svg('trophy')}Рекорд <b data-ui="best"></b></span>
          <span><i class="sr-beat"><i></i><i></i><i></i><i></i><i></i><i></i></i><b data-ui="length"></b><em>/</em>126 BPM</span>
        </div>
      </div>
    </div>
    <div class="sr-stats">
      <div class="sr-score"><b data-ui="score"></b><span data-ui="streak">Комбо <b data-ui="combo"></b></span></div>
      <div class="sr-track">
        <b data-ui="zone"></b>
        <div><time data-ui="elapsed"></time><div class="sr-line"><i data-ui="bar"></i></div><time data-ui="total"></time></div>
      </div>
      <div class="sr-collect">${svg('gem')}<b data-ui="gems"></b><button aria-label="Пауза" title="Пауза" data-action="pause">${svg('pause')}</button></div>
    </div>
    <div class="sr-offer">${listen}</div>
    <div class="sr-count"><strong data-ui="number"></strong>
      <div>Лови кристаллы и обходи шипы. <b>Действуй по сигналу «БИТ»</b></div>
    </div>
    <div class="sr-play">
      <div class="sr-feedback" data-ui="feedback"></div>
      <div class="sr-hint" data-ui="cue">
        <div><kbd data-ui="key"></kbd>${svg('arrow')}<b data-ui="move"></b><strong data-ui="ready"></strong></div>
        <div class="sr-meter"><i data-ui="fill"></i></div>
      </div>
      <div class="sr-free" data-ui="free"></div>
    </div>
    <section class="sr-dialog">
      <div class="sr-caption" data-ui="caption"></div>
      <h2 data-ui="heading"></h2>
      <p data-ui="detail"></p>
      ${primary('resume','Продолжить')}
      ${primary('retry','С точки','again')}
      <div class="sr-row">${secondary('restart','Заново','R')}${secondary('menu','В меню')}</div>
      ${listen}
    </section>
    <section class="sr-end">
      <h2>Финиш!</h2>
      <div class="sr-tally"><strong data-ui="final"></strong><span>${svg('trophy')}Рекорд <b data-ui="record"></b></span></div>
      <dl>
        <dt>Препятствия</dt><dd data-ui="passed"></dd>
        <dt>Точно в бит</dt><dd data-ui="perfect"></dd>
        <dt>Промахи</dt><dd data-ui="misses"></dd>
        <dt>Лучшее комбо</dt><dd data-ui="max"></dd>
        <dt>Кристаллы ${svg('gem')}</dt><dd data-ui="crystals"></dd>
      </dl>
      <div class="sr-row">${primary('restart','Ещё раз','again')}${secondary('menu','В меню')}</div>
      ${listen}
    </section>
    <footer>${controls}</footer>
  </div>`;

export function createUI(root, action) {
  root.classList.add('sr-ui');
  root.innerHTML=panel;
  root.addEventListener('click', event => {
    const button=event.target.closest('button[data-action]');
    if (button && !button.disabled) {
      // Mouse and touch don't steal the Enter shortcut after toggling the mode.
      if(event.detail>0) button.blur();
      action(button.dataset.action);
    }
  });
  const el=Object.fromEntries(Array.from(root.querySelectorAll('[data-ui]'),n=>[n.dataset.ui,n]));
  const sound=root.querySelector('[data-action="sound"]'), full=root.querySelector('[data-action="full"]');
  let previous, before, lastCue;
  const toggle = (btn, on, title) => {
    btn.setAttribute('aria-pressed',String(on));
    btn.setAttribute('aria-label',title);
    btn.title=title;
  };
  return function draw(screen,s,x) {
    const changed=previous!==screen;
    if (changed) {
      previous=screen;
      root.dataset.screen=screen;
      if (root.contains(document.activeElement)) document.activeElement.blur();
      lastCue=null;
    }
    const hard=s.mode==='hard';
    const settings=[x.touch,x.sound,x.full,x.fullscreenAvailable,hard,x.best].join('|');
    if (settings!==before) {
      before=settings;
      root.classList.toggle('sr-touch',!!x.touch);
      root.classList.toggle('sr-nofull',!x.fullscreenAvailable);
      root.classList.toggle('sr-hard',hard);
      toggle(sound,x.sound,x.sound?'Выключить звук':'Включить звук');
      sound.setAttribute('aria-description',x.sound?'Откроется страница пресейва трека.':'');
      toggle(full,x.full,x.full?'Выйти из полноэкранного режима':'На весь экран');
      text(el.mode,hard?'Сложный':'Обычный');
      text(el.rule,hard?'При промахе вернёшься к контрольной точке.':'При промахе теряешь комбо. Музыка играет дальше.');
      text(el.best,points(x.best));
      text(el.length,clock(s.duration));
      text(el.record,points(x.best));
      lastCue=null;
    }
    if(screen==='menu'||screen==='presave') return;
    if(screen==='results') {
      text(el.final,points(s.score));
      text(el.passed,s.hits+' / '+s.actions);
      text(el.perfect,s.perfect);
      text(el.misses,s.misses);
      text(el.max,'×'+s.maxcombo);
      text(el.crystals,s.gems+' / '+s.total);
      return;
    }
    if(screen==='pause'||screen==='fail') {
      const fail=screen==='fail';
      text(el.caption,fail?'Контрольная точка · '+clock(x.checkpoint||0):s.zone);
      text(el.heading,fail?'Промах!':'Пауза');
      text(el.detail,clock(s.time)+' / '+clock(s.duration)+'　·　'+points(s.score)+' оч.');
      return;
    }
    text(el.score,points(s.score));
    if(el.streak.hidden!==!s.combo) el.streak.hidden=!s.combo;
    text(el.combo,'×'+s.combo);
    text(el.zone,s.zone);
    text(el.elapsed,clock(s.time));
    text(el.total,clock(s.duration));
    text(el.gems,s.gems+' / '+s.total);
    el.bar.style.width=(100*s.time/s.duration).toFixed(3)+'%';
    if(screen==='count') {
      text(el.number,x.count||'Старт');
      return;
    }
    const feedback=s.feedback && s.age<.78 ? s.feedback:'';
    if(feedback) {
      text(el.feedback,feedback);
      const bad=/промах|шип|удар|ошиб|поздно|рано/i.test(feedback);
      if(el.feedback.classList.contains('sr-bad')!==bad) el.feedback.classList.toggle('sr-bad',bad);
      el.feedback.style.transform='translate(-50%,'+(-22*s.age)+'px) skewX(-8deg)';
      el.feedback.style.opacity=Math.min(1,(.78-s.age)/.16);
    }
    if(el.feedback.hidden!==!feedback) el.feedback.hidden=!feedback;
    const cue=s.until<=3.21 && hints[s.cue]?s.cue:'';
    if(lastCue!==cue) {
      lastCue=cue;
      el.cue.hidden=!cue;
      el.cue.dataset.cue=cue;
      if(cue) {
        const [label,key,gesture]=hints[cue];
        text(el.key,x.touch?gesture:key);
        text(el.move,label);
      }
    }
    if(cue) {
      const now=s.until <= (cue==='left'||cue==='right'?1:.58);
      if(el.cue.classList.contains('sr-now')!==now) el.cue.classList.toggle('sr-now',now);
      text(el.ready,now?'БИТ':s.until.toFixed(1).replace('.',','));
      el.fill.style.width=(Math.max(0,Math.min(1,1-s.until/3.2))*100).toFixed(2)+'%';
    }
    const free=cue?'':s.time<3?'Лови кристаллы и беги в такт!':s.time>s.duration-1.3?'Финиш!':'';
    if(el.free.hidden!==!free) el.free.hidden=!free;
    if(free) text(el.free,free);
  };
}

