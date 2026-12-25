import {saveIntent} from './project-intent.js';

const privacyKey='geosatva-data-notice-v1';
const tr=(ru,en,es)=>({en,es}[document.documentElement.lang]||ru);
const text={
 editor:['3D-редактор','3D editor','Editor 3D'],
 about:['Соберите свой купол, поменяйте окна и примерьте планировку. Редактор откроется в новой вкладке.',
  'Design your own dome, move the windows and explore layouts. The editor will open in a new tab.',
  'Crea tu cúpula, mueve las ventanas y prueba otras distribuciones. El editor se abrirá en una nueva pestaña.'],
 fit:['В новой вкладке вы сможете примерить эту планировку к своему куполу и пройтись внутри.',
  'Try this layout in your own dome and walk through it in a new tab.',
  'Prueba esta distribución en tu propia cúpula y recórrela en una pestaña nueva.'],
 go:['Открыть редактор','Open editor','Abrir editor'],
 back:['Остаться на сайте','Stay here','Seguir aquí'],
 blocked:['Браузер заблокировал новую вкладку. Разрешите всплывающие окна для этого сайта и повторите попытку.',
  'The browser blocked the new tab. Allow pop-ups for this site and try again.',
  'El navegador bloqueó la nueva pestaña. Permite ventanas emergentes para este sitio e inténtalo de nuevo.'],
 data:['Данные и cookie','Data and cookies','Datos y cookies'],
 short:['Язык и проект хранятся в браузере. Рекламных cookie нет.',
  'Language and design stay in your browser. No advertising cookies.',
  'El idioma y el proyecto se guardan en tu navegador. No usamos cookies publicitarias.'],
 local:['Сайт сохраняет на устройстве язык, настройки, черновик редактора и отметку о закрытии уведомления. Очистить их можно в настройках браузера. Вместе с ними удалится несохранённый проект.',
  'The site stores language, preferences, an editor draft and dismissal of the notice on your device. Clearing site data in your browser also removes the draft.',
  'El sitio guarda el idioma, los ajustes, el borrador y la confirmación de este aviso en tu dispositivo. Si borras estos datos en tu navegador, también se borrará el borrador.'],
 host:['Мы не подключаем рекламные cookie и сторонние счётчики. Хостинг GitHub Pages регистрирует IP-адреса посетителей в целях безопасности.',
  'We use no advertising cookies or third-party analytics. GitHub Pages logs visitor IP addresses for security.',
  'No usamos cookies publicitarias ni herramientas de análisis externas. GitHub Pages registra la dirección IP por seguridad.'],
 message:['Кнопка связи открывает чат в Telegram. Сайт не передаёт в чат данные проекта или расчёта.',
  'The contact button opens a Telegram chat. The site does not send your design or estimate to the chat.',
  'El botón de contacto abre un chat de Telegram. El sitio no envía al chat los datos del proyecto ni del cálculo.'],
 more:['Подробнее','Details','Detalles'],ok:['Понятно','Got it','Entendido'],close:['Закрыть','Close','Cerrar']
};

// Both the catalogue and the generated project pages keep the same bar.
function sectionMenu(){
 const toggle=document.querySelector('#sections-toggle'),links=document.querySelector('#sections');
 if(!toggle||!links)return;
 const shown=()=>toggle.getAttribute('aria-expanded')==='true';
 const show=open=>{
  toggle.setAttribute('aria-expanded',String(open));
  links.classList.toggle('open',open);
 };
 const close=()=>show(false);
 const outside=e=>{
  if(shown()&&!links.contains(e.target)&&!toggle.contains(e.target))close();
 };
 toggle.addEventListener('click',()=>show(!shown()));
 links.addEventListener('click',e=>{if(e.target.closest('a'))close()});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&shown()){close();toggle.focus({preventScroll:true})}
 });
 document.addEventListener('pointerdown',outside);
 document.addEventListener('focusin',outside);
 window.addEventListener('hashchange',close);
 window.addEventListener('pagehide',close);
 matchMedia('(max-width:1050px)').addEventListener('change',close);
}

export function mountSiteDialogs(){
 sectionMenu();
 const notice=document.createElement('aside'),dialog=document.createElement('dialog');
 notice.className='data-notice';
 notice.innerHTML='<span data-word="short"></span><button type="button" data-privacy data-word="more"></button><button type="button" data-dismiss data-word="ok"></button>';
 dialog.className='site-dialog';
 dialog.setAttribute('aria-labelledby','popup-name');
 dialog.innerHTML=`<h2 id="popup-name"></h2>
  <div data-editor-copy><p></p><p role="status" hidden data-word="blocked"></p></div>
  <div data-policy-copy><p data-word="local"></p><p data-word="host"></p><p data-word="message"></p>
   <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub Privacy Statement</a>
  </div>
  <div class="popup-actions"><button type="button" class="primary" data-launch data-word="go"></button><button type="button" data-close></button></div>`;
 document.body.append(notice,dialog);
 const find=key=>dialog.querySelector(key);
 const ok=find('[data-launch]'),cancel=find('[data-close]'),error=find('[role=status]');
 let target=null;
 const update=()=>{
  for(const node of document.querySelectorAll('[data-word]'))node.textContent=tr(...text[node.dataset.word]);
  notice.setAttribute('aria-label',tr(...text.data));
 };
 update();
 const language=document.querySelector('#language');
 language.addEventListener(language.tagName==='SELECT'?'change':'click',()=>queueMicrotask(update));
 window.addEventListener('pageshow',update);
 window.addEventListener('storage',e=>{
  if(e.key===privacyKey&&e.newValue==='seen')notice.hidden=true;
  if(e.key==='gran-language')queueMicrotask(update);
 });
 try{notice.hidden=localStorage.getItem(privacyKey)==='seen'}catch{}
 notice.querySelector('[data-dismiss]').onclick=()=>{
  notice.hidden=true;
  try{localStorage.setItem(privacyKey,'seen')}catch{}
 };
 function show(link){
  target=link;
  update();
  error.hidden=true;
  ok.hidden=!link;
  find('#popup-name').textContent=tr(...(link?text.editor:text.data));
  find('[data-policy-copy]').hidden=!!link;
  find('[data-editor-copy]').hidden=!link;
  find('[data-editor-copy] p').textContent=tr(...(link?.dataset.intent==='fit'?text.fit:text.about));
  cancel.textContent=tr(...(link?text.back:text.close));
  dialog.showModal();
  (link?ok:cancel).focus();
 }
 document.addEventListener('click',event=>{
  if(event.defaultPrevented)return;
  if(event.target.closest('[data-privacy]')){show(null);return}
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest('a[href]');
  if(!link||link.origin!==location.origin||!link.pathname.endsWith('/editor.html'))return;
  event.preventDefault();
  show(link);
 });
 cancel.onclick=()=>dialog.close();
 dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 };
 // Keep drafts tab-local. A one-use launch instruction is written only
 // in the new same-origin tab, after the visitor has confirmed.
 ok.onclick=()=>{
  if(!target)return;
  const tab=window.open('about:blank','_blank');
  if(!tab){error.hidden=false;return}
  try{
   tab.opener=null;
   const mode=target.dataset.intent;
   if(mode){
    try{saveIntent(tab.sessionStorage,target.href,mode)}catch{}
   }
   tab.location.replace(target.href);
   dialog.close();
  }catch{tab.close();error.hidden=false}
 };
 dialog.onclose=()=>{target=null};
}

export function connectDialog(button,dialog){
 button.onclick=()=>dialog.showModal();
 dialog.querySelector('.close-method,.dismiss').onclick=()=>dialog.close();
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
 });
 return dialog;
}

export function calculationNote(section){
 const button=section.querySelector('button[aria-haspopup="dialog"]');
 return connectDialog(button,section.querySelector('dialog.method'));
}
