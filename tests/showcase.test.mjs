import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {connectionShowcase,featureDetails} from '../tools/showcase.mjs';

test('Party and Link have separate accurate platform scopes and access caveats',()=>{
 const html=connectionShowcase();
 assert.match(html,/id="party"/);
 assert.match(html,/Android ↔ Android/);
 assert.match(html,/Android ↔ Windows/);
 assert.match(html,/два Android-устройства/);
 assert.match(html,/Party для Windows — не в этом выпуске/);
 assert.match(html,/Фактическая работа зависит от сети/);
 assert.match(html,/ДЕМО · БЕЗ ПОДКЛЮЧЕНИЯ/);
 assert.match(html,/с разрешения участника/);
 assert.match(html,/Update 20/);
 assert.doesNotMatch(html,/<iframe|<script|https?:\/\//i);
});
test('scope and edition labels retained, feature cards complete',()=>{
 const html=featureDetails();
 assert.equal((html.match(/class="feature-detail"/g)||[]).length,8);
 assert.match(html,/127 визуализаторов/);
 assert.match(html,/JA 1\.0\.16/);
 assert.match(html,/Windows U20/);
 assert.match(html,/Не заменяет Classic/);
 assert.match(html,/href="#downloads"/);
});
test('local illustrative Party stage interaction changes labels and ARIA states; no network or fake QR',async()=>{
 let caption={textContent:''};
 let demo={dataset:{partyStage:'listen'},querySelector:()=>caption};
 const buttons=['invite','approve','listen'].map(phase=>({
   dataset:{partyStep:phase},attrs:{},handlers:{},setAttribute(name,value){this.attrs[name]=value;},
   addEventListener(type,handler){this.handlers[type]=handler;}
 }));
 const source=await fs.readFile(new URL('../src/assets/showcase.js',import.meta.url),'utf8');
 const doc={querySelector:()=>demo,querySelectorAll:()=>buttons};
 vm.runInNewContext(source,{document:doc});
 for(const button of buttons){
   button.handlers.click();
   assert.equal(demo.dataset.partyStage,button.dataset.partyStep);
   assert.equal(buttons.filter(b=>b.attrs['aria-pressed']==='true').length,1);
   assert.equal(button.attrs['aria-pressed'],'true');
   assert.match(caption.textContent,/Иллюстрация/);
 }
 assert.doesNotMatch(source,/fetch|XMLHttpRequest|WebSocket|navigator\.mediaDevices/);
});
test('reduced motion and mobile styles have safe explicit fallback',async()=>{
 const css=await fs.readFile(new URL('../src/assets/showcase.css',import.meta.url),'utf8');
 assert.match(css,/@media\(max-width:650px\)/);
 assert.match(css,/@media\(max-width:340px\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/animation:none!important/);
});
test('Classic 9.3.6 styling showcase explains scoped .alskin preview without linking packages',()=>{
 const html=featureDetails();
 assert.match(html,/CLASSIC 9\.3\.6/);
 assert.match(html,/48 фирменных векторных ролей/);
 assert.match(html,/\.alskin/);
 assert.match(html,/Android может ограничивать доступ к папкам/);
 assert.match(html,/пакеты здесь не публикуются/);
 assert.doesNotMatch(html,/href="[^"]*\.alskin/);
 assert.match(connectionShowcase(),/без нового QR/);
});
