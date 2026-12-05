if(new URLSearchParams(location.search).get('view')==='workshop'){
 const old=document.querySelector('#previous');document.querySelector('main').replaceWith(old.content);old.remove();
 const link=document.createElement('a');link.href=location.pathname;link.textContent='К композиции';link.className='back-to-play';
 document.querySelector('.panel-head h1').after(link);await import('./app.js')
}else{document.querySelector('#previous').remove();await import('./play.js')}
