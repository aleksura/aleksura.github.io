/** Editorial feature showcase. These are explanatory illustrations, never live device control. */
const orbit=(rhythm=false)=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.1 12C4.1 7.6 7.6 4.1 12 4.1C14.6 4.1 16.6 5.2 18.1 7.1M19.9 12C19.9 16.4 16.4 19.9 12 19.9C9.4 19.9 7.4 18.8 5.9 16.9"/>${rhythm?'<path d="M8.8 10.3V13.7M12 8.2V15.8M15.2 10.3V13.7"/>':'<circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>'}</svg>`;
const wave=()=>Array.from({length:15},(_,i)=>`<i class="showbar bar-${i%5}"></i>`).join("");
const phone=(label,peer=false)=>`<div class="showphone ${peer?"peer":""}"><span class="showphone-notch"></span><div class="showphone-top">${orbit(true)} <b>Party</b></div><div class="showphone-disc"><div class="showphone-core">${orbit(true)}</div></div><div class="showphone-wave">${wave()}</div><div class="showphone-metadata"><strong>Ваш ритм</strong><small>${label}</small></div><div class="showphone-progress"><i></i></div><div class="showphone-control"><span>◀</span><b>Ⅱ</b><span>▶</span></div></div>`;
const icons={
wave:'<path d="M3 12h3l3-6 4 12 3-9 2 3h3"/>',
keys:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M12 4v16M17 4v16M10 4v9M15 4v9"/>',
mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11v2a6 6 0 0 0 12 0v-2M12 19v3M8 22h8"/>',
video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3zM3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
gallery:'<rect x="3" y="3" width="15" height="15" rx="2"/><path d="M7 14l3-4 3 3 2-2 3 3M7 21h14V7"/><circle cx="7.5" cy="7.5" r="1"/>',
stats:'<path d="M4 20h16M6 16v-5M10 16V7M14 16v-9M18 16V3"/>',
theme:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`;
const tags=(...tags)=>`<div class="feature-tags">${tags.map(x=>`<span>${x}</span>`).join("")}</div>`;
const card=(icon,label,text,...platforms)=>`<article class="feature-detail" data-reveal><div class="feature-icon">${svg(icon)}</div><div><h3>${label}</h3><p>${text}</p>${tags(...platforms)}</div></article>`;
export function connectionShowcase(){return `
<section id="link" class="showcase-section">
<div class="wrap cinema-section-head" data-reveal><p class="eyebrow">03 / СВЯЗЬ БЕЗ ОБЛАКА</p><h2>Ближе друг к другу.<br><em>Больше музыки.</em></h2><p>Два режима ALEKSURA Link. Обмен медиатекой и совместное прослушивание устроены по-разному.</p></div>
<div class="wrap showcase-link-grid">
<article class="feature-link-card party-card" id="party" data-reveal>
<div class="showcase-card-header"><div class="showcase-mark rhythm-mark">${orbit(true)}</div><div><span class="feature-overline">ОБНОВЛЕНО В CLASSIC 9.3.6</span><h3>ALEKSURA Link Party</h3></div><span class="feature-pip">Android ↔ Android</span></div>
<h4>Ваши композиции.<br>Два телефона.</h4><p>Создайте музыкальную сессию в общей сети Wi-Fi или через точку доступа. Один телефон ведёт, второй присоединяется по QR и подтверждает код. В 9.3.6 композиции можно менять в этой сессии без нового QR. Без облака.</p>
<div class="party-demo" aria-label="Иллюстрация совместного прослушивания" data-party-stage="listen">
<div class="party-phones">${phone("Ведущий")}${phone("Участник",true)}<div class="party-connection">${orbit(true)}<span></span></div></div>
<div class="party-demo-label"><span class="demo-pill">ДЕМО · БЕЗ ПОДКЛЮЧЕНИЯ</span><span data-party-caption aria-live="polite">Иллюстрация совместного звучания</span></div>
</div>
<div class="party-steps" aria-label="Этапы демонстрации Party"><button type="button" aria-pressed="false" data-party-step="invite">01 <span>QR</span></button><button type="button" aria-pressed="false" data-party-step="approve">02 <span>Согласие</span></button><button type="button" aria-pressed="true" data-party-step="listen">03 <span>Музыка</span></button></div>
<ul class="showcase-bullets"><li>Выбор и автоматическая смена локальных треков без повторного QR; старт, пауза и перемотка у ведущего.</li><li>Общая и локальная громкость, отключение звука и ручная настройка задержки.</li><li>Удалённая громкость только с разрешения участника; временная подготовка трека.</li></ul>
<p class="showcase-note">Режим рассчитан на два Android-устройства. Синхронность на двух физических телефонах ещё требует проверки. Party для Windows — не в этом выпуске.</p>
</article>
<article class="feature-link-card media-link-card" data-reveal><div class="showcase-card-header"><div class="showcase-mark orbit-mark">${orbit()}</div><div><span class="feature-overline">МЕДИА В ЛОКАЛЬНОЙ СЕТИ</span><h3>ALEKSURA Link</h3></div><span class="feature-pip">Android ↔ Windows</span></div>
<h4>Ваша медиатека.<br>На другом экране.</h4><p>Открывайте доступ к выбранным аудио, фото и видео в обе стороны. Сопряжение с подтверждением; просмотр и прослушивание без предварительного полного копирования.</p>
<div class="link-media-visual" aria-label="Иллюстрация связи телефона с компьютером">
<div class="link-monitor"><div class="link-monitor-top"><i></i><i></i><i></i><span>ALEKSURA</span></div><div class="link-monitor-screen"><div class="monitor-thumb">${svg("gallery")}</div><div class="monitor-thumb">${svg("video")}</div><div class="monitor-thumb">${svg("wave")}</div></div><div class="monitor-footer"></div></div>
<div class="media-orbit">${orbit()}<span>LAN</span></div><div class="link-phone"><div class="link-phone-screen">${svg("wave")}${svg("gallery")}${svg("video")}</div></div>
</div>
<div class="link-kind-list"><span>${svg("wave")} Аудио</span><span>${svg("gallery")} Фото</span><span>${svg("video")} Видео</span></div>
<ul class="showcase-bullets"><li>Выбирайте, чем делиться, а не открывать всё устройство.</li><li>Избранное и сохранённые вручную тексты — отдельный обмен.</li><li>Отзыв доступа и ограниченное время подключения.</li></ul>
<p class="showcase-note">В Classic 9.3.6 обновлены карточки и векторные анимации QR. Для двусторонней медиатеки нужна совместимая версия Windows Update 20. Фактическая работа зависит от сети, разрешений и устройства.</p>
</article>
</div></section>`;}
export function featureDetails(){return `
<section class="showcase-section feature-library" id="platforms"><div class="wrap cinema-section-head" data-reveal><p class="eyebrow">04 / ИНСТРУМЕНТЫ ДЛЯ ВАШЕГО РИТМА</p><h2>Глубже, чем<br><em>обычный плеер.</em></h2><p>Музыкальная коллекция, творческие студии и собственное оформление. Редакции развиваются отдельно: не все инструменты совпадают на каждой платформе.</p></div>
<div class="wrap feature-detail-grid">
${card("keys","MIDI Studio","Дорожки, тембры и микшер. В Classic есть 62 готовых набора инструментов; он также позволяет выбрать MIDI-движок обычного плеера и сравнить его звучание.","Classic","Windows")}
${card("wave","127 визуализаторов","Графика под музыку: 2D, 3D, ретро и другие режимы, 30 пресетов эквалайзера. Расширенный каталог реализован в Classic и перенесён в экспериментальную JA.","Classic","JA 1.0.16")}
${card("mic","Голос и караоке","Запись вокала, тексты, суфлёр, работа с проектами. В Classic 9.3.6 — увеличенный список выбора песни с обложками, поиском и отдельным предпрослушиванием.","Classic","Windows")}
${card("video","Видео и фото","Многослойные видеопроекты, переходы, текст и экспорт; фотообработка и коллажи. Возможности редакций отличаются.","Classic","Windows")}
${card("gallery","Медиатека без хаоса","Избранное и подборки, точные дубликаты фото и видео с просмотром перед удалением. Никакого автоматического удаления всей группы копий.","Classic","JA","Windows")}
${card("stats","История вашего звука","Отчёт прослушивания, выбор периода, подробности по дням и экспорт музыкального отчёта PNG в Classic.","Classic","Windows")}
${card("theme","Интерфейс под настроение","Сезонные обои, светлая и тёмная тема. Classic 9.3.6: новый Signature и пользовательские пакеты .alskin. Windows Update 20: PRO, Expressive и новый дизайн обновлятора.","Classic","Windows U20")}
${card("download","Медиа под контролем","В Classic 9.3.5 — обновление списка жестом, компактная панель статуса, отдельная вкладка Download со списком доступных файлов.","Classic")}
</div>
<div class="wrap skin-showcase" data-reveal>
 <div class="skin-intro"><span class="feature-overline">CLASSIC 9.3.6 · ОФОРМЛЕНИЕ</span><h3>Ваш стиль.<br>Ваши значки.</h3><p>Signature — 48 фирменных векторных ролей, новые формы и анимации. Формат .alskin позволяет устанавливать собственные декларативные темы без пересборки APK.</p><p class="skin-caveat">Пакеты отображаются с мини-обложкой, описанием и предпросмотром палитр. Применение только по выбору пользователя. Android может ограничивать доступ к папкам: приложение ищет разрешённые пакеты, при необходимости предоставляется доступ к отдельной папке.</p></div>
 <div class="skin-demo" aria-label="Иллюстрация светлой и тёмной палитры пакета темы">
  <div class="skin-palette skin-dark"><span>ТЁМНАЯ</span><div class="skin-preview-icons">${orbit(true)}${orbit()}${svg("wave")}${svg("keys")}</div><div class="skin-swatches"><i></i><i></i><i></i></div><small>Signature · векторные роли</small></div>
  <div class="skin-palette skin-light"><span>СВЕТЛАЯ</span><div class="skin-preview-icons">${orbit(true)}${orbit()}${svg("wave")}${svg("keys")}</div><div class="skin-swatches"><i></i><i></i><i></i></div><small>.alskin · предпросмотр</small></div>
  <span class="skin-demo-caption">Иллюстрация оформления · пакеты здесь не публикуются</span>
 </div>
</div>
<div class="wrap edition-compare" data-reveal><div class="edition-intro"><span class="feature-overline">ТРИ РЕДАКЦИИ</span><h3>Выберите свой ALEKSURA</h3><p>Оригинальный Android, самостоятельный Java-эксперимент и настольное приложение. Сравнивайте функции, а не только номер версии.</p></div><div class="edition-compare-grid">
<article><span class="edition-symbol">C</span><div><h4>Classic</h4><span>Android · основная редакция</span></div><p>Основной каталог мультимедиа, студий, Link и Party.</p></article>
<article><span class="edition-symbol ja">J</span><div><h4>JA</h4><span>Android · экспериментальная Java</span></div><p>Отдельное приложение с постепенно переносимыми инструментами. Не заменяет Classic.</p></article>
<article><span class="edition-symbol win">W</span><div><h4>Windows</h4><span>Настольная редакция</span></div><p>Большой экран, медиатека, студии, оформление и Link с Android.</p></article></div>
<a class="button showcase-cta" href="#downloads">Смотреть доступные редакции <span aria-hidden="true">→</span></a></div>
</section>`;}
