import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../console.html',import.meta.url),'utf8');

test('只在完整特效的首頁自動入陣，尊重活動連結及減少動態',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('  function allowIntro('),html.indexOf('  function fxLevelNow(')),ctx);
  const home={tab:'events',list:'upcoming',event:null};
  assert.equal(ctx.allowIntro(home,'full',false),true);
  for(const route of [{event:'e1'},{tab:'members'},{list:'history'},{list:'drafts'}]){
    assert.equal(ctx.allowIntro({...home,...route},'full',false),false);
  }
  for(const fx of ['lite','off'])assert.equal(ctx.allowIntro(home,fx,false),false);
  assert.equal(ctx.allowIntro(home,'full',true),false);
});

test('門禁 QR 由飛劍組成：解析中或失敗時顯示原圖，就緒後只留劍陣，增亮與換圖都交給劍陣',()=>{
  let hooks=[],cursor,pending,onState;const calls=[];
  const E=(tag,props,...children)=>({tag,props,children});
  const hook=init=>{const i=cursor++;return hooks[i]??=init();};
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),
    useState:v=>{const h=hook(()=>({v}));return[h.v,next=>{h.v=next;}];},
    useRef:v=>hook(()=>({current:v})),
    useEffect:(run,deps)=>{const h=hook(()=>({}));if(!h.deps||deps.some((d,i)=>d!==h.deps[i]))pending.push(()=>{h.off?.();h.off=run();});h.deps=deps;},
    window:{SwordQR:{create:(host,opts)=>{onState=opts.onState;calls.push('起陣 '+opts.src);
      return{setBright:on=>calls.push('增亮 '+on),destroy:()=>calls.push('收陣')};}}}});
  vm.runInContext(html.slice(html.indexOf('  function SwordQrSeal('),html.indexOf('  function displayEventDate(')),ctx);
  const render=p=>{cursor=0;pending=[];const view=ctx.SwordQrSeal(p),host=view.children[0];host.props.ref.current=host;pending.forEach(run=>run());return view;};
  const img=view=>view.children.find(n=>n?.tag==='img')?.props.src;
  assert.equal(img(render({src:'碼A',bright:false})),'碼A');
  onState('ready');
  const ready=render({src:'碼A',bright:false});
  assert.match(ready.props.className,/is-ready/);assert.equal(img(ready),undefined);
  render({src:'碼A',bright:true});render({src:'碼B',bright:true});
  assert.deepEqual(calls,['起陣 碼A','增亮 false','增亮 true','收陣','起陣 碼B']);
  onState('fallback');assert.equal(img(render({src:'碼B',bright:true})),'碼B');
  hooks=[];ctx.window={};render({src:'碼C'});assert.equal(img(render({src:'碼C'})),'碼C');
});

test('手動切換同步指定的主題，保留活動、歷史分類與雜湊，不新增歷史紀錄',()=>{
  const location={href:'https://club.test/console.html?theme=light&event=e1&list=history#roster'};
  let calls=0;
  const history={state:{test:1},replaceState(state,_,url){assert.equal(state,this.state);location.href=url;calls++;}};
  const ctx=vm.createContext({location,history,URL});
  vm.runInContext(html.slice(html.indexOf('    function syncThemeUrl('),html.indexOf('    function toggleTheme(')),ctx);
  ctx.syncThemeUrl('dark');
  assert.equal(location.href,'https://club.test/console.html?theme=dark&event=e1&list=history#roster');
  ctx.syncThemeUrl('dark');
  location.href='https://club.test/console.html';
  ctx.syncThemeUrl('light');
  assert.equal(calls,1);
});

test('每日靈籤只分享當日籤文，取消不顯示錯誤，沒有系統分享時仍可複製',async()=>{
  let note, copied, shared;
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({
    E,D:()=>null,S:()=>null,Modal:'Modal',Btn:'Btn',T2:'',todayKey:()=> '2026-12-22',
    useState:()=>[note,v=>{note=v;}],copyText:async text=>{copied=text;return true;},
    navigator:{share:async data=>{shared=data;}}
  });
  vm.runInContext(html.slice(html.indexOf('  function DailyFortune('),html.indexOf('  function Modals(')),ctx);
  const actions=()=>ctx.DailyFortune({}).props.footer.filter(Boolean);
  const share=actions()[1].props.onClick;
  await share();
  assert.match(shared.text,/^落雲宗羽球團・每日靈籤 2026-12-22\n【.+】.+$/);
  assert.deepEqual(Object.keys(shared).sort(),['text','title']);
  ctx.navigator.share=async()=>{throw {name:'AbortError'};};
  await share();assert.equal(note,'');
  ctx.navigator.share=async()=>{throw new Error('unavailable');};
  await share();assert.equal(note,'failed');
  delete ctx.navigator.share;
  assert.equal(actions().length,1);
  assert.equal(await actions()[0].props.onClick(),true);
  assert.equal(copied,shared.text);
  ctx.copyText=async()=>false;
  await actions()[0].props.onClick();assert.equal(note,'manual');
});

test('第四輪版面調整的頁面腳本可完整解析',()=>{
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    if(!/\bsrc=|application\/json|importmap/.test(m[1]))new vm.Script(m[2]);
  }
});

test('名單翻頁在更新後依實際頁首高度定位，保留留白並尊重減少動態效果',()=>{
  for(const height of [76,124,168])for(const reduced of [false,true]){
    let frame,scroll;
    const target={current:{getBoundingClientRect:()=>({top:400})}};
    const ctx=vm.createContext({requestAnimationFrame:fn=>frame=fn,
      document:{documentElement:{dataset:{}},querySelector:selector=>({offsetHeight:selector==='.site-header'?height:54})},
      window:{innerWidth:1024,innerHeight:768,scrollY:900,matchMedia:()=>({matches:reduced}),scrollTo:options=>scroll=options}});
    vm.runInContext(html.slice(html.indexOf('  function scrollListBelowHeader('),html.indexOf('  function MembersPage(')),ctx);
    ctx.scrollListBelowHeader(target);assert.equal(scroll,undefined);
    target.current.getBoundingClientRect=()=>({top:380});frame();assert.equal(scroll,undefined);
    target.current.getBoundingClientRect=()=>({top:350});frame();
    assert.equal(scroll.top,1250-height-54-12);assert.equal(scroll.behavior,reduced?'instant':'smooth');
    const nextY=900-scroll.top+350;assert.equal(nextY,height+54+12);
    target.current.getBoundingClientRect=()=>({top:-2000});ctx.scrollListBelowHeader(target);frame();frame();assert.equal(scroll.top,0);
    scroll=undefined;ctx.scrollListBelowHeader(target);target.current=null;frame();frame();assert.equal(scroll,undefined);
  }
});

test('手機翻頁保留段落捷徑高度，弟子名冊無捷徑時僅留間距',()=>{
  for (const [width,height] of [[320,568],[844,390]]) {
    for (const barHeight of [54,0]) {
      const chrome={};
      let scroll;
      const ctx=vm.createContext({
        _chrome:chrome,queueChrome(){},requestAnimationFrame:fn=>fn(),
        document:{documentElement:{dataset:{fx:'off'},scrollHeight:3000},
          querySelector:selector=>selector==='.site-header'?{offsetHeight:76}:barHeight?{offsetHeight:barHeight}:null},
        window:{innerWidth:width,innerHeight:height,scrollY:900,scrollTo:opts=>scroll=opts}
      });
      vm.runInContext(html.slice(html.indexOf('  function scrollListBelowHeader('),html.indexOf('  function memberRosterColumns(')),ctx);
      ctx.scrollListBelowHeader({current:{getBoundingClientRect:()=>({top:-300})}});
      assert.equal(scroll.top,600-barHeight-12);
      assert.equal(scroll.behavior,'instant');
      assert.equal(chrome.jump,scroll.top);
    }
  }
});

function renderEvents(events,isAdmin=false,kind='upcoming'){
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:()=>null,
    eventEnded:ev=>!!ev.ended,PageHead:'PageHead',Btn:'Btn',Icon:'Icon',TrialCalendar:'TrialCalendar',EventCard:'EventCard',
    FirstRun:'FirstRun',Empty:'Empty',ReadOnlyHint:'ReadOnlyHint',JADE:'jade',T1:'primary',T2:'body',T3:'muted',
    useAuditLogs:()=>({logs:[]})});
  vm.runInContext(html.slice(html.indexOf('  function EventsList('),html.indexOf('  /* ---------------- board tab')),ctx);
  return ctx.EventsList({events,isAdmin,eventList:kind});
}
function flatten(node){if(Array.isArray(node))return node.flatMap(flatten);if(!node||typeof node!=='object')return[];return[node,...flatten(node.children)];}

test('首頁先呈現活動且保留行事曆、分類與空白狀態',()=>{
  const events=[{id:'b',date:'2099-12-25'},{id:'a',date:'2099-01-01'},{id:'draft',publication:'draft'},{id:'old',ended:true}];
  const nodes=flatten(renderEvents(events));const cards=nodes.filter(n=>n.tag==='EventCard');
  assert.deepEqual(cards.map(n=>n.props.ev.id),['a','b']);
  assert.deepEqual(cards.map(n=>n.props.featured),[true,false]);
  assert.ok(nodes.indexOf(cards[1])<nodes.findIndex(n=>n.tag==='TrialCalendar'));
  assert.equal(nodes.find(n=>n.tag==='PageHead').props.action,null);
  const draftNodes=flatten(renderEvents(events,true,'drafts'));assert.equal(draftNodes.find(n=>n.tag==='EventCard').props.ev.id,'draft');
  for(const admin of [false,true]){
    const empty=flatten(renderEvents([],admin));
    assert.ok(empty.find(n=>n.tag===(admin?'FirstRun':'Empty')));assert.ok(empty.find(n=>n.tag==='TrialCalendar'));
  }
});

function loadEventDetail(ctx) {
  const section=(start,end)=>html.slice(html.indexOf('  function '+start+'('),html.indexOf('  function '+end+'('));
  vm.runInContext(section('pagination','MembersPage')+section('eventVenueName','EventCard')+section('EventDetail','StatusBadge'),ctx);
}

test('精簡摘要仍保留期限、觀望候補與超額警告，管理名單入口可使用',()=>{
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:(className,...children)=>E('span',{className},...children),
    useEffect(){},useState:v=>[v,()=>{}],useRef:()=>({current:null}),resolveRoster:r=>r,capacityOf:()=>35,
    fillPct:(n,c)=>Math.min(100,Math.round(n/c*100)),eventLabel:()=>({label:'活動狀態',tone:''}),
    byGender:r=>r,gateQrOf:()=>'',notesOf:()=>[],rulesOf:()=>[],statusMeta:()=>({tone:'',seg:{}}),flow:()=>null,
    metaLine:()=>null,makeGoogleCalendarUrl:()=>'',DateSeal:'DateSeal',Btn:'Btn',Icon:'Icon',RosterCard:'RosterCard',InfoRow:'InfoRow',RuleRows:'RuleRows',Empty:'Empty',
    JADE:'jade',GOLD:'gold',CIN:'red',T1:'primary',T2:'body',T3:'muted',SOFT_CARD:'',PER_COURT:7,
    INPUT:'',BTN:'',BTN_SIZE:{sm:''},BTN_VAR:{soft:'',outline:''}});
  loadEventDetail(ctx);
  for(const count of [0,25,36])for(const isAdmin of [false,true]){
    let opened;
    const p={ev:{title:'驗收',courts:5,roster:Array.from({length:count},(_,i)=>({rid:i,status:'going',gender:'male',nickname:'道友'+i})),signupDeadline:'2099-12-21T00:00',cancellationDeadline:'2099-12-20T23:00'},members:[],venues:[],isAdmin,
      setModal:m=>opened=m};
    const nodes=flatten(ctx.EventDetail(p));
    const times=nodes.filter(n=>n.tag==='time').map(n=>n.props.dateTime);
    assert.deepEqual(times,['2099-12-21T00:00','2099-12-20T23:00']);
    const text=nodes.flatMap(n=>n.children??[]).filter(n=>typeof n==='string');
    assert.ok(text.includes(count+' / 35'));assert.ok(text.includes('觀望 0'));assert.ok(text.includes('候補 0'));
    assert.equal(text.some(t=>t.includes('請改列候補或加開場地')),isAdmin&&count>35);
    assert.equal(text.some(t=>t.includes('已超出 1 人')),count>35);
    p.ev.cancellationDeadline=p.ev.signupDeadline;
    const combined=flatten(ctx.EventDetail(p));
    assert.deepEqual(combined.filter(n=>n.tag==='time').map(n=>n.props.dateTime),[p.ev.signupDeadline]);
    assert.ok(combined.some(n=>n.children?.includes('報名及免費取消截止')));
    const share=nodes.find(n=>n.tag==='Btn'&&n.children.includes('生成傳訊符'));
    assert.equal(!!share,isAdmin);
    if(isAdmin){nodes.find(n=>n.tag==='Btn'&&n.children.includes('自名冊點將')).props.onClick();assert.equal(opened.type,'pick');}
  }
});

test('精簡名單不顯示空白備註，並保留公開狀態及管理操作',()=>{
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:(className,...children)=>E('span',{className},...children),
    CARD:'card',CARD_HOVER:'hover',T1:'primary',T3:'muted',Avatar:'Avatar',GenderTag:'GenderTag',LevelBadge:'LevelBadge',StatusBadge:'StatusBadge',RosterStatusSwitch:'RosterStatusSwitch',Btn:'Btn'});
  vm.runInContext(html.slice(html.indexOf('  function RosterCard('),html.indexOf('  /* ---------------- court tactics board')),ctx);
  for(const editable of [false,true])for(const note of ['',undefined,'備註'.repeat(50)]){
    let changed,removed;
    const row={nickname:'超長道號與 EnglishNameWithoutSpaces',level:8,gender:'female',status:'wait',isMember:true,referrer:note};
    const nodes=flatten(ctx.RosterCard({r:row,idx:9,editable,setStatus:(r,k)=>changed=[r,k],removeRow:r=>removed=r}));
    const text=nodes.flatMap(n=>n.children??[]).filter(n=>typeof n==='string');
    assert.equal(text.includes('—'),false);assert.equal(text.some(t=>t.startsWith('引薦人／備註：')),!!note);
    if(note)assert.ok(text.includes('引薦人／備註：'+note));
    assert.ok(text.includes(row.nickname));
    if(editable){
      nodes.find(n=>n.tag==='RosterStatusSwitch').props.onChange('going');assert.equal(changed[0],row);assert.equal(changed[1],'going');
      nodes.find(n=>n.tag==='Btn').props.onClick();assert.equal(removed,row);
    }else{
      assert.equal(nodes.find(n=>n.tag==='StatusBadge').props.status,'wait');assert.equal(nodes.some(n=>n.tag==='Btn'||n.tag==='RosterStatusSwitch'),false);
    }
  }
});

test('門規使用統一圖示且保留原始傳訊符文字，純文字門規仍可閱讀',()=>{
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:(className,...children)=>E('span',{className},...children),Icon:'Icon',T1:'primary',T2:'body',T3:'muted'});
  vm.runInContext(html.slice(html.indexOf('  function rulesOf('),html.indexOf('  async function copyText(')),ctx);
  vm.runInContext(html.slice(html.indexOf('  function RuleRows('),html.indexOf('  function useFormGuard(')),ctx);
  const original=Array.from(ctx.rulesOf());const nodes=flatten(ctx.RuleRows({rules:original}));
  assert.deepEqual(nodes.filter(n=>n.tag==='Icon').map(n=>n.props.name),['Ban','Ban','Ban','RefreshCw','Repeat2','Clock','Footprints','Trash2']);
  const text=nodes.flatMap(n=>n.children??[]).filter(n=>typeof n==='string');
  assert.ok(text.includes('禁止遲到'));assert.ok(text.some(t=>t.includes('一顆舊球換一顆新球')));
  assert.equal(text.some(t=>/\p{Extended_Pictographic}/u.test(t)),false);
  assert.deepEqual(Array.from(ctx.rulesOf()),original);assert.ok(original.some(t=>t.includes('🙏')));
  const plain=flatten(ctx.RuleRows({rules:['自訂提醒內容']}));assert.ok(plain.some(n=>n.children?.includes('自訂提醒內容')));
});

test('狀態徽記與表單選項使用相同圖示，選擇仍對應原有狀態值',()=>{
  const E=(tag,props,...children)=>({tag,props,children});let picked;
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),Icon:'Icon',JADE:'jade',GOLD:'gold'});
  vm.runInContext(html.slice(html.indexOf('  var STATUSES ='),html.indexOf('  /* 程度 1–10')),ctx);
  vm.runInContext(html.slice(html.indexOf('  function StatusBadge('),html.indexOf('  function RosterStatusSwitch(')),ctx);
  vm.runInContext(html.slice(html.indexOf('  function StatusPick('),html.indexOf('  function MemberModal(')),ctx);
  const nodes=flatten(ctx.StatusPick({value:'maybe',onPick:value=>picked=value}));
  const icons=nodes.filter(n=>n.tag==='Icon').map(n=>n.props.name);assert.deepEqual(icons,['Check','CircleHelp','Hourglass']);
  const buttons=nodes.filter(n=>n.tag==='button');
  for(const [i,key] of ['going','maybe','wait'].entries()){
    buttons[i].props.onClick();assert.equal(picked,key);
    assert.equal(flatten(ctx.StatusBadge({status:key})).find(n=>n.tag==='Icon').props.name,icons[i]);
  }
  assert.equal(flatten(ctx.StatusBadge({status:'legacy'})).find(n=>n.tag==='Icon').props.name,'Check');
});

test('公開頁首省去單一分頁列，登入後仍可切換全部管理分頁',()=>{
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),
    S:(className,...children)=>className==='site-brand-sect'||className==='site-brand-team'?E('span',{className},...children):null,
    useState:v=>[v,()=>{}],FallingCloudMark:'Mark',Icon:'Icon',Btn:'Btn',SECT:'落雲宗',T1:'',T3:'',
    rankOf:()=>({tone:'master',glyph:'掌',name:'掌門'}),OFFICE_CLASS:{master:'master'}});
  vm.runInContext(html.slice(html.indexOf('  function TopBar('),html.indexOf('  function ReadOnlyHint(')),ctx);
  for(const isAdmin of [false,true]){
    let next;
    const nodes=flatten(ctx.TopBar({isAdmin,me:{name:'測試'},tab:'events',navigate:tab=>next=tab}));
    const nav=nodes.filter(n=>n.tag==='button'&&n.props.key);
    assert.deepEqual(nav.map(n=>n.props.key),isAdmin?['events','members','venues','admin']:[]);
    assert.ok(nodes.some(n=>n.props?.['aria-label']==='落雲宗羽球團，前往試煉佈告'));
    const brandName=nodes.find(n=>n.tag==='p'&&/site-brand-name/.test(n.props?.className));
    assert.equal(flatten(brandName).filter(n=>n.tag==='span').map(n=>n.children.join('')).join(''),'落雲宗羽球團');
    const subtitle=nodes.find(n=>n.tag==='p'&&/site-brand-subtitle/.test(n.props?.className));
    assert.ok(subtitle.children.includes('LUOYUN BADMINTON'));
    assert.ok(nodes.some(n=>n.props?.['aria-label']==='開啟門禁玉令產生器'));
    if(isAdmin){nav[2].props.onClick();assert.equal(next,'venues');}
    else assert.ok(nodes.some(n=>n.tag==='Btn'&&n.children.includes('入殿')));
  }
});

test('整場名單搜尋可搭配狀態、重設頁碼、清除與無結果，捷徑及傳訊符不受篩選影響',()=>{
  let values=[],cursor=0,refs=[],refCursor=0,scrolled,modal;
  const E=(tag,props,...children)=>({tag,props,children,$$typeof:true});
  const wrap=(tag,className,args)=>{
    const children=[...args],props=children[0]&&!children[0].$$typeof&&!Array.isArray(children[0])&&typeof children[0]==='object'?children.shift():{};
    return E(tag,{...props,className},...children);
  };
  const ctx=vm.createContext({E,D:(cls,...args)=>wrap('div',cls,args),S:(cls,...args)=>wrap('span',cls,args),
    useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return[values[i],v=>values[i]=v];},
    useRef(){const i=refCursor++;return refs[i]||(refs[i]={current:{target:i}});},
    useEffect:fn=>fn(),scrollListBelowHeader:ref=>scrolled=ref,resolveRoster:r=>r,capacityOf:()=>35,fillPct:()=>0,
    eventLabel:()=>({}),byGender:r=>r,gateQrOf:()=>'',notesOf:()=>[],rulesOf:()=>[],statusMeta:()=>({}),
    flow:()=>null,metaLine:()=>null,makeGoogleCalendarUrl:()=>'',nameLine:r=>r.nickname,
    location:{origin:'https://example.test'},todayKey:()=>'2026-12-24',
    DateSeal:'DateSeal',Btn:'Btn',Icon:'Icon',RosterCard:'RosterCard',InfoRow:'InfoRow',RuleRows:'RuleRows',Empty:'Empty',
    JADE:'',GOLD:'',CIN:'',T1:'',T2:'',T3:'',SOFT_CARD:'',PER_COURT:7,INPUT:'',BTN:'',BTN_SIZE:{sm:''},BTN_VAR:{soft:'',outline:''}});
  loadEventDetail(ctx);vm.runInContext(html.match(/  function eventLink\(.*\r?\n/)[0]+html.match(/  function eventDayQr\([^]*?\n  \}/)[0],ctx);
  const roster=Array.from({length:26},(_,i)=>({rid:String(i),nickname:i===25?'Needle道友':'道友'+i,status:i===25?'wait':'going',gender:'male'}));
  const p={view:{},ev:{id:'c3239431-e14c-434a-b0a0-bc8e6e5f8ac8',title:'驗收',dateText:'1/1',roster,courts:5},members:[],venues:[],isAdmin:true,setModal:value=>modal=value};
  const render=()=>{cursor=0;refCursor=0;return flatten(ctx.EventDetail(p));};
  const search=nodes=>nodes.find(n=>n.tag==='input');
  const rows=nodes=>nodes.filter(n=>n.tag==='RosterCard');
  const button=(nodes,text)=>nodes.find(n=>n.tag==='Btn'&&n.children.includes(text));
  let nodes=render();
  assert.equal(rows(nodes).length,10);
  nodes.find(n=>n.props?.['aria-label']==='入陣名冊第 3 頁').props.onClick();
  nodes=render();assert.equal(rows(nodes).length,6);
  assert.equal(scrolled,refs[0]);
  assert.equal(p.view.page,3);
  values=[];nodes=render();
  assert.equal(rows(nodes).length,6);
  assert.match(nodes.find(n=>n.props?.ref===refs[0]).props.className,/event-roster-heading/);
  search(nodes).props.onChange({target:{value:'  NEEDLE  '}});
  nodes=render();assert.equal(values[1],1);assert.deepEqual(rows(nodes).map(n=>n.props.r.nickname),['Needle道友']);
  assert.ok(nodes.some(n=>n.tag==='button'&&n.children.includes('全部 26')));
  assert.equal(search(nodes).props.type,'text');assert.equal(search(nodes).props.role,'searchbox');
  assert.ok(nodes.some(n=>n.children?.includes('符合 1–1／1 人')));
  button(nodes,'生成傳訊符').props.onClick();
  assert.equal(modal.type,'line');assert.ok(modal.text.includes('道友0'));assert.ok(modal.text.includes('Needle道友'));
  assert.match(modal.text,/^活動頁：https:\/\/example\.test\/c32394$/m);
  assert.doesNotMatch(modal.text,/門禁 QR/,'沒有門禁碼的場館不附門禁連結');
  const gateLine=/^門禁 QR：https:\/\/example\.test\/c32394g$/m;
  ctx.gateQrOf=()=>'qr';button(nodes,'生成傳訊符').props.onClick();assert.match(modal.text,gateLine);
  ctx.gateQrOf=()=>'';
  Object.assign(p.ev,{date:'2027-01-01',place:'運動中心',gateQr:'自訂碼',gateQrFrom:'2027-01-01',gateQrDate:'2027-01-01'});
  button(nodes,'生成傳訊符').props.onClick();assert.match(modal.text,gateLine,'當天才生效的自訂碼照附');
  p.ev.gateQrFrom=p.ev.gateQrDate='2026-12-25';button(nodes,'生成傳訊符').props.onClick();
  assert.doesNotMatch(modal.text,/門禁 QR/,'活動當天已過期的自訂碼不附');
  Object.assign(p.ev,{gateQr:'',venueId:'v9'});p.venues=[{id:'v9',gateQr:'場館碼',gateQrFrom:'2026-12-27',gateQrDate:'2027-01-01'}];
  button(nodes,'生成傳訊符').props.onClick();assert.match(modal.text,gateLine,'活動沒設自訂碼時，場館預設碼當天有效也附');
  p.venues=[];for(const key of ['date','place','venueId','gateQr','gateQrFrom','gateQrDate'])delete p.ev[key];
  nodes.find(n=>n.tag==='button'&&n.children.includes('入陣 25')).props.onClick();
  nodes=render();assert.equal(rows(nodes).length,0);assert.equal(nodes.find(n=>n.tag==='Empty').props.title,'找不到相符的道友');
  nodes.find(n=>n.tag==='button'&&n.children.includes('候補 1')).props.onClick();
  nodes=render();assert.equal(rows(nodes).length,1);
  let focused=false,focusOptions;
  search(nodes).props.ref.current={focus(options){focused=true;focusOptions=options;}};
  nodes.find(n=>n.props?.ariaLabel==='清除名單搜尋').props.onClick();
  assert.equal(focused,true);assert.equal(focusOptions.preventScroll,true);
  nodes=render();assert.equal(search(nodes).props.value,'');assert.equal(rows(nodes).length,1);
  nodes.find(n=>n.tag==='button'&&n.children.includes('全部 26')).props.onClick();
  nodes=render();assert.equal(rows(nodes).length,10);
  search(nodes).props.onChange({target:{value:'不存在'}});nodes=render();assert.equal(rows(nodes).length,0);
  const reset=nodes.find(n=>n.tag==='Empty').props.action;
  assert.equal(reset.children[0],'顯示全部 26 人');reset.props.onClick();
  nodes=render();assert.equal(search(nodes).props.value,'');assert.equal(rows(nodes).length,10);
  button(nodes,'地點').props.onClick();assert.equal(scrolled,refs[1]);
  button(nodes,'門規').props.onClick();assert.equal(scrolled,refs[2]);
  button(nodes,'名單').props.onClick();assert.equal(scrolled,refs[0]);
});

test('未開團日期提供原生按鈕、可切換選取狀態，保留活動入口及管理員開團功能',()=>{
  let values=[],cursor=0,opened,modal,stopped=0;
  const E=(tag,props,...children)=>({tag,props,children,$$typeof:true});
  const wrap=(tag,className,args)=>{
    const children=[...args],props=children[0]&&!children[0].$$typeof&&!Array.isArray(children[0])&&typeof children[0]==='object'?children.shift():{};
    return E(tag,{...props,className},...children);
  };
  const ctx=vm.createContext({E,D:(cls,...args)=>wrap('div',cls,args),S:(cls,...args)=>wrap('span',cls,args),
    useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return[values[i],v=>values[i]=typeof v==='function'?v(values[i]):v];},
    useEffect(run){run();},todayKey:()=> '2026-12-03',pad2:n=>String(n).padStart(2,'0'),Btn:'Btn',Icon:'Icon',T1:'',T2:'',T3:'',JADE:'',GOLD:''});
  vm.runInContext(html.slice(html.indexOf('  function TrialCalendar('),html.indexOf('  function IntentPanel(')),ctx);
  const p={view:{calendars:{2026:{days:[]}}},events:[{id:'event-25',date:'2026-12-25',title:'已開團活動'}],isAdmin:false,needAdmin:()=>true,setModal:m=>modal=m,setOpenEventId:id=>opened=id};
  const render=()=>{cursor=0;return flatten(ctx.TrialCalendar({p}));};
  let nodes=render();nodes.find(n=>n.tag==='Btn'&&n.children.includes('展開')).props.onClick();
  nodes=render();
  const gridSize=()=>nodes.filter(n=>n.props?.className?.split(' ')[0]==='calendar-day').length;
  assert.equal(gridSize(),35);
  const dateButton=(list,date)=>list.find(n=>n.tag==='button'&&n.props.className==='calendar-day-select'&&n.props['aria-label'].startsWith(date));
  assert.equal(nodes.filter(n=>n.props?.className==='calendar-day-select').length,30);
  let day=dateButton(nodes,'2026-12-24');
  assert.equal(day.props.type,'button');assert.equal(day.props['aria-pressed'],false);
  assert.equal(nodes.find(n=>n.tag==='span'&&n.children.includes('24')).props['aria-hidden'],true);
  assert.equal(dateButton(nodes,'2026-12-03').props['aria-current'],'date');
  day.props.onClick({stopPropagation(){stopped++;}});
  nodes=render();assert.equal(dateButton(nodes,'2026-12-24').props['aria-pressed'],true);assert.equal(stopped,1);
  values=[];nodes=render();
  assert.equal(dateButton(nodes,'2026-12-24').props['aria-pressed'],true);
  nodes.find(n=>n.tag==='Btn'&&n.children.includes('門禁碼')).props.onClick();assert.equal(modal.date,'2026-12-24');
  dateButton(nodes,'2026-12-24').props.onClick({stopPropagation(){}});
  nodes=render();assert.equal(dateButton(nodes,'2026-12-24').props['aria-pressed'],false);
  assert.equal(dateButton(nodes,'2026-12-25'),undefined);
  nodes.find(n=>n.props?.className==='calendar-event').props.onClick({stopPropagation(){}});assert.equal(opened,'event-25');
  p.isAdmin=true;nodes=render();assert.equal(nodes.some(n=>n.props?.className==='calendar-day-select'),false);
  nodes.find(n=>n.props?.['aria-label']==='2026-12-24 建立活動').props.onClick({stopPropagation(){}});
  assert.equal(modal.type,'event');assert.equal(modal.prefillDate,'2026-12-24');
  for(const [month,size] of [['2026-02',28],['2026-08',42]]){
    values=[];p.view.month=month;nodes=render();assert.equal(gridSize(),size);
  }
});
