// ==UserScript==
// @name         Japonia po polsku • .jp
// @namespace    local.jp.pl
// @version      2.1.1
// @description  Automatycznie wysyła japoński tekst stron .jp i postów na X do Google Translate
// @include      https://x.com/*
// @match        https://x.com/*
// @include      /^https?:[/][/][a-z0-9.-]+[.]jp(:[0-9]+)?[/]/
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      translate.googleapis.com
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      api.nbp.pl
// @connect      api.mymemory.translated.net
// @noframes
// @run-at       document-idle
// ==/UserScript==
(() => {
 'use strict';
 const isX=location.hostname==="x.com";
 if (!isX&&!location.hostname.endsWith('.jp')) return;
 const dict=new Map(Object.entries({
 'カート':'Koszyk','削除':'Usuń','合計':'Razem','全選択':'Zaznacz wszystko','ログアウト':'Wyloguj się','ログイン':'Zaloguj się','価格':'Cena','商品内容':'Zawartość zamówienia','支払い方法の選択へ':'Przejdź do wyboru metody płatności','購入する':'Kup','注文を確定する':'Potwierdź zamówienie','カートに入れる':'Dodaj do koszyka','購入済み':'Kupiono','読む':'Czytaj','試し読み':'Czytaj fragment','付与コイン':'Przyznawane monety','初回購入時の付与コイン':'Monety za pierwszy zakup','検索':'Szukaj','戻る':'Wróć','次へ':'Dalej','キャンセル':'Anuluj','閉じる':'Zamknij','確認':'Sprawdź','詳細はこちら':'Więcej informacji','税込':'z podatkiem','無料':'Bezpłatnie','お気に入り':'Ulubione','本棚':'Biblioteczka','支払い方法':'Metoda płatności','購入履歴':'Historia zakupów','新規登録':'Załóż konto'
 }));

 // Design inspiration: https://github.com/fishjar/kiss-translator (see README Credits).
 const bw=/(^|\.)bookwalker\.jp$/.test(location.hostname);
 if(bw) Object.entries({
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

 Object.entries({'読み放題':'Czytanie bez limitu','発売予定':'Planowana premiera','予約受付中':'Przedsprzedaż','全巻セット':'Komplet tomów','電子書籍':'E-book','紙の本':'Wydanie papierowe','新装版':'Nowe wydanie','完全版':'Wydanie kompletne','円':' ¥','税込':'brutto','在庫なし':'Brak w magazynie','送料':'Wysyłka','入荷お知らせメールを受け取る':'Powiadom mnie o dostępności','ダウンロード商品':'Produkt cyfrowy','作品':'Prace','作者':'Autor','イラスト':'Ilustracje','フォローする':'Obserwuj','マンガ':'Manga','もっと見る':'Zobacz więcej','お支払い方法':'Metoda płatności'}).forEach(([k,v])=>dict.set(k,v));
 dict.delete('まで');
 const jp=/[ぁ-ゖァ-ヺ一-龯々]/u, price=/[¥￥]\s*([\d,]+)|([\d,]+)\s*[円¥]/;
 const skip='script,style,noscript,input,textarea,select,pre,code,svg,math,[hidden],[aria-hidden=true],[contenteditable],[role=textbox],[translate=no],.notranslate,[data-jppl]';
 const sensitive=/@|https?:\/\/|\d{7}|暗証番号|認証コード|パスワードを入力|[0-9]{4}[- ]\d{4}[- ]\d{4}/i;
 const saved=new Map(),notes=new Map(),cache=new Map(),queue=new Set(),pending=new Set();
 const original=n=>saved.get(n)?.pl===n.data?saved.get(n).ja:n.data;
 let active=true,epoch=0,busy=false,rate,fetching=false,retryRate=0;
 let convert=GM_getValue('pln',true),backup=GM_getValue('backup',false);
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 function local(s,n){
   if(dict.has(s))return dict.get(s);
   if(bw&&s==='まで'&&/\d:\d\d/.test(n.parentElement.textContent))return '';
   const m=s.match(/^(\d+)\/(\d+)\(([月火水木金土日])\)(\d\d:\d\d)$/);
   if(m)return 'Do '+m[2]+'.'+m[1].padStart(2,'0')+' '+m[4];
   if(bw&&location.pathname.includes('/cart/')&&/^\d+\/\d+$/.test(s))return s.split('/').reverse().map(x=>x.padStart(2,'0')).join('.');
   if(/^[\d,]+\s*円\s*([（(]税込[）)])?$/.test(s))return s.replace('円',' ¥').replace('税込','brutto');
 }
 function request(url){
   return new Promise((ok,fail)=>GM_xmlhttpRequest({url,method:'GET',anonymous:true,timeout:10000,
     onload:r=>{try{if(r.status!==200)throw Error(String(r.status));ok(JSON.parse(r.responseText))}catch(e){fail(e)}},
     ontimeout:()=>fail(Error('timeout')),onerror:()=>fail(Error('network')),onabort:()=>fail(Error('abort'))}));
 }
 async function loadRate(){
   if(fetching||Date.now()<retryRate)return;
   fetching=true;
   try{
     let r=GM_getValue('nbp',null);
     if(!r||Date.now()-r.time>21600000){
       const data=await request('https://api.nbp.pl/api/exchangerates/rates/a/jpy/?format=json');
       const {mid,effectiveDate}=data.rates[0];
       if(data.code!=='JPY'||!(mid>0&&mid<1))throw Error('JPY');
       r={time:Date.now(),mid,date:effectiveDate};GM_setValue('nbp',r);
     }
     rate=r;retryRate=Date.now()+21600000;
     if(active&&convert)scan(document.body);
   }catch{retryRate=Date.now()+60000}finally{fetching=false}
 }
 function annotate(n){
   if(!convert||!n.isConnected||n.parentElement.closest('button,[role=button],label,option'))return;
   const s=original(n).trim();
   let m=s.match(price);
   const total=bw&&n.parentElement.closest('.p-sum__total__details');
   if(total&&/^[円¥￥]$/.test(s)){
     const value=total.querySelector('.u-emp')?.textContent.replace(/JPY|THB|\s/g,'');
     m=value?.match(/^([0-9,]+)$/);
   }else if(!m&&s==='円'){
     let prev=n.previousSibling||n.parentElement.previousSibling;
     while(prev&&!prev.textContent.trim())prev=prev.previousSibling;
     m=prev?.textContent.trim().match(/^([0-9,]+)$/);
   }
   const amount=Number((m?.[1]||m?.[2]||'').replaceAll(',',''));
   if((!amount&&!(total&&m))||amount>1e8||s.length>38){notes.get(n)?.remove();notes.delete(n);return}
   if(Date.now()>=retryRate)void loadRate();
   if(!rate)return;
   let a=notes.get(n);
   if(!a?.isConnected){
     a=document.createElement('small');a.dataset.jppl='1';a.style.cssText='font-size:.8em;font-weight:400;white-space:nowrap;pointer-events:none';
     notes.set(n,a);n.after(a);
   }
   const v=' (≈ '+(amount*rate.mid).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})+' zł)';
   if(a.textContent!==v)a.textContent=v;
   if(total){a.style.fontSize='1em';a.style.fontWeight='600'}
   a.title='Średni kurs NBP z '+rate.date;
 }
 function eligible(n){
   const el=n.parentElement;
   return active&&n.isConnected&&el&&!el.closest(skip)&&!el.isContentEditable&&
     !/^(zh|ko)(-|$)/i.test(el.closest('[lang]')?.lang||'');
 }
 function apply(n,ja,pl){
   if(!eligible(n)||n.data!==ja||pl===undefined||ja.trim()===pl)return;
   const value=ja.replace(ja.trim(),()=>pl);
   saved.set(n,{ja,pl:value});n.data=value;
 }
 function scan(root){
   if(!active||!root?.isConnected||root.closest?.(skip))return;
   if(root.nodeType===3)return visit(root);
   const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
   for(const n of nodes)visit(n);
   for(const el of root.querySelectorAll?.('*')||[])if(el.shadowRoot){if(observed.has(el.shadowRoot))scan(el.shadowRoot);else observe(el.shadowRoot)}
 }
 function visit(n){
   if(!eligible(n))return;
   if(notes.has(n)||/[¥￥円]/.test(original(n)))annotate(n);
   if(saved.get(n)?.pl===n.data)return;
   saved.delete(n);
   const s=n.data.trim();
   const pl=local(s,n);
   if(pl!==undefined)return apply(n,n.data,pl);
   if(!jp.test(s)||sensitive.test(s)||pending.has(n))return;
   if(n.parentElement.closest('[itemprop=author],.author-name,[rel=author],.work-title,[itemprop=brand]'))return;
   queue.add(n);
   if(!busy){busy=true;setTimeout(run,35)}
 }

 // Keep each text node in place. Reject a response if its boundaries moved.
 const marker=i=>'[[['+i+']]]';
 async function google(q,id){
   for(const delay of [0,1000,3000,8000]){
     if(delay)await pause(delay);
     if(!active||id!==epoch)throw Error('stop');
     try{
       const r=await request('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=pl&dt=t&q='+encodeURIComponent(q));
       const result=r[0].map(x=>x[0]).join('').trim();
       if(result)return result;
     }catch(e){if(['400','401','403','429'].includes(e.message))throw e}
   }
   throw Error('unavailable');
 }
 async function single(s,id){
   if(cache.has(s))return cache.get(s);
   let out=[];
   for(const chunk of s.match(/[\s\S]{1,620}(?:[。！？\n]|$)|[\s\S]{1,620}/gu)){
     try{out.push(await google(chunk,id))}
     catch(e){
       if(!backup||id!==epoch||!active||new TextEncoder().encode(chunk).length>500)throw e;
       const r=await request('https://api.mymemory.translated.net/get?langpair=ja%7Cpl&q='+encodeURIComponent(chunk));
       if(Number(r.responseStatus)!==200||!r.responseData?.translatedText)throw e;
       out.push(r.responseData.translatedText);
     }
   }
   return out.join(' ');
 }
 function remember(k,v){
   if(cache.size>=2000)cache.delete(cache.keys().next().value);
   cache.set(k,v);
 }
 async function group(keys,id){
   if(keys.length===1)return [await single(keys[0],id).then(v=>{remember(keys[0],v);return v})];
   const q='group:'+keys.map((k,i)=>marker(i)+k).join(' ');
   if(cache.has(q))return cache.get(q);
   if(keys.length>1&&!keys.some(k=>k.includes('[['))){
     try{
       const txt=await google(q.slice(6),id);
       const parts=txt.split(/\[\[\[\s*(\d+)\s*\]\]\]/);
       if(parts.length===keys.length*2+1&&!parts[0].trim()&&keys.every((_,i)=>parts[i*2+1]===String(i)&&parts[i*2+2].trim())){
         const result=keys.map((_,i)=>parts[i*2+2].trim());
         remember(q,result);return result;
       }
     }catch(e){if(e.message==='stop'||['429','403'].includes(e.message)&&!backup)throw e}
   }
   const result=[];
   for(const k of keys){
     if(id!==epoch)break;
     try{const v=await single(k,id);remember(k,v);result.push(v)}
     catch(e){if(['429','403'].includes(e.message))throw e;result.push(undefined)}
     if(keys.length>1)await pause(180);
   }
   return result;
 }
 function priority(n){
   const el=n.parentElement;if(!el)return 4;
   if(!el.getClientRects().length)return 3;
   const r=el.getBoundingClientRect();
   if(r.bottom< -500||r.top>innerHeight+500)return 2;
   return el.closest('button,a,[role=button],nav')?0:1;
 }
 async function run(){
   try{
     while(active&&queue.size){
       const id=epoch,rows=[],unique=new Set();
       let size=0;
       const sorted=Array.from(queue,n=>[n,priority(n)]).sort((a,b)=>a[1]-b[1]);
       const paragraph=sorted[0][0].parentElement?.closest('p,li,blockquote,figcaption,dd');
       if(paragraph&&sorted[0][0].isConnected){
         sorted.sort(([a],[b])=>a===b?0:a.compareDocumentPosition(b)&4?-1:1);
       }
       for(const [n] of sorted){
         if(paragraph&&paragraph.isConnected&&!paragraph.contains(n))continue;
         if(!paragraph&&n.parentElement?.closest('p,li,blockquote,figcaption,dd')&&n.isConnected)continue;
         if(!eligible(n)||saved.get(n)?.pl===n.data){queue.delete(n);continue}
         const ja=n.data,k=ja.trim();
         if(!jp.test(k)||sensitive.test(k)){queue.delete(n);continue}
         if(rows.length&&(unique.size>=12||size+k.length>620))break;
         queue.delete(n);pending.add(n);
         if(!unique.has(k)){unique.add(k);size+=k.length+10}
         rows.push({n,ja,k});
       }
       if(!rows.length)continue;
       try{
         const keys=[...unique],vals=await group(keys,id);
         if(active&&id===epoch)for(const {n,ja,k} of rows)apply(n,ja,vals[keys.indexOf(k)]);
       }catch(e){
         if(e.message!=='stop')console.warn('JP/PL: brak przekładu',e.message);
         if(['429','403'].includes(e.message))await pause(15000);
       }finally{
         for(const {n,ja} of rows){
           pending.delete(n);
           if(active&&(id!==epoch||n.data!==ja)&&n.isConnected)visit(n);
         }
       }
       await pause(250);
     }
   }finally{busy=false}
 }
 const observed=new WeakSet();
 function observe(root){
   if(observed.has(root))return;
   observed.add(root);
   new MutationObserver(list=>{
     if(!active)return;
     const dirty=new Set();
     for(const m of list){
       if(m.target.closest?.('[data-jppl]'))continue;
       if(m.type==='characterData'&&saved.get(m.target)?.pl===m.target.data)continue;
       dirty.add(m.type==='characterData'?m.target.parentElement:m.target);
     }
     for(const el of dirty)scan(el);
     if(dirty.size)for(const n of notes.keys())if(n.isConnected)annotate(n);
     for(const table of [saved,notes])for(const n of table.keys())if(!n.isConnected){if(table===notes)table.get(n).remove();table.delete(n)}
   }).observe(root,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
   scan(root);
 }
 if(isX){
   backup=false;
   const selector='[data-testid="tweetText"], article [lang|="ja"]:not([data-testid]):not([data-testid="tweetText"] *)';
   const entries=new Map();
   let timer,hideTimer,lastError='';
   const status=document.createElement('div');
   status.style.cssText='position:fixed;bottom:16px;left:16px;z-index:2147483647;pointer-events:none;background:#15476c;color:white;border-radius:12px;padding:8px 14px;font:14px system-ui';
   function show(msg){
     status.textContent='JP/PL 2.1.1 · '+msg;
     if(!status.isConnected)document.body.appendChild(status);
     clearTimeout(hideTimer);hideTimer=setTimeout(()=>status.remove(),4500);
   }
   show('Tłumaczenie X włączone');
   GM_registerMenuCommand('JP/PL • Stan na X',()=>show(!active?'Wyłączone':
     'Bloki tekstu: '+document.querySelectorAll(selector).length+' · wykryte JP: '+entries.size+
     ' · przekłady: '+document.querySelectorAll('[data-jppl="x"]').length+(lastError?' · Google: '+lastError:'')));
   function source(el){
     if(!el.isConnected||!el.matches(selector)||el.querySelector('[data-testid="tweetText"]')||/^\/(?:i\/chat|messages|compose)(?:\/|$)/.test(location.pathname)||
        el.closest('[data-testid="User-Name"],[data-testid="UserDescription"],[data-testid="tweetTextarea_0"],[contenteditable=true],[role=textbox],[data-testid="DMDrawer"],[aria-hidden=true]')||
        el.closest('article')?.querySelector('[data-testid="icon-lock"]'))return '';
     const copy=el.cloneNode(true);
     for(const link of copy.querySelectorAll('a'))if(/^(?:https?:|@)|…$/.test(link.textContent.trim()))link.replaceWith(' ');
     for(const img of copy.querySelectorAll('img'))img.replaceWith(img.alt||'');
     for(const br of copy.querySelectorAll('br'))br.replaceWith('\n');
     const s=copy.textContent.replace(/https?:\/\/\S+|@[a-zA-Z0-9_]+/g,'').trim();
     return jp.test(s)&&!sensitive.test(s)&&(/^ja\b/i.test(el.lang)||(!/^(zh|ko)\b/i.test(el.lang)&&/[ぁ-ゖァ-ヺ]/u.test(s)))?s:'';
   }
   function refresh(){
     timer=null;
     for(const [el,item] of entries){
       if(!active||source(el)!==item.key||item.note&&item.note.previousElementSibling!==el){
         item.note?.remove();entries.delete(el);
       }
     }
     if(!active)return;
     for(const el of document.querySelectorAll(selector)){
       if(entries.has(el)||!el.getClientRects().length)continue;
       const box=el.getBoundingClientRect();
       if(box.bottom<0||box.top>innerHeight)continue;
       const key=source(el);
       if(key)entries.set(el,{key,state:'new'});
     }
     if(!busy)translatePosts();
   }
   async function translatePosts(){
     busy=true;
     try{
       for(const [el,item] of entries){
         if(!active||item.state!=='new')continue;
         const box=el.getBoundingClientRect();
         if(box.bottom<0||box.top>innerHeight||!el.getClientRects().length||source(el)!==item.key){
           entries.delete(el);continue;
         }
         item.state='pending';
         const id=epoch;
         try{
           const pl=await single(item.key,id);
           lastError="";
           if(!active||epoch!==id||entries.get(el)!==item||source(el)!==item.key)continue;
           remember(item.key,pl);
           item.state='done';
           if(!pl||pl===item.key)continue;
           const note=document.createElement('div');
           note.dataset.jppl='x';note.lang='pl';note.dir='ltr';
           note.style.cssText='margin-top:7px;padding-left:10px;border-left:2px solid #1d9bf0;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.4 system-ui';
           note.style.color=getComputedStyle(el).color;
           note.textContent='PL · '+pl;
           item.note=note;el.after(note);
         }catch(e){
           if(!active||id!==epoch)continue;
           item.state='failed';
           const reason=/^(?:\d{3}|timeout|network|unavailable|abort)$/.test(e.message)?e.message:'błąd połączenia';
           if(lastError!==reason)show('Google Translate · '+reason);
           lastError=reason;
           if(!item.retried){
             item.retried=true;
             setTimeout(()=>{if(item.state==='failed'&&entries.get(el)===item){item.state='new';schedule()}},30000);
           }
           if(['429','403'].includes(e.message))await pause(15000);
         }
         await pause(250);
       }
     }finally{busy=false}
   }
   function schedule(){if(!timer)timer=setTimeout(refresh,160)}
   GM_registerMenuCommand('JP/PL • X • Oryginał / polski',()=>{
     active=!active;epoch++;refresh();show(active?"Włączone":"Wyłączone");
   });
   GM_registerMenuCommand('JP/PL • Ponów brakujące tłumaczenia',()=>{
     for(const item of entries.values())if(item.state==='failed')item.state='new';
     schedule();
   });
   new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['lang','aria-hidden']});
   addEventListener('scroll',schedule,true);
   addEventListener('resize',schedule);
   schedule();
   return;
 }
 function clearNotes(){for(const el of notes.values())el.remove();notes.clear()}
 GM_registerMenuCommand('JP/PL • Oryginał / polski',()=>{
   active=!active;epoch++;queue.clear();
   if(active)return scan(document.body);
   clearNotes();
   for(const [n,r] of saved)if(n.data===r.pl)n.data=r.ja;
   saved.clear();
 });
 GM_registerMenuCommand('JP/PL • Przeliczanie na złote: włącz / wyłącz',()=>{
   convert=!convert;GM_setValue('pln',convert);clearNotes();if(convert)scan(document.body);
 });
 GM_registerMenuCommand('JP/PL • Ponów brakujące tłumaczenia',()=>scan(document.body));
 GM_registerMenuCommand('JP/PL • Zapasowy MyMemory: włącz / wyłącz',()=>{
   if(!backup&&!confirm('Wysyłać krótkie teksty także do MyMemory w razie awarii Google? Mogą zawierać prywatne informacje. Ustawienie dotyczy wszystkich stron .jp.'))return;
   backup=!backup;GM_setValue('backup',backup);if(backup)scan(document.body);
 });
 observe(document.body);
})();
