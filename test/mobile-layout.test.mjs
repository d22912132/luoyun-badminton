import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../console.html',import.meta.url),'utf8');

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
      document:{querySelector:()=>({getBoundingClientRect:()=>({height})})},
      window:{scrollY:900,matchMedia:()=>({matches:reduced}),scrollTo:options=>scroll=options}});
    vm.runInContext(html.slice(html.indexOf('  function scrollListBelowHeader('),html.indexOf('  function MembersPage(')),ctx);
    ctx.scrollListBelowHeader(target);assert.equal(scroll,undefined);
    target.current.getBoundingClientRect=()=>({top:350});frame();
    assert.equal(scroll.top,1250-height-12);assert.equal(scroll.behavior,reduced?'auto':'smooth');
    const nextY=900-scroll.top+350;assert.equal(nextY,height+12);
    target.current.getBoundingClientRect=()=>({top:-2000});ctx.scrollListBelowHeader(target);frame();assert.equal(scroll.top,0);
    scroll=undefined;ctx.scrollListBelowHeader(target);target.current=null;frame();assert.equal(scroll,undefined);
  }
});

function renderEvents(events,isAdmin=false,kind='upcoming'){
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:()=>null,
    eventEnded:ev=>!!ev.ended,PageHead:'PageHead',Btn:'Btn',Icon:'Icon',TrialCalendar:'TrialCalendar',EventCard:'EventCard',
    FirstRun:'FirstRun',Empty:'Empty',ReadOnlyHint:'ReadOnlyHint',JADE:'jade',T1:'primary',T2:'body',T3:'muted'});
  vm.runInContext(html.slice(html.indexOf('  function EventsList('),html.indexOf('  /* ---------------- board tab')),ctx);
  return ctx.EventsList({events,isAdmin,eventList:kind,logs:[]});
}
function flatten(node){if(Array.isArray(node))return node.flatMap(flatten);if(!node||typeof node!=='object')return[];return[node,...flatten(node.children)];}

test('首頁先呈現活動且保留行事曆、分類與空白狀態',()=>{
  const events=[{id:'b',date:'2099-12-25'},{id:'a',date:'2099-01-01'},{id:'draft',publication:'draft'},{id:'old',ended:true}];
  const nodes=flatten(renderEvents(events));const cards=nodes.filter(n=>n.tag==='EventCard');
  assert.deepEqual(cards.map(n=>n.props.ev.id),['a','b']);
  assert.ok(nodes.indexOf(cards[1])<nodes.findIndex(n=>n.tag==='TrialCalendar'));
  assert.equal(nodes.find(n=>n.tag==='PageHead').props.action,null);
  const draftNodes=flatten(renderEvents(events,true,'drafts'));assert.equal(draftNodes.find(n=>n.tag==='EventCard').props.ev.id,'draft');
  for(const admin of [false,true]){
    const empty=flatten(renderEvents([],admin));
    assert.ok(empty.find(n=>n.tag===(admin?'FirstRun':'Empty')));assert.ok(empty.find(n=>n.tag==='TrialCalendar'));
  }
});

test('精簡摘要仍保留期限、觀望候補與超額警告，管理名單入口可使用',()=>{
  const E=(tag,props,...children)=>({tag,props,children});
  const ctx=vm.createContext({E,D:(className,...children)=>E('div',{className},...children),S:(className,...children)=>E('span',{className},...children),
    useState:v=>[v,()=>{}],useRef:()=>({current:null}),resolveRoster:r=>r,capacityOf:()=>35,
    fillPct:(n,c)=>Math.min(100,Math.round(n/c*100)),eventLabel:()=>({label:'活動狀態',tone:''}),
    byGender:r=>r,gateQrOf:()=>'',notesOf:()=>[],rulesOf:()=>[],statusMeta:()=>({tone:'',seg:{}}),flow:()=>null,
    metaLine:()=>null,makeGoogleCalendarUrl:()=>'',DateSeal:'DateSeal',Btn:'Btn',Icon:'Icon',RosterCard:'RosterCard',InfoRow:'InfoRow',RuleRows:'RuleRows',Empty:'Empty',
    JADE:'jade',GOLD:'gold',CIN:'red',T1:'primary',T2:'body',T3:'muted',SOFT_CARD:'',PER_COURT:7,
    BTN:'',BTN_SIZE:{sm:''},BTN_VAR:{soft:'',outline:''}});
  vm.runInContext(html.slice(html.indexOf('  function EventDetail('),html.indexOf('  function StatusBadge(')),ctx);
  for(const count of [0,25,36])for(const isAdmin of [false,true]){
    let opened;
    const p={ev:{title:'驗收',courts:5,roster:Array.from({length:count},(_,i)=>({rid:i,status:'going',gender:'male',nickname:'道友'+i})),signupDeadline:'2099-12-21T00:00',cancellationDeadline:'2099-12-20T23:00'},members:[],venues:[],isAdmin,
      setModal:m=>opened=m};
    const nodes=flatten(ctx.EventDetail(p));
    const times=nodes.filter(n=>n.tag==='time').map(n=>n.props.dateTime);
    assert.deepEqual(times,['2099-12-21T00:00','2099-12-20T23:00']);
    const text=nodes.flatMap(n=>n.children??[]).filter(n=>typeof n==='string');
    assert.ok(text.includes(count+' / 35'));assert.ok(text.includes('觀望 0'));assert.ok(text.includes('候補 0'));
    assert.equal(text.some(t=>t.includes('請改列候補或加開場地')),count>35);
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
