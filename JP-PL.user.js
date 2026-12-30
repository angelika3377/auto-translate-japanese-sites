// ==UserScript==
// @name         Japonia po polsku • .jp
// @namespace    local.jp.pl
// @version      1.1.0
// @description  Automatycznie wysyła japoński tekst stron .jp do Google Translate
// @include      /^https?:[/][/][a-z0-9.-]+[.]jp(:[0-9]+)?[/]/
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      translate.googleapis.com
// @noframes
// @run-at       document-idle
// ==/UserScript==
(() => {
 'use strict';
 if (!location.hostname.endsWith('.jp')) return;
 const dict=new Map(Object.entries({
 'カート':'Koszyk','削除':'Usuń','合計':'Razem','全選択':'Zaznacz wszystko','ログアウト':'Wyloguj się','ログイン':'Zaloguj się','価格':'Cena','商品内容':'Zawartość zamówienia','支払い方法の選択へ':'Przejdź do wyboru metody płatności','購入する':'Kup','注文を確定する':'Potwierdź zamówienie','カートに入れる':'Dodaj do koszyka','購入済み':'Kupiono','読む':'Czytaj','試し読み':'Czytaj fragment','付与コイン':'Przyznawane monety','初回購入時の付与コイン':'Monety za pierwszy zakup','検索':'Szukaj','戻る':'Wróć','次へ':'Dalej','キャンセル':'Anuluj','閉じる':'Zamknij','確認':'Sprawdź','詳細はこちら':'Więcej informacji','税込':'z podatkiem','無料':'Bezpłatnie','お気に入り':'Ulubione','本棚':'Biblioteczka','支払い方法':'Metoda płatności','購入履歴':'Historia zakupów','新規登録':'Załóż konto'
 }));

 Object.entries({
 '支払選択':'Wybierz płatność','支払確認':'Płatność','完了':'Koniec','マンガ':'Manga','カドカワデジタルコミックス':'Kadokawa Digital Comics',
 'お客様は「':'Obejmuje Cię promocja „','年末年始コイン還元祭（2026年12月）':'Noworoczny zwrot monet (grudzień 2026)',
 '」コイン還元対象者です 還元コインは':'”. Przyznane monety sprawdzisz ','購入後にコイン履歴':'po zakupie w historii monet','でご確認ください':'.',
 'カートから削除したい巻はチェックを入れ、下の「✕削除」ボタンを押してください':'Aby usunąć tomy, zaznacz je i kliknij poniżej „Usuń”.',
 '円':' ¥','(税込)':' (brutto)','（税込）':' (brutto)','付与コイン:':'Monety: ','付与コイン':'Monety','点':' szt. ',
 'まで':'','会員ランク':'Poziom konta','このカート合計金額に加えて、':'Jeśli do ','までに、':' wydasz dodatkowo ',
 '円（税込）を購入すると、':' ¥ brutto, w miesiącu nr ','月の会員ランクが':' uzyskasz poziom ','ライト':'Light','（コイン還元率':' (zwrot ','%）になります。':'% w monetach).',
 'コイン・クーポンの利用もこちらから':'Tutaj też wykorzystasz monety i kupony.',
 '※1 カート内の「合計コイン」は目安であり、実際の付与コインと差異が発生する場合があります。正確な「付与コイン」は支払い確認画面にてご確認ください。':'※1 Liczba monet w koszyku jest szacunkowa. Sprawdź dokładną liczbę na ekranie potwierdzenia płatności.',
 'こちらの作品もご一緒にいかがですか？':'Może zainteresują Cię też','見る':'Zobacz','完結':'Zakończona'
 }).forEach(([k,v])=>dict.set(k,v));
 const saved=new WeakMap(),queue=new Set(),cache=new Map();
 let active=true,busy=false,epoch=0;
 function local(s,n){
   if(dict.has(s)&&s!=='まで')return dict.get(s);
   if(s==='まで'&&location.hostname==='bookwalker.jp'&&location.pathname.includes('/cart/'))return '';
   const m=s.match(/^(\d+)\/(\d+)\(([月火水木金土日])\)(\d\d:\d\d)$/);
   if(m)return 'Do '+m[2]+'.'+m[1].padStart(2,'0')+' '+m[4];
   if(/^\d+\/\d+$/.test(s)&&location.pathname.includes('/cart/')&&location.hostname==='bookwalker.jp')return s.split('/').reverse().map(x=>x.padStart(2,'0')).join('.');
 }
 function google(q){
   return new Promise((resolve,reject)=>{
     GM_xmlhttpRequest({method:'GET',anonymous:true,timeout:12000,
       url:'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=pl&dt=t&q='+encodeURIComponent(q),
       onload:r=>{try{
         if(r.status!==200)throw Error(String(r.status));
         const txt=JSON.parse(r.responseText)[0].map(x=>x[0]).join('').trim();
         if(!txt)throw Error('empty');
         resolve(txt);
       }catch(e){reject(e)}},onerror:()=>reject(Error('network')),ontimeout:()=>reject(Error('timeout'))});
   });
 }
 function walk(el,fn){
   if(!el)return;
   if(el.nodeType===3)return fn(el);
   const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   while(w.nextNode())fn(w.currentNode);
 }
 function eligible(n){
   const el=n.parentElement;
   return n.isConnected&&el&&!el.isContentEditable&&saved.get(n)?.pl!==n.data&&
    !el.closest('script,style,noscript,textarea,input,select,code,pre,svg,math,[translate=no],.notranslate,[hidden],[aria-hidden=true],[role=textbox]')&&
    /[ぁ-ゖァ-ヺ一-龯々]|^\s*\d+\/\d+\s*$/u.test(n.data);
 }
 function apply(n,ja,pl){
   if(!active||!eligible(n)||n.data!==ja||pl===undefined||ja.trim()===pl)return;
   const value=ja.replace(ja.trim(),()=>pl);
   saved.set(n,{ja,pl:value});n.data=value;
 }
 function scan(el){
   if(!active)return;
   walk(el,n=>{
     if(!eligible(n))return;
     const s=n.data.trim(),pl=local(s,n)??cache.get(s);
     if(pl!==undefined)apply(n,n.data,pl);
     else if(/[ぁ-ゖァ-ヺ一-龯々]/u.test(s)&&!/@|https?:\/\/|\d{7}/.test(s))queue.add(n);
   });
   if(queue.size&&!busy)void run();
 }
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 async function run(){
   busy=true;
   try{
     while(active&&queue.size){
       const id=epoch,group=new Map();let size=0;
       for(const n of queue){
         const s=n.data.trim();
         if(group.size&&(size+s.length>650||group.size>=14))break;
         queue.delete(n);
         if(!eligible(n)||!s||/@|https?:\/\/|\d{7}/.test(s))continue;
         if(cache.has(s)){apply(n,n.data,cache.get(s));continue}
         if(!group.has(s)){group.set(s,[]);size+=s.length+2}
         group.get(s).push([n,n.data]);
       }
       if(!group.size)continue;
       const keys=[...group.keys()];
       try{
         let results=[];
         if(keys.length>1&&keys.every(k=>!k.includes('\n'))){
           results=(await google(keys.join('\n'))).split(/\r?\n/);
         }
         if(results.length!==keys.length||results.some(x=>!x.trim())){
           results=[];
           for(const k of keys){
             let parts=[];
             for(const chunk of k.match(/[\s\S]{1,650}/gu)){
               if(id!==epoch)break;
               parts.push(await google(chunk));if(keys.length>1||k.length>650)await pause(180);
             }
             results.push(parts.join(' '));
           }
         }
         if(id!==epoch)continue;
         keys.forEach((k,i)=>{
           const pl=results[i].trim();if(!pl)return;
           if(cache.size>=2000)cache.clear();
           cache.set(k,pl);
           for(const [n,ja] of group.get(k))apply(n,ja,pl);
         });
       }catch(e){console.warn('JP/PL: Google Translate niedostępny',e.message);await pause(3000)}
       await pause(250);
     }
   }finally{busy=false}
 }
 GM_registerMenuCommand('JP/PL • Oryginał / polski',()=>{
   active=!active;epoch++;queue.clear();
   if(active)return scan(document.body);
   walk(document.body,n=>{const r=saved.get(n);if(r&&n.data===r.pl)n.data=r.ja;saved.delete(n)});
 });
 new MutationObserver(list=>{
   if(!active)return;
   for(const m of list)if(m.type==='characterData')scan(m.target);else m.addedNodes.forEach(scan);
 }).observe(document.body,{childList:true,characterData:true,subtree:true});
 scan(document.body);
})();