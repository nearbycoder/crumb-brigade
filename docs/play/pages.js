import {branch,node,dish,rank} from './schema.js'
import {chapters,courses,crew,story,secondLines,rallyTricks,finale,remixes,clockTime,short} from './tale.js'
import {cues} from './captions.js'
import {serialize} from './save.js'

const money=n=>n.toLocaleString('en-US')
const image=(src,cls='')=>`<img class="${cls}" src="../assets/art/${src}.webp" alt="">`
const button=(action,content,cls='',attrs='')=>`<button type="button" data-go="${action}" class="${cls}" ${attrs}>${content}</button>`
const cost=n=>`<span class="cost">${image('crumbs')}${money(n)}<span class="sr-only"> crumbs</span></span>`
const pinch=n=>`<span class="cost">${image('spice')}${money(n)}<span class="sr-only"> spice</span></span>`
const pair=(label,value)=>`<div class="pair"><span>${label}</span><strong>${value}</strong></div>`
const pageLink=(id,src,text)=>button('open:'+id,image(src)+text,'jump')
const books=['book','kitchen','party','map']
const entryNames={book:'Recipes',kitchen:'Kitchen',party:'Brigade',map:'Journey',pause:'Intermission',help:'How to play',options:'Settings',data:'Save & restore',credits:'Credits',post:'Second helpings',story:'Story',welcome:'Welcome back',ending:'One more plate',remixEnd:'Service complete',check:'Are you sure?',conflict:'Another table',offline:'Back at the table'}
const lanes=['Top','Middle','Bottom']
const attributes=[['Parry power',''],['Crew power',''],['Max hearts',''],['Max shield',''],['Catch',' ms',20],['Perfect',' ms',20],['Yield','%'],['Crew turn',' ms',20],['Bounty',''],['Offline','/min'],['Offline cap',' min',1/60],['Recruits','']]
const previewStat={0:0,2:4,5:0,40:3,41:2,43:3,46:11,50:6,54:9,55:6,56:10,59:9,70:1,71:7,75:1,79:7}
const rankStat=[0,1,2,6,7,11]
function comparison(sim,stat,value){
  const [name,unit,mult=1]=attributes[stat],now=sim.stat(stat)
  return name+' '+Math.round(now*mult)+(now!==value?' → '+Math.round(value*mult):'')+unit
}
const compact=n=>n<10000?money(n):short(n)
const chooses=(a,b)=>a===b?'selected':''
const rules=[
  ['Hold to parry','Keep Space, the Parry button or controller A held down. You’ll catch ordinary hits in your lane. Tap later for perfect hits.'],
  ['Aim for the gold ring','Move to the lit lane. Press as the bite touches the ring. The green cue means you can catch it. Gold in the center means perfect.'],
  ['Swap lanes','Tap anywhere in a lane to move. Tap again in time to parry, or use the arrow buttons. W / S, ↑ / ↓ and the D-pad work too.'],
  ['Build rally','Parry, finish foes and let your companions strike. At 100%, ring the bell for a burst. From course 2, you can use R or controller X.'],
  ['Read the warning','A red trail signals a special attack. Parry it or ring a full bell to interrupt, then hit for 40% more while the foe is exposed.'],
  ['A quick breather','If you run out of hearts, the party patches you up in 2.7 seconds. You keep your crumbs and the rival stays hurt.'],
  ['Cook & experiment','Recipes cost crumbs. Cook dishes in Kitchen with spice from wins. Serve them as often as you like. Tap a crew portrait to position them.'],
  ['Take a break','Crew fight automatically. Buy Watch Duty and Lane Scout to handle ordinary parries and movement. Pause stops combat. Hidden tabs earn capped crumbs.'],
]
export class Pages {
  constructor(game){
    this.game=game
    this.sim=game.sim
    this.s=this.sim.state
    this.audio=game.audio
    this.el=document.querySelector('#panel')
    this.kind=''
    this.focus=''
    this.path=0
    this.choice=0
    this.dish=1
    this.member=1
    this.slot=0
    this.preset=0
    this.finalPage=0
    this.mode='tree'
    this.batch=1
    this.ask=null
    this.tab=0
    this.tip=''
    this.el.addEventListener('cancel',e=>{e.preventDefault();this.back()})
    this.el.addEventListener('click',e=>{
      const target=e.target.closest('[data-go]')
      if(!target)return
      this.audio.unlock()
      this.go(target.dataset.go)
    })
    this.el.addEventListener('input',e=>{
      const key=e.target.dataset.volume
      if(!key)return
      this.game.settings[key]=Number(e.target.value)
      this.audio.apply(true)
      e.target.closest('label').querySelector('output').textContent=e.target.value+'%'
    })
    this.el.addEventListener('change',e=>{
      if(e.target.dataset.choose==='branch')this.pickBranch(Number(e.target.value))
    })
    document.querySelector('#import').addEventListener('change',e=>this.importFile(e.target))
  }
  get camp(){return books.includes(this.kind)}
  get paused(){return !!this.kind&&(!this.camp||!this.s.allies||this.s.stage>=20||!!this.s.waiting)}
  open(kind,keep=false){
    const before=this.kind
    if(!before){this.homeFocus=document.activeElement;this.game.release()}
    if(this.camp&&!books.includes(kind))this.lastCamp=this.kind
    if(!keep){
      this.tip=''
      if(kind==='book'){
        this.mode='tree'
        if(!this.s.levels[0]&&(this.s.farthest===0||this.s.crumbs<this.sim.cost(60)))this.setChoice(0)
        else if(!this.s.levels[60]&&this.s.farthest>0)this.setChoice(60)
        else if(this.s.levels[this.choice])this.selectNext()
      }
      if(kind==='kitchen'&&!this.s.crafted[this.dish-1]){
        const i=dish.findIndex((_,i)=>!this.s.crafted[i]&&this.sim.recipe(i+1,1)<=this.s.farthest)
        if(i>=0)this.dish=i+1
      }
      if(kind==='party'&&this.member>this.s.allies)this.member=1
      if(kind==='ending')this.finalPage=0
    }
    this.kind=kind
    this.audio.hush()
    if(!['welcome','offline','conflict'].includes(kind))this.audio.fx('rustle',.44,.9)
    this.render()
    if(kind==='story'){
      const cue=story[this.s.waiting]?.[4]
      if(cue)this.audio.say(cue,true,secondLines[this.s.waiting])
      if(this.s.waiting===19)this.audio.fx('slam',.65,.81)
    }
    if(kind==='ending')this.audio.say('pip7',true)
    this.game.tune()
  }
  back(){
    const s=this.s
    if(!this.kind)return
    if(this.kind==='check'){this.go('cancel');return}
    if(['story','ending','remixEnd','welcome','offline','conflict'].includes(this.kind)){this.el.querySelector('[data-primary]')?.focus();return}
    if(this.kind==='post'){this.el.querySelector('[data-go="open:credits"]')?.focus();return}
    if(['options','data','help','credits'].includes(this.kind)){this.open(s.waiting===22?'post':'pause');return}
    this.close()
  }
  close(){
    this.el.close()
    this.el.innerHTML=''
    this.kind=''
    this.tip=''
    this.audio.hush()
    this.game.release()
    this.game.tune()
    this.game.persist()
    if(this.homeFocus?.isConnected&&this.homeFocus!==document.body)this.homeFocus.focus({preventScroll:true})
    this.game.follow()
  }
  follow(){
    const w=this.s.waiting
    if(this.kind||!w)return
    this.open(w===21?'ending':w===22?'post':w===23?'remixEnd':'story')
  }
  frame(body,title=entryNames[this.kind]){
    const s=this.s
    const heading=this.camp?`<nav class="tabs" aria-label="Camp">${[['book','book','Recipes'],['kitchen','pot','Kitchen'],['party','recruit','Brigade'],['map','map','Journey']].map(([key,src,label])=>button('open:'+key,image(src)+label,key===this.kind?'on':'',key===this.kind?'aria-current="page"':'')).join('')}</nav>`:''
    const noExit=['story','ending','post','remixEnd','welcome','offline','conflict'].includes(this.kind)
    const account=this.camp?`<aside class="funds"><span class="cost">${image('crumbs')}<b data-wallet>${money(s.crumbs)}</b><span class="sr-only"> crumbs</span></span><span class="cost">${image('spice')}<b data-spice>${money(s.spice)}</b><span class="sr-only"> spice</span></span></aside>`:''
    const status=`<p id="pageTip" role="status" ${this.tip?'':'hidden'}>${this.tip}</p><p id="pageVoice" role="status" hidden></p>`
    return `<div class="binding"><header class="bookHead"><h1 id="dialogTitle">${title}</h1>${account}${noExit?'':button('back','×','close','aria-label="Back"')}</header>
    ${heading}<div class="paper" tabindex="-1">${body}</div>
    ${this.camp?`<footer class="bookFoot"><div class="notice"><span id="liveCamp">${this.campText()}</span>${status}</div>${button('back',this.backLabel(),'return')}</footer>`:status}</div>`
  }
  backLabel(){return this.s.waiting===22?'Back to remixes':this.s.waiting?'Read story':'Back to table'}
  campText(){
    if(this.s.waiting===22)return 'Your kitchen is yours to keep.'
    if(this.s.waiting)return 'The story is waiting.'
    return this.paused?'Battle paused':'Your brigade is fighting.'
  }
  render(target='',same=false){
    const prev=this.el.querySelector('.paper')?.scrollTop||0
    const before=this.el.querySelector('.reading')?.scrollTop||0
    const page=this[this.kind]()
    this.el.className=this.kind+(this.camp?' camp':'')
    this.el.innerHTML=page
    if(!this.el.open)this.el.showModal()
    const main=this.el.querySelector('.paper')
    if(same&&main)main.scrollTop=prev
    if(same&&this.el.querySelector('.reading'))this.el.querySelector('.reading').scrollTop=before
    const next=(target&&this.el.querySelector('[data-go="'+target+'"]'))||this.el.querySelector('[data-primary]:not(:disabled)')||this.el.querySelector('button:not(:disabled)')
    if(next){
      next.focus({preventScroll:true})
      if(this.game.mode==='pad')next.classList.add('padFocus')
      if(same || target){
        next.scrollIntoView({block:'nearest',inline:'nearest'})
      }
    }
    const chosen=this.el.querySelector('.tree .chosen,.foods .chosen')
    const scroll=chosen?.closest('.treeScroller,.foods')
    if(scroll&&scroll.scrollHeight>scroll.clientHeight)scroll.scrollTop+=chosen.getBoundingClientRect().top-scroll.getBoundingClientRect().top-(scroll.clientHeight-chosen.offsetHeight)/2
    if(this.tip)this.note(this.tip)
    this.lastMoney=-1
    this.live()
    this.voice(this.game.cue)
  }
  voice(cue){
    const el=this.el.querySelector('#pageVoice')
    if(!el||this.kind==='story'||this.kind==='ending')return
    el.hidden=!cue
    if(cue)el.textContent=cue.name+' · '+cue.text
  }
  live(){
    if(!this.camp)return
    const s=this.s
    const state=[s.crumbs,s.spice,s.waiting,s.farthest,s.allies].join()
    if(this.lastMoney===state)return
    if(this.atCourse!==s.farthest && this.lastMoney!==-1){
      this.atCourse=s.farthest
      this.render(document.activeElement?.dataset.go||'',true)
      return
    }
    this.atCourse=s.farthest
    this.lastMoney=state
    for(const [key,n] of [['wallet',s.crumbs],['spice',s.spice]]){
      const e=this.el.querySelector('[data-'+key+']')
      e.textContent=compact(n);e.title=money(n)
    }
    this.el.querySelector('#liveCamp').textContent=this.campText()
    this.el.querySelector('.return').textContent=this.backLabel()
    for(const e of this.el.querySelectorAll('[data-node]')){
      const i=Number(e.dataset.node),status=this.sim.offer(i)
      e.classList.toggle('can',status===0)
      e.classList.toggle('faded',status===2||status===3)
    }
    for(const e of this.el.querySelectorAll('[data-rank]')){
      const id=Number(e.dataset.rank),{qty,price,label,diff}=this.quote(id)
      if(qty!==Number(e.dataset.qty)){
        e.dataset.qty=qty;e.innerHTML=label+'<span class="sr-only"> for '+rank[id][0]+'</span>'
        e.closest('.item').querySelector('.impact').textContent=diff
      }
      e.disabled=s.crumbs<price
    }
    for(const e of this.el.querySelectorAll('[data-salt]'))e.disabled=s.spice<Number(e.dataset.salt)
    const req=this.el.querySelector('#need')
    if(req)req.textContent=this.requirement(this.choice)
    const buy=this.el.querySelector('[data-go="buy"]')
    if(buy)buy.disabled=this.sim.offer(this.choice)!==0
    const preview=this.el.querySelector('.preview')
    if(preview)preview.textContent=this.preview()
  }
  note(value){
    this.tip=value
    const p=this.el.querySelector('#pageTip')
    if(p){p.textContent=value;p.hidden=!value}
    clearTimeout(this.noteTimeout)
    this.noteTimeout=setTimeout(()=>{if(p)p.hidden=true;this.tip=''},2600)
  }
  setChoice(id){this.choice=id;this.path=Math.floor(id/10)}
  pickBranch(index){
    const base=(index+9)%9*10
    let n=node.slice(base,base+10).findIndex((_,j)=>[0,4].includes(this.sim.offer(base+j)))
    if(n<0)n=node.slice(base,base+10).findIndex((_,j)=>!this.s.levels[base+j])
    this.setChoice(base+Math.max(0,n))
    this.render('node:'+this.choice)
  }
  selectNext(manual=false){
    const order=[0,60,61,10,20,21,30,31,40,42,50,70,80,63,65,1,2,3,4,5,6,7,8,9]
    const list=[...new Set([...order,...node.map((_,i)=>i)])]
    const options=list.filter(i=>!this.s.levels[i])
    if(!options.length){
      if(manual){
        this.mode='ranks'
        this.tip=this.s.ranks.every(q=>q===40)?'Every recipe and training rank mastered!':'All recipes learned. Try training next.'
      }
      return
    }
    const next=manual&&options.length>1?options.filter(i=>i!==this.choice):options
    const best=next.find(i=>this.sim.offer(i)===0)??next.find(i=>this.sim.offer(i)===4)
      ??next.filter(i=>this.sim.offer(i)===2).sort((a,b)=>this.sim.need(a)-this.sim.need(b))[0]??options[0]
    if(manual&&best===this.choice)this.tip=this.requirement(best)
    this.setChoice(best)
  }
  requirement(id){
    const sim=this.sim,code=sim.offer(id),p=sim.parent(id)
    if(code===1)return '✓ In the recipe book'
    if(code===2)return 'Reach course '+(sim.need(id)+1)+' · '+courses[sim.need(id)]
    if(code===3)return 'Learn '+node[p][0]+(id%10===9?' or '+node[p+1][0]:'')+' first'
    if(code===4)return money(sim.cost(id)-this.s.crumbs)+' more crumbs needed'
    return 'Ready to learn'
  }
  preview(){
    const stat=previewStat[this.choice]
    if(stat===undefined)return ''
    return comparison(this.sim,stat,this.sim.call('preview',this.choice,stat))
  }
  book(){
    const id=this.choice,k=this.path,s=this.s,sim=this.sim
    const [title,icon,flavor]=branch[k]
    const learned=s.levels.reduce((a,b)=>a+b,0)
    const heading=`<div class="miniTabs">${button('mode:0','Skill tree',this.mode==='tree'?'selected':'')}${button('mode:1','Training',this.mode==='ranks'?'selected':'')}<small>${learned} / 90 learned</small></div>`
    if(this.mode==='ranks')return this.frame(heading+this.ranks())
    const chips=node.slice(k*10,k*10+10).map(([name],j)=>{
      const n=k*10+j,owned=s.levels[n]
      const label=owned?'<span class="tick">✓</span>':cost(sim.cost(n))
      return button('node:'+n,`<b>${name}</b>${label}`,'skill '+(id===n?'chosen ':'')+(owned?'known':''),'data-node="'+n+'" aria-pressed="'+(id===n)+'"')
    })
    const tree=`<div class="fields"><div class="chooseBranch">
      ${button('branch:'+(k+8)%9,'‹','nudge','aria-label="Previous branch"')}
      <select data-choose="branch" aria-label="Recipe branch">${branch.map(([name],j)=>`<option value="${j}" ${chooses(k,j)}>${name} · ${s.levels.slice(j*10,j*10+10).reduce((a,b)=>a+b,0)}/10</option>`).join('')}</select>
      ${button('branch:'+(k+1)%9,'›','nudge','aria-label="Next branch"')}
    </div><div class="treeScroller"><div class="tree">${chips.join('')}</div></div></div>`
    const detail=`<div class="detail"><div class="emblem">${image(icon)}</div><small class="eyebrow">${title} · ${id%10+1} of 10</small>
      <h2>${node[id][0]}</h2><p>${node[id][1]}</p><strong class="preview">${this.preview()}</strong><div id="need">${this.requirement(id)}</div>
      ${s.levels[id]?button('suggest',learned===90?'View training':'Find next upgrade','primary','data-primary'):button('buy','Learn '+cost(sim.cost(id)),'primary','data-primary '+(sim.offer(id)===0?'':'disabled'))}
      <div class="below">${s.levels[id]?'':button('suggest','Next goal','under')}${button('refund:'+k,'Refund branch','under',sim.call('refund',k)?'':'disabled')}</div><small class="flavor">${flavor}</small></div>`
    return this.frame(heading+'<div class="spread">'+tree+detail+'</div>')
  }
  quote(id){
    const get=field=>this.sim.call('quote',id,this.batch,field)
    const qty=get(1),price=get(0)
    return {qty,price,label:'+'+qty+' '+cost(price),diff:comparison(this.sim,rankStat[id],get(2))}
  }
  ranks(){
    const s=this.s,sim=this.sim
    return `<p class="intro">${s.farthest?'Repeatable training · Up to 40 ranks each.':'Finish the first course to train your brigade.'}</p>
    <div class="lanePick quantities">${[1,5,40].map(q=>button('batch:'+q,q===40?'Max affordable':'+'+q,this.batch===q?'selected':'','aria-pressed="'+(this.batch===q)+'"')).join('')}</div>
    <div class="ledger training">${rank.map(([name,icon,effect],i)=>{
      const {qty,price,label,diff}=this.quote(i)
      return `<div class="item">${image(icon)}<div><h3>${name} · ${s.ranks[i]}</h3><p>${effect}<br><b class="impact">${s.farthest?diff:''}</b></p></div>
        ${qty?button('rank:'+i,label+'<span class="sr-only"> for '+name+'</span>','pay','data-rank="'+i+'" data-qty="'+qty+'" '+(price>s.crumbs?'disabled ':'')+(i===0?'data-primary':'')):'<b>'+(s.farthest?'Max':'Locked')+'</b>'}</div>`
    }).join('')}</div><div class="below">${button('refund:9','Refund all training','under',sim.call('refund',9)?'':'disabled')}</div>`
  }
  kitchen(){
    const s=this.s,sim=this.sim,id=this.dish
    const plate=i=>i?dish[i-1][0]:'Empty'
    const row=(label,n)=>`<span><small>${label}</small><b>${plate(n)}</b></span>`
    const menu=dish.map(([name,icon],j)=>{
      const i=j+1
      const label=s.crafted[j]?(s.meal===i?'Main':s.side===i?'Side':'Cooked'):sim.recipe(i,1)>s.farthest?'Course '+(sim.recipe(i,1)+1):pinch(sim.recipe(i))
      return button('dish:'+i,image(icon)+'<b>'+name+'</b><span>'+label+'</span>','line '+(i===id?'chosen':''),'aria-pressed="'+(i===id)+'"')
    }).join('')
    let options=''
    if(s.crafted[id-1]){
      options=button('serve:0',s.meal===id?'Clear main':'Serve as main','primary','data-primary')
      if(s.farthest>=10)options+=button('serve:1',s.side===id?'Clear side':'Serve as side','alternate')
    }else if(sim.recipe(id,1)>s.farthest){
      options=`<b>Reach course ${sim.recipe(id,1)+1} to cook</b>`
    }else options=button('cook','Cook for '+pinch(sim.recipe(id)),'primary','data-salt="'+sim.recipe(id)+'" data-primary')
    return this.frame(`<div class="plates">${row('Main',s.meal)}${s.farthest>=10?row('Side',s.side):'<span><small>Side</small><b>Opens at course 11</b></span>'}</div>
      <div class="spread"><div class="fields foods">${menu}</div>
      <div class="detail"><div class="emblem">${image(dish[id-1][1])}</div><small class="eyebrow">Recipe ${id} of 8</small>
        <h2>${dish[id-1][0]}</h2><p>${dish[id-1][2]}</p><div class="actions">${options}</div>
        <small>Every third victory drops spice. Cook a dish once, then serve it for free.</small></div></div>`)
  }
  loadout(){
    const set=this.s.presets.slice(this.preset*6,this.preset*6+6)
    if(!set[0])return '<p>Save the current formation, dishes and watch orders here.</p>'
    const team=Array.from(set.slice(0,3),id=>id>this.s.allies?'Open':crew[id][0])
    const plates=Array.from(set.slice(3,5),id=>id?dish[id-1][0]:'Empty')
    const orders=['Parry','Move','Rally'].filter((_,i)=>set[5]&(1<<i)&&this.s.levels[[60,61,65][i]])
    return `<p class="stored" aria-live="polite"><b>Top to bottom</b> · ${team.join(' / ')}<br>
      <b>Menu</b> · ${plates.join(' / ')}<br><b>Auto</b> · ${orders.join(', ')||'Off'}</p>`
  }
  party(){
    const s=this.s,n=this.member
    if(s.allies===0)return this.frame(`<div class="single">${image('pip','heroIcon')}<h2>Just Rusk, for now</h2><p>Your first crewmate is waiting at the end of this course. Parry eight peas to reach the butter knife.</p>${button('voice:pip0','Hear Rusk','under')}${button('back','Find the captain','primary','data-primary')}</div>`)
    const lead=this.sim.stat(20)
    const positions=Array.from(s.team).map((member,i)=>{
      const locked=member>s.allies
      return button('member:'+member,`<small>${lanes[i]}</small>${image(locked?'recruit':crew[member][1])}<b>${locked?'Course '+[0,2,4,7][member]:crew[member][0]}</b>`,'member '+(member===n?'chosen':''),locked?'disabled':'aria-pressed="'+(member===n)+'"')
    }).join('')
    const power=this.sim.stat(1)
    const toggles=[['Watch Duty',60,s.auto_guard],['Lane Scout',61,s.auto_lane],['Dinner Gong',65,s.auto_burst]].map(([name,id,on],i)=>
      s.levels[id]?button('auto:'+i,'<span>'+name+'</span><b>'+(on?'On':'Off')+'</b>','order '+(on?'on':''),'aria-pressed="'+!!on+'"'):button('unlock:'+id,'<span>'+name+'</span><b>Learn ›</b>','order')).join('')
    return this.frame(`<div class="spread crew"><div class="fields">
      <h2>Formation</h2><p>${this.sim.stat(21)?'Bottom to top':'Top to bottom'} · ${power} power · +50% in the target lane.</p>
      <div class="roster">${positions}</div>
      <p>${crew[n][2]}</p>
      <div class="lanePick">${lanes.map((lane,i)=>button('move:'+i,lane,i===s.team.indexOf(n)?'selected':'','aria-pressed="'+(i===s.team.indexOf(n))+'"')).join('')}</div>
      <div class="trick"><b>${lead?crew[lead][0]+' leads · ':''}${rallyTricks[lead][0]}</b><p>${rallyTricks[lead][1]}</p></div>
      ${button('voice:'+crew[n][1]+'0','Hear '+crew[n][0],'under')}
    </div><div class="detail">
      <h2>Orders</h2>${toggles}
      <h3>Loadouts</h3>
      <div class="lanePick">${[0,1,2].map(i=>button('preset:'+i,'Set '+(i+1)+(s.presets[i*6]?' ✓':''),this.preset===i?'selected':'','aria-pressed="'+(this.preset===i)+'"')).join('')}</div>
      ${this.loadout()}
      <div class="actions">${button('record',s.presets[this.preset*6]?'Replace set':'Save set','primary')}${button('equip','Equip','alternate',s.presets[this.preset*6]?'':'disabled')}</div>
    </div></div>`)
  }
  map(){
    const s=this.s,stage=Math.min(20,s.stage)
    const goal=s.waiting===22?'Try a harder menu':stage===20?'Carry the plate to Bea':(stage%5===4?'Interrupt the boss':'Reach '+courses[stage+1])
    return this.frame(`<div class="spread journey"><div class="fields">
      ${chapters.map(([roman,title,bg,goal],j)=>{
        const locked=s.farthest<j*5,current=s.chapter===j
        return `<div class="chapter ${current?'here':''} ${locked?'closed':''}">
         ${image('map-'+bg)}<span><small>Chapter ${roman} · ${locked?'Locked':current?'Here':'Cleared'}</small>
         <h3>${locked&&j===4?'A secret course':title}</h3>
         ${current?'<p>'+goal+'</p>':''}</span></div>`
      }).join('')}
    </div><div class="detail">
      <div class="emblem">${image('map')}</div>
      <small class="eyebrow">${s.remix?remixes[s.remix][0]:'Course '+(stage+1)+' of 21'}</small>
      <h2>${s.waiting===22?'Dinner served':courses[stage]}</h2>
      <p>${goal}</p>
      <div class="stats">${pair('Best streak',s.best)}${pair('Perfect parries',s.perfects)}${pair('Combos',s.links)}${pair('Interrupts',s.interrupts)}${pair('Time at the table',clockTime(s.played/50))}</div>
      ${s.ended?button('remixes','Remix menus','primary'):button('back','Onward','primary','data-primary')}
    </div></div>`)
  }
  pause(){
    const s=this.s
    return this.frame(`<div class="single pauseMenu">${image('crest','wordmark')}
      <p>${courses[Math.min(s.stage,20)]} · <span id="saveLabel">${this.game.saved?'Saved locally':'Local save unavailable'}</span></p>
      ${button('back','Resume','primary large','data-primary')}
      <div class="links">${pageLink('options','bell','Settings')}${pageLink('help','map','How to play')}${pageLink('data','book','Save & restore')}${pageLink('credits','recruit','Credits')}</div>
      <div class="below">${button('reset','New journey','under')}<a href="../">Main menu</a></div></div>`)
  }
  options(){
    const p=this.game.settings,s=this.s
    const toggle=(id,name,active)=>button(id,'<span>'+name+'</span><b>'+(active?'On':'Off')+'</b>','order '+(active?'on':''),'aria-pressed="'+!!active+'"')
    const sliders=[['music','Music'],['sfx','Effects'],['speech','Speech']].map(([id,name])=>
      `<label class="slider">${name}<input type="range" min="0" max="100" step="5" value="${p[id]}" data-volume="${id}" aria-label="${name} volume"><output>${p[id]}%</output></label>`).join('')
    return this.frame(`<div class="spread"><div class="fields prefs">
      <h2>Sound</h2>${toggle('setting:master','All sound',p.master)}${sliders}
      ${toggle('setting:captions','Voice captions',p.captions)}${button('voice:pip1','Play a voice sample','under')}
    </div><div class="detail prefs"><h2>Assists</h2>
      ${toggle('simopt:3','Wider timing',s.assist)}${toggle('simopt:4','Half speed',s.careful)}${toggle('simopt:5','Follow the lane',s.guide)}
      ${toggle('setting:quiet','Reduced motion',p.quiet)}${toggle('setting:flashes','Lightning flashes',p.flashes)}
      ${toggle('setting:contrast','Stronger cues',p.contrast)}
      <small>Use any assist, any time. All rewards stay the same.</small>
    </div></div>${button('back','Done','primary centered','data-primary')}`)
  }
  help(){
    return this.frame(`<div class="reading instructions">${rules.map(([h,p])=>'<h3>'+h+'</h3><p>'+p+'</p>').join('')}
      <h3>Keyboard</h3><p>Space parries. W / S or ↑ / ↓ move. R rings the bell. B recipes, K kitchen, T brigade, M journey, V sound, Esc pause or back. Tab or arrows focus menu items. Enter selects.</p>
      <h3>Controller</h3><p>A parries or selects. D-pad or left stick moves and navigates. X rings or learns a recipe. Y opens recipes. Left and right shoulders open Brigade and Kitchen, then switch camp pages. View opens Journey. Triggers cycle focus. Right stick scrolls. Start pauses. B goes back. Disconnecting pauses battle.</p>
      <h3>One hand</h3><p>Turn on Follow the lane under Settings. Then press one button for each parry, or hold it for ordinary catches. Try Half speed or Wider timing too.</p>
      ${button('back','Got it','primary centered')}</div>`)
  }
  data(){
    return this.frame(`<div class="single dataTools">${image('book','heroIcon')}
      <h2>Your own copy</h2><p>Progress saves on this device. Export a copy before clearing site data. Import restores a journey without backdating offline rewards.</p>
      <div class="actions">${button('export','Export save','primary','data-primary')}${button('import','Import save','alternate')}</div>
      ${this.game.notebook.undoAvailable()?button('restore','Undo last restart or import','under'):''}
      <p>After a minute away, collect ${money(this.sim.stat(9))} crumbs per minute for up to ${this.sim.stat(10)/60} minutes. The story waits for you.</p>
      ${button('reset','Start a new journey','under red')}</div>`)
  }
  credits(){
    return this.frame(`<div class="single creditsPage">${image('crest','wordmark')}
      <h2>At the table</h2>
      <p>Created by NearbyCoder with OpenAI Codex.<br>Original story, game design and production for this table.</p>
      <p>With Rusk, Captain Pat, Bramble, Seer Pepper, the Silver Cloche, and Bea the baker.</p>
      <p><b>Music</b> · “The Crumb Run”, “Dinner at Daggers Drawn” and “Room at the Table”</p>
      <p>Illustrations with ImageGen. Original score, voices and effects with Sound. Hand-rigged characters and procedural effects. Simulation in Blood.</p>
      <p>Type by the Fraunces and Nunito projects and Astigmatic. Code under MIT. See the source for media licenses.</p>
      <div class="below"><a href="https://github.com/nearbycoder/crumb-brigade" target="_blank" rel="noopener">Source & credits</a>
      <a href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener">Buy me a coffee</a></div>
      ${button('back',this.s.waiting===22?'Explore remixes':'Back','primary','data-primary')}</div>`)
  }
  story(){
    const [pic,title,text,cta,id,tip]=story[this.s.waiting]
    const next=secondLines[this.s.waiting]
    const line=id?cues[id][1]+(next?' '+cues[next][1]:''):''
    return this.frame(`<div class="storyBody"><div class="stageArt" style="--scene:url(../assets/art/${chapters[this.s.chapter][2]}.webp)">${image(pic)}</div>
      <div class="prose"><small class="eyebrow">Chapter ${chapters[this.s.chapter][0]} · ${chapters[this.s.chapter][1]}</small>
      <h2>${title}</h2><p>${text}</p>${id?'<blockquote>“'+line+'”</blockquote>':''}
      <p class="hint">${tip}</p>${button('continue',cta,'primary','data-primary')}
      </div></div>`,'A note from the table')
  }
  ending(){
    const [title,text]=finale[this.finalPage]
    return this.frame(`<div class="endingImage">${image('home')}</div><div class="single epilogue"><h2>${title}</h2>
      <p>${text}</p>${this.finalPage===0?'<blockquote>“There’s always room for one more.”</blockquote>':''}
      ${button('nextPage',this.finalPage===2?'Roll credits':'Turn the page','primary','data-primary')}</div>`,'The last course')
  }
  post(){
    const s=this.s
    return this.frame(`<div class="single chooseRemix"><h2>Supper is served</h2><p>Carry your whole pantry into another menu. Each new remix medal adds 5% base power for Rusk and the crew.</p>
      <div class="remixList">${remixes.map(([title,info],j)=>button('remix:'+j,image(['book','pepper','jam','bell'][j])+`<span><h3>${title}</h3><small>${info}${j?' Win '+money(j*12000)+' crumbs.':''}</small></span><b>${j&&s.trophies[j-1]?'★ '+s.trophies[j-1]:'›'}</b>`,'remixChoice',j===1?'data-primary':'')).join('')}</div>
      <div class="below">${button('open:book','Recipes','under')}${button('open:kitchen','Kitchen','under')}${button('open:party','Brigade','under')}${button('open:credits','Credits','under')}${button('open:data','Saves','under')}${button('open:options','Settings','under')}</div>
      <a href="../">Main menu</a></div>`)
  }
  remixEnd(){
    return this.frame(`<div class="single">${image('plate','heroIcon')}<h2>${remixes[this.s.remix][0]}</h2>
      <p>Another warm plate, delivered. Bea sends you home with ${money(this.s.remix*12000)} crumbs and 50 spice.</p>
      <p>${this.s.souvenir} of 3 medals · +${5*this.s.souvenir}% base power</p>${button('continue','Back to the menus','primary','data-primary')}</div>`)
  }
  welcome(){
    const s=this.s
    return this.frame(`<div class="single">${image('pip','heroIcon')}<h2>${s.waiting===22?'Back for seconds?':courses[Math.min(s.stage,20)]}</h2>
      <p>${this.game.notebook.recovered?'The latest save was unreadable. Your last good backup is ready. ':' '}${s.wins} victories · ${money(s.crumbs)} crumbs</p>
      ${this.recap()}${button('resume','Resume journey','primary large','data-primary')}
      <div class="below">${button('reset','New journey','under')}${button('import','Import save','under')}</div></div>`)
  }
  offline(){
    return this.frame(`<div class="single">${image('crumbs','heroIcon')}<h2>The crew swept up</h2>${this.recap()}
      ${button('resume','Back to the table','primary','data-primary')}</div>`)
  }
  recap(){
    const r=this.game.recap
    return r?`<div class="recap"><b>+${money(r.amount)} crumbs${r.spice?' · +'+r.spice+' spice':''}</b>
      <p>${clockTime(r.elapsed)} away · ${clockTime(r.seconds)} credited at ${r.rate}/min. The cap is ${r.cap/60} minutes. No story skipped.</p></div>`:''
  }
  conflict(){
    return this.frame(`<div class="single">${image('book','heroIcon')}<h2>Another tab saved</h2><p>Combat has stopped so this tab won’t overwrite the newer journey. Export this copy first if you’d like to keep both.</p>
      ${button('reload','Load the saved journey','primary','data-primary')}${button('export','Export this copy','under')}</div>`)
  }
  check(){
    return this.frame(`<div class="single">${image('book','heroIcon')}<h2>${this.ask.title}</h2><p>${this.ask.text}</p>
      <div class="actions">${button('cancel','Cancel','alternate','data-primary')}${button('confirm',this.ask.label,'primary')}</div></div>`)
  }
  confirm(title,text,label,yes){
    this.ask={title,text,label,yes,origin:this.kind}
    this.open('check')
  }
  afterRestore(){
    this.game.recap=null
    this.game.scene.clear()
    this.game.scene.resize()
    this.game.release()
    this.game.dirty=true
    this.game.refresh()
    this.close()
    this.game.toast(this.game.saved?'Journey saved on this device.':'Local save unavailable. Export a copy before you leave.')
  }
  async importFile(input){
    const file=input.files[0];input.value=''
    if(!file)return
    if(file.size>32768){this.note('This file is too large to be a Crumb Brigade save.');return}
    try{
      const text=await file.text()
      this.confirm('Import this journey?','Your current journey will be kept as a recovery point. Only an intact Crumb Brigade save can be imported.','Import',()=>{
        if(this.game.notebook.replace(text))this.afterRestore()
        else{this.open(this.ask.origin);this.note('Invalid or damaged save. Your journey is unchanged.')}
      })
    }catch{this.note('Couldn’t read that file. Your journey is unchanged.')}
  }
  go(key){
    const [cmd,arg]=key.split(':'),n=Number(arg)
    const s=this.s,sim=this.sim,g=this.game,book=g.notebook
    let focus=key
    this.tip=''
    if(!['voice','continue','nextPage','back','open'].includes(cmd))this.audio.fx('knock',.29,1.27)
    switch(cmd){
      case 'back':this.back();return
      case 'open':this.open(arg);return
      case 'mode':this.mode=n?'ranks':'tree';break
      case 'branch':this.pickBranch(n);return
      case 'node':this.setChoice(n);break
      case 'unlock':this.setChoice(n);this.mode='tree';this.open('book',true);return
      case 'suggest':this.selectNext(true);focus=this.mode==='ranks'?'mode:1':'node:'+this.choice;break
      case 'buy':{
        const id=this.choice
        if(sim.call('buy',id)){
          this.tip=node[id][0]+' learned!'
          const next=[id+1,id+2,id+3,id-1].find(x=>x>=this.path*10&&x<(this.path+1)*10&&[0,4].includes(sim.offer(x)))
          // Keep the receipt on this branch. "Next goal" can explicitly
          // take the player to another page when no sibling is reachable.
          if(next!==undefined)this.setChoice(next)
          focus='node:'+this.choice
        }
        break
      }
      case 'batch':this.batch=n;break
      case 'rank':if(sim.call('rank',n,this.batch))this.tip=rank[n][0]+' reached rank '+s.ranks[n];break
      case 'refund':{
        const name=n===9?'training':branch[n][0]
        this.confirm('Return '+name+'?',money(sim.call('refund',n))+' crumbs will come back to the purse. Your route, dishes and other recipes stay with you.','Refund',()=>{
          const paid=sim.call('respec',n)
          if(n<9)this.setChoice(n*10)
          this.open('book',true);this.note('Returned '+money(paid)+' crumbs.');g.process();g.persist()
        });return
      }
      case 'dish':this.dish=n;break
      case 'cook':if(sim.call('cook',this.dish)){this.tip=dish[this.dish-1][0]+' is ready!';focus='serve:0'}break
      case 'serve':{
        const current=n?s.side:s.meal
        if(sim.call('serve',current===this.dish?0:this.dish,n))this.tip=current===this.dish?'Place cleared.':'Dish served.'
        break
      }
      case 'member':this.member=n;break
      case 'move':if(sim.call('position',this.member,n))this.tip=crew[this.member][0]+' · '+lanes[n]+' lane';break
      case 'auto':sim.call('option',n,1-[s.auto_guard,s.auto_lane,s.auto_burst][n]);break
      case 'simopt':sim.call('option',n,1-[s.assist,s.careful,s.guide][n-3]);break
      case 'setting':g.settings[arg]=!g.settings[arg];g.apply();break
      case 'preset':this.preset=n;break
      case 'record':sim.call('preset',this.preset,1);this.tip='Saved set '+(this.preset+1);break
      case 'equip':sim.call('preset',this.preset,0);this.tip='Set '+(this.preset+1)+' equipped';break
      case 'voice':this.audio.say(arg,true);return
      case 'continue':sim.call('continue');this.close();return
      case 'resume':g.recap=null;this.close();return
      case 'nextPage':
        if(this.finalPage<2){this.audio.fx('rustle',.42);this.finalPage++;this.render();return}
        sim.call('continue');g.persist();this.open('credits');return
      case 'remix':if(sim.call('remix',n)){g.scene.clear();this.close()}return
      case 'remixes':
        if(s.waiting===22){this.close();return}
        this.confirm('End this run?','Return to the remix menu with the crumbs and recipes you’ve earned. This run’s position will reset.','Return',()=>{sim.call('remix',4);this.close()});return
      case 'reset':
        this.confirm('Start from the first pea?','Your current journey will be kept in Save & restore. The new table starts with no upgrades.','Start fresh',()=>{book.replace(null);this.afterRestore()});return
      case 'cancel':this.open(this.ask.origin,true);return
      case 'confirm':this.ask.yes();return
      case 'restore':
        this.confirm('Go back one journey?','Your current journey will take the place of the recovery point. You can undo this again.','Restore',()=>{
          if(book.restorePrevious())this.afterRestore()
          else{this.open('data');this.note('There is no intact recovery point.')}
        });return
      case 'export':{
        const url=URL.createObjectURL(new Blob([serialize(sim)],{type:'application/json'}))
        const a=document.createElement('a')
        a.download='crumb-brigade-'+new Date().toISOString().slice(0,10)+'.json'
        a.href=url;this.el.append(a);a.click();a.remove()
        setTimeout(()=>URL.revokeObjectURL(url),60000);return
      }
      case 'import':document.querySelector('#import').click();return
      case 'reload':location.reload();return
      default:return
    }
    g.dirty=true
    g.process()
    g.persist()
    this.render(focus,true)
  }
}
