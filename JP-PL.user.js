// ==UserScript==
// @name         Japonia po polsku • .jp
// @namespace    local.jp.pl
// @version      1.0.0
// @description  Lokalny tłumacz japońskiego tekstu na stronach .jp
// @include      /^https?:[/][/][a-z0-9.-]+[.]jp(:[0-9]+)?[/]/
// @grant        none
// @noframes
// @run-at       document-idle
// ==/UserScript==
(() => {
 'use strict';
 if (!location.hostname.endsWith('.jp')) return;
 const dict=new Map(Object.entries({
 'カート':'Koszyk','削除':'Usuń','合計':'Razem','全選択':'Zaznacz wszystko','ログアウト':'Wyloguj się','ログイン':'Zaloguj się','価格':'Cena','商品内容':'Zawartość zamówienia','支払い方法の選択へ':'Przejdź do wyboru metody płatności','購入する':'Kup','注文を確定する':'Potwierdź zamówienie','カートに入れる':'Dodaj do koszyka','購入済み':'Kupiono','読む':'Czytaj','試し読み':'Czytaj fragment','付与コイン':'Przyznawane monety','初回購入時の付与コイン':'Monety za pierwszy zakup','検索':'Szukaj','戻る':'Wróć','次へ':'Dalej','キャンセル':'Anuluj','閉じる':'Zamknij','確認':'Sprawdź','詳細はこちら':'Więcej informacji','税込':'z podatkiem','無料':'Bezpłatnie','お気に入り':'Ulubione','本棚':'Biblioteczka','支払い方法':'Metoda płatności','購入履歴':'Historia zakupów','新規登録':'Załóż konto'
 }));
 const host=document.createElement('div'),root=host.attachShadow({mode:'closed'});
 host.style.cssText='all:initial!important;position:fixed!important;right:10px!important;bottom:12px!important;z-index:2147483647!important';
 const bar=document.createElement('div');
 bar.style.cssText='background:#18233b;color:white;padding:6px;border-radius:12px;font:13px system-ui;max-width:85vw';
 root.append(bar);
 const status=document.createElement('span');
 function button(label,fn){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.style.cssText='border:0;border-radius:7px;margin:2px;padding:6px;background:#fff;color:#152341;cursor:pointer;font:13px system-ui';
   b.onclick=fn;bar.append(b);return b;
 }
 let enabled=true,engine,starting=false,working=false,epoch=0,errors=0;
 const saved=new WeakMap(),queue=new Set(),cache=new Map();
 const toggle=button('Oryginał',()=>{
   enabled=!enabled;epoch++;queue.clear();errors=0;
   toggle.textContent=enabled?'Oryginał':'Polski';
   if(!enabled)walk(document.body,n=>{
     const rec=saved.get(n);
     if(rec&&n.data===rec.pl)n.data=rec.ja;
     saved.delete(n);
   });
   else scan(document.body);
   info();
 });
 const start=button('Włącz tłumacza Chrome',()=>init(true));
 bar.append(status);
 const compact=button('−',()=>{
   const hide=compact.textContent==='−';
   status.hidden=toggle.hidden=hide;compact.textContent=hide?'JP/PL':'−';info();
 });
 function info(){
   start.hidden=!!engine||starting||!enabled||compact.textContent==='JP/PL';
   status.textContent=!enabled?' JP ':starting?' Pobieranie modeli… ':!engine?' Słownik ':queue.size?' Tłumaczę… ':errors?' PL • część pominięta ':' PL ';
 }
 async function init(click){
   if(starting||engine)return;
   if(!window.Translator){start.textContent='Brak tłumacza Chrome ⓘ';if(click)alert('Pełny przekład wymaga Chrome z lokalnym Translator API i witryny HTTPS. Działa tylko wbudowany słownik.');return}
   starting=true;info();
   try{
     const pair=(sourceLanguage,targetLanguage)=>({sourceLanguage,targetLanguage});
     let path=[pair('ja','pl')];
     const state=await Translator.availability(path[0]);
     if(state==='unavailable')path=[pair('ja','en'),pair('en','pl')];
     const states=await Promise.all(path.map(p=>Translator.availability(p)));
     if(states.includes('unavailable'))throw Error('Brakuje obsługi wymaganych języków.');
     if(!click&&states.some(s=>s!=='available'))return;
     const models=await Promise.all(path.map(p=>Translator.create(p)));
     engine=async text=>{for(const m of models)text=await m.translate(text);return text};
     scan(document.body);
   }catch(e){if(click)alert('Chrome nie uruchomił tłumaczenia. '+e.message)}
   finally{starting=false;info()}
 }
 function walk(el,fn){
   if(!el||el===host)return;
   if(el.nodeType===3)return fn(el);
   const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   while(w.nextNode())fn(w.currentNode);
 }
 function eligible(n){
   const el=n.parentElement;
   if(!el||!n.isConnected||el.isContentEditable||el.closest('script,style,noscript,textarea,input,select,code,pre,svg,math,[translate=no],.notranslate,[hidden],[aria-hidden=true]'))return false;
   const s=n.data.trim();
   if(!s||saved.get(n)?.pl===n.data||!/[ぁ-ゖァ-ヺ一-龯々]/u.test(s))return false;
   const lang=el.closest('[lang]')?.lang||'';
   return !/^(zh|ko)(-|$)/i.test(lang)||/[ぁ-ゖァ-ヺ]/u.test(s);
 }
 function scan(el){
   if(!enabled)return;
   walk(el,n=>{if(eligible(n))queue.add(n)});
   if(queue.size){if(!host.isConnected)document.body.append(host);run()}
 }
 async function run(){
   if(working)return;
   working=true;info();
   try{
     while(queue.size&&enabled){
       const n=queue.values().next().value;queue.delete(n);
       if(!eligible(n))continue;
       const ja=n.data,s=ja.trim(),id=epoch;
       let pl=dict.get(s)||cache.get(s);
       if(!pl&&engine){
         try{
           const parts=s.match(/[\s\S]{1,1400}/gu)||[],out=[];
           for(const part of parts){if(id!==epoch)break;out.push(await engine(part))}
           pl=out.join(' ').trim();
           if(id!==epoch)continue;
           if(cache.size>=2000)cache.clear();
           cache.set(s,pl);
         }catch{errors++;continue}
       }
       if(pl&&pl!==s&&enabled&&id===epoch&&n.data===ja&&eligible(n)){
         const value=ja.replace(s,()=>pl);
         saved.set(n,{ja,pl:value});n.data=value;
       }
     }
   }finally{working=false;info()}
 }
 new MutationObserver(list=>{
   if(!enabled)return;
   for(const m of list)if(m.type==='characterData')scan(m.target);else m.addedNodes.forEach(scan);
 }).observe(document.body,{childList:true,characterData:true,subtree:true});
 scan(document.body);
 info();init(false);
})();