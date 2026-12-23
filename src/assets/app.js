(function(){
const root=document.documentElement;
try{const preference=localStorage.getItem("aleksura-site-theme");root.dataset.theme=preference|| (matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");}catch{}
const theme=document.querySelector("#theme");
function themeLabel(){if(theme){const light=root.dataset.theme==="light";theme.setAttribute("aria-label",light?"Включить тёмную тему":"Включить светлую тему");theme.title=theme.getAttribute("aria-label");theme.textContent=light?"☾":"☀";}}
themeLabel();theme?.addEventListener("click",()=>{root.dataset.theme=root.dataset.theme==="light"?"dark":"light";try{localStorage.setItem("aleksura-site-theme",root.dataset.theme);}catch{}themeLabel()});
const status=document.querySelector("#copy-status");
document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(btn.dataset.copy);if(status)status.textContent="SHA-256 скопирован";btn.textContent="Скопировано";setTimeout(()=>btn.textContent="Копировать SHA-256",1700);}catch{if(status)status.textContent="Не удалось скопировать. Выделите код вручную.";}}));
document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));document.querySelectorAll("[data-release]").forEach(c=>c.hidden=btn.dataset.filter!=="all"&&btn.dataset.filter!==c.dataset.release);}));
})();
