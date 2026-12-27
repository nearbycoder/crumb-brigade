import {PI,TAU,lerp,clamp,images,sprite,backgrounds,performer,enemy,ellipse,star,glow,shadow,label} from './paint.js'
import {rallyTricks} from './tale.js'

const colors=['#f8bb44','#ffe96b','#fbd650','#fb4366','#8bf5ff','#ffcc59','#ffbd3e','#ff4668','#8af5ff','#76e7f9','#fff5b4','#ffc528','#ff8e38','#f7cc66']
const mix=(lo,hi)=>lo+(hi-lo)*Math.random()
const ease=x=>1-(1-x)**3
const decay=(v,dt,speed=3)=>Math.max(0,v-dt*speed)
export class Scene {
  constructor(canvas,sim,settings){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.sim=sim
    this.s=sim.state
    this.settings=settings
    this.royal=location.hash==='#royal-pea'
    this.clock=0
    this.resize()
    this.clear()
  }
  resize(){
    const b=this.canvas.getBoundingClientRect()
    this.w=Math.max(1,b.width)
    this.h=Math.max(1,b.height)
    this.ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3400000/(this.w*this.h)))
    this.canvas.width=Math.round(this.w*this.ratio)
    this.canvas.height=Math.round(this.h*this.ratio)
    const aspect=this.w/this.h
    this.small=aspect<1.01
    this.baseSize=Math.min(this.w*(this.small?.162:.112),this.h*.185)
    this.right=this.w*(this.small?.806:.79)
    // Leave room above Rusk for the whole plate, including its sparkling rim.
    // Reflow the lanes first, shrink the party only on very short displays.
    const header=Math.max(...Array.from(document.querySelectorAll('#hud .status,#hud .route'),
      el=>el.getBoundingClientRect().bottom))+10
    this.carryTop=Math.min(this.h*.61,Math.max(this.h*.554,header+this.baseSize*2.29))
    this.carrySize=clamp((this.carryTop-header)/2.29,this.baseSize*.75,this.baseSize)
    this.fx=[]
    this.bits=[]
  }
  clear(){
    this.fx=[];this.bits=[]
    this.lane=this.s.lane;this.kick=0;this.hurt=0;this.jolt=0
    this.swing=0;this.trail=0;this.shout=0;this.launch=0
    this.anim=[0,0,0,0]
    this.death=null;this.damageCount=0
    this.enemyLane=this.s.target
    this.bonus=0
    this.drift=0;this.dash=0
    this.plate=this.s.steps
    this.pulse=0
    this.chapter=this.s.chapter
    this.intro=0
  }
  get heroX(){return this.w*(this.small?(this.s.allies?.252:.214):.25)}
  get u(){return this.s.stage>=20?this.carrySize:this.baseSize*(!this.s.allies&&!this.small?1.075:1)}
  get range(){return this.u*(this.small?.428:.36)}
  get gate(){return this.w*(this.small?(this.s.allies?.478:.438):.406)}
  get crewX(){return this.heroX-this.u*(this.small?1.05:1.48)}
  // Separated into foreground and ground layers to keep the silhouettes clean.
  pointLane(clientY){
    const y=clientY-this.canvas.getBoundingClientRect().top
    return y<this.y(.5)?0:y<this.y(1.5)?1:2
  }
  pointX(){return lerp(this.gate-this.u*.055,this.right-this.u*.08,clamp(this.s.timer/this.s.period))}
  y(lane){return lerp(this.s.stage>=20?this.carryTop:this.h*.554,this.h*.883,lane*.5)}
  atFoe(){
    const s=this.s
    if(s.stage===0)return [this.pointX(),this.y(s.target)-this.range*.77]
    return [this.right,this.y(s.foe>=9?1.5:this.enemyLane)-this.u*(s.foe>=9?.82:.51)]
  }
  add(kind,x,y,life,extra={}){
    if(this.fx.length>70)this.fx.shift()
    // Stacked attacks share a target. Separate their labels into short,
    // legible rows, coalescing overflow from the fast late-game barracks.
    if(kind==='word'){
      const width=clamp(this.u*.259,17,34),line=width*1.16
      const nearby=this.fx.filter(f=>f.kind==='word'&&f.t<f.life*.85&&Math.abs(f.x-x)<(f.str.length+extra.str.length)*width*.29)
      const anchor=y
      for(let i=0;i<4;i++){
        const clash=nearby.some(f=>Math.abs(f.y-(this.settings.quiet?0:Math.sqrt(f.t/f.life)*this.u*.55)-y)<line)
        if(!clash)break
        y=anchor+line*[-1,1,-2,2][i]
      }
      if(extra.numeric&&nearby.length>=3){
        const last=nearby.findLast(f=>f.numeric)
        if(last){last.str=String(Number(last.str)+Number(extra.str));return}
      }
      y=clamp(y,this.h*.31+line,this.h-line)
    }
    this.fx.push({kind,x,y,life,t:0,...extra})
  }
  scatter(x,y,n,color='#ffc54a',crumbs=false){
    const q=this.settings.quiet
    n=q?Math.min(n,3):Math.min(n,this.small?18:35)
    const u=this.u
    for(let i=0;i<n && this.bits.length<(this.small?65:135);i++){
      const angle=mix(-PI-.2,.36),v=u*mix(.83,2.95)
      this.bits.push({x,y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-u*.45,rot:mix(0,TAU),speed:mix(-10,10),r:mix(.009,.043)*u,t:0,life:mix(.42,.99),color,crumbs,land:y+u*mix(.32,.83),seed:Math.random()})
    }
  }
  event(tag,a,b,d){
    const s=this.s,u=this.u
    const [x,y]=this.atFoe()
    const quiet=this.settings.quiet
    if(tag===1) {
      const cy=this.y(d)-this.range*.76
      this.swing=.001
      this.trail=1
      this.pulse=1
      this.jolt=quiet?0:(a>=2?1:.3)
      this.add('ring',this.gate,cy,.38,{color:a>=2?'#fff8af':'#a2fff0'})
      if(s.stage>0)this.add('return',this.gate,cy,.28,{end:[x,y],id:s.foe>=9?[1,4,6,8][s.foe-9]:s.foe})
      this.scatter(this.gate,cy,a>=2?23:11,'#ffdf77',true)
      this.add('word',this.gate,cy-u*.65,.71,{str:a>=2?'Perfect!':a===0?'Guard':'Crunch!',color:a>=2?'#ffe47b':'#fff5d3',size:1})
      if(s.stage===0&&s.rest)this.bonus=b
      else if(b>0)this.add('collect',this.gate,cy,.8,{count:b})
    }
    if(tag===2){
      this.kick=1
      if(this.damageCount>=3)this.damageCount=0
      if(s.stage>0)this.add('word',x+u*(this.damageCount-1)*.3,y-u*.5,.72,{str:String(a),color:colors[b]||'#ffbb42',numeric:true,size:b===1||b>=6?.94:.74})
      this.damageCount++
      if(b===11)this.add('arc',x,y,.3,{color:'#ffce56'})
      if(b===12||b===13)this.scatter(x,y,5,colors[b],true)
      if(b===13&&!quiet)this.add('charge',this.heroX-u*.4,this.y(s.lane),.6,{end:[x,y],n:Math.min(7,s.minions)})
    }
    if(tag===3){
      this.death={x,y,id:d,t:0}
      this.scatter(x,y,25,'#fed371',true)
      const cashX=s.stage===0?this.gate+u*.97:x
      this.add('collect',x,y,.96,{count:a+this.bonus})
      this.add('word',cashX,y+u*.08,1,{str:'+'+(a+this.bonus),color:'#ffda52',size:.86})
      this.bonus=0
      if(b)this.add('word',cashX,y+u*.51,1.3,{str:'+'+b+' spice',color:'#ffb1d0',size:.68})
    }
    if(tag===4){
      this.anim[a]=.001
      this.add('skill',this.crewX,this.y(b)-u*.59,.38,{end:[x,y],id:a,aligned:d})
      if(a===1)this.add('slick',x,this.y(s.foe>=9?1.55:s.target),.9)
    }
    if(tag===5){
      this.dash=1
      if(!quiet)this.scatter(this.heroX,this.y(s.last_lane),7,'#fff4b3',true)
    }
    if(tag===6){
      this.shout=1;this.swing=.001
      this.add('blast',this.heroX,this.y(s.lane)-u*.6,.65,{end:[x,y],id:d})
      if(d===1)this.add('broadside',this.crewX,this.y(s.team.indexOf(1)),.79,{end:[x,y+u*.5]})
      if(d===2)this.add('rescue',this.heroX,this.y(s.lane)-u*.54,.97)
      if(d===3)this.add('bolt',x,y,.53,{id:9})
      this.scatter(x,y,22,'#ffd875',true)
      this.add('word',this.w*.56,this.h*.432,1,{str:rallyTricks[d][0]+'!',color:['#ffe094','#fff489','#ffb1bd','#abf6ff'][d],size:d?.85:1.2})
      if(!quiet)this.jolt=1.5
    }
    if(tag===7){
      this.add('word',this.w*.57,this.h*.488,.86,{str:'Interrupted!',color:'#9afdf2',size:1})
      this.add('ring',x,y,.5,{color:'#96fbe7'})
    }
    if(tag===8)this.add('danger',this.right,this.y(b),.55)
    if(tag===9){this.launch=1;this.death=null;this.enemyLane=s.target}
    if(tag===10){
      if(a%5===0){this.intro=1;this.chapter=s.chapter}
      this.plate=0;this.lane=1
    }
    if(tag===11)this.add('ring',this.heroX,this.y(s.lane)-u*.79,.72,{color:'#ffd05c'})
    if(tag===12){
      this.add(a===8||a===9?'bolt':a===7?'splash':'arc',x,y,.55,{color:colors[a],id:a})
      this.scatter(x,y,14,colors[a])
      this.add('word',x-u*.17,y-u*.97,.94,{str:({7:'Jam trap!',8:'Fork lightning!',9:'Thunderhead!',10:'Volley!'})[a],color:colors[a],size:.8})
    }
    if(tag===13)this.add('collect',this.heroX,this.y(b),.62,{count:a})
    if(tag===14){
      this.swing=.001
      if(!this.fx.some(f=>f.miss))this.add('word',this.heroX+u*.57,this.y(s.lane)-u*1.47,.53,{str:a?'Swap lanes!':'A little early',color:'#fff2cb',size:.62,miss:true})
    }
    if(tag===15){
      this.hurt=1
      this.jolt=quiet?0:.62
      this.add('word',this.heroX,this.y(s.lane)-u*1.44,.78,{str:a?'-'+a:b?'Blocked!':'Whoops!',color:a?'#ff9087':'#9fe6fb',size:.88})
      this.scatter(this.heroX,this.y(s.lane)-u*.44,10,'#df9253',true)
    }
    if(tag===16)this.add('word',this.heroX,this.y(s.lane)-u*1.63,1.26,{str:'+ Recruit',color:'#feea98',size:.81})
    if(tag===20){
      this.pulse=1
      this.add('ring',this.gate,this.y(b)-this.range*.7,.46,{color:'#fdedac'})
      this.add('word',this.gate,this.y(b)-u,1,{str:'Steady!',color:'#fff9da',size:.94})
    }
    if(tag===21)this.add('word',this.gate,this.y(b)-u,.84,{str:'Try again',color:'#fffbd4',size:.77})
  }
  update(dt){
    this.clock+=dt
    const quiet=this.settings.quiet
    const s=this.s
    this.lane=lerp(this.lane,s.lane,quiet?1:1-Math.exp(-dt*26))
    if(!s.rest)this.enemyLane=lerp(this.enemyLane,s.target,quiet?1:1-Math.exp(-dt*16))
    this.plate=lerp(this.plate,s.steps,quiet?1:1-Math.exp(-dt*6))
    this.dash=decay(this.dash,dt,5)
    this.kick=decay(this.kick,dt,6)
    this.jolt=decay(this.jolt,dt,8)
    this.hurt=decay(this.hurt,dt,3)
    this.launch=decay(this.launch,dt,4)
    this.shout=decay(this.shout,dt,1.8)
    this.trail=decay(this.trail,dt,3.2)
    this.pulse=decay(this.pulse,dt,2)
    this.intro=decay(this.intro,dt,1.8)
    if(this.swing>0){this.swing+=dt*2.68;if(this.swing>=1)this.swing=0}
    for(let i=1;i<=3;i++)if(this.anim[i]>0){this.anim[i]+=dt*2.3;if(this.anim[i]>=1)this.anim[i]=0}
    if(this.death)this.death.t+=dt
    for(const f of this.fx)f.t+=dt
    this.fx=this.fx.filter(f=>f.t<f.life)
    for(const p of this.bits){
      p.t+=dt
      p.x+=dt*p.vx
      p.y+=dt*p.vy
      p.rot+=dt*p.speed
      p.vy+=this.u*6.8*dt
      if(p.y>=p.land&&p.vy>0){p.vy*=-.45;p.vx*=.74;p.y=p.land}
    }
    this.bits=this.bits.filter(p=>p.t<p.life)
  }

  paint(dt=0) {
    const {c,w,h,ratio,s,u}=this
    if(!images[backgrounds[s.chapter]])return
    this.update(dt)
    const quiet=this.settings.quiet
    c.setTransform(ratio,0,0,ratio,0,0)
    c.save()
    if(this.jolt>0&&!quiet)c.translate(mix(-3.5,3.5)*this.jolt,mix(-2.3,2.3)*this.jolt)
    this.backdrop()
    this.path()
    this.party()
    this.rival()
    this.effects()
    if(this.intro>0&&!quiet){
      c.globalAlpha=this.intro
      c.fillStyle='#122d38'
      c.fillRect(-4,-4,w+8,h+8)
    }
    c.restore()
  }
  backdrop(){
    const {c,w,h,s,clock,u}=this
    const img=images[backgrounds[s.chapter]]||images.run
    const q=this.settings.quiet
    const pan=q?0:Math.sin(clock*.12)*.007
    const scale=1.022
    const bw=Math.max(w,h*(this.small?1.54:1.78))*scale
    const middle=clamp(.48+pan+.08*Math.sin(s.stage*1.39),.24,.77)
    const left=-(bw-w)*middle+(q?0:Math.sin(clock*.37)*2.5)
    c.drawImage(img,left,-h*.012,bw,h*1.023)
    const curtain=c.createLinearGradient(0,0,0,h)
    curtain.addColorStop(0,'#091c2bb5')
    curtain.addColorStop(.25,'#091c2b00')
    curtain.addColorStop(.75,'#142f4000')
    curtain.addColorStop(1,'#28101459')
    c.fillStyle=curtain;c.fillRect(-6,-6,w+12,h+12)
    if(!q){
      const sea=s.chapter===1,night=s.chapter===3
      c.save()
      c.globalCompositeOperation='screen'
      const t=clock*(sea?1.45:1)
      for(let i=0;i<(this.small?15:34);i++){
        const x=(Math.sin(i*345.21)*.45+.49+.053*Math.sin(i*21+t*.32))*w
        const y=h*(.44-((i*.16+t*.034)%1)*.43)
        const r=clamp((Math.cos(t+i*3.2)+1.2)*u*.008,.36,2.25)
        c.globalAlpha=clamp(Math.sin(t+i*5.32)*.3+.44)
        if(i%5===0)star(c,x,y,r*3,t*.27)
        else ellipse(c,x,y,r,r,night?'#fff6cf':'#ffe395')
      }
      if(sea||night)for(let i=0;i<22;i++){
        const x=(Math.sin(i*35)*.47+.51)*w,y=(.45+(i*.118)% .52)*h
        c.globalAlpha=.08+.062*Math.cos(i*32+t)
        ellipse(c,x+Math.sin(i+t)*9,y,u*(.43+.34*Math.cos(i*13+t)),u*.013,night?'#ffd669':'#79ffed')
      }
      c.restore()
    }
  }
  path(){
    const {c,w,h,u,s,gate:g,range:r,clock}=this
    const y=this.y(s.target),cy=y-r*.76
    const ready=s.timer<=this.sim.stat(4)
    const aligned=s.lane===s.target
    const perfect=s.timer<=this.sim.stat(5)
    const danger=s.signal>0
    const bright=this.settings.contrast
    const ink=ready?(aligned?(perfect?'#fff692':'#61fadb'):'#fff6c9'):(danger?'#ff7057':'#ffdb76')
    const origin=g-r*.71
    const end=this.right+u*.59
    c.save()
    for(let i=0;i<3;i++){
      const yy=this.y(i)
      c.globalAlpha=bright?.62:.33
      c.beginPath();c.moveTo(this.heroX-u*.72,yy+3);c.lineTo(w-u*.73,yy+3)
      const line=c.createLinearGradient(this.heroX-u*.72,0,w-u*.73,0)
      line.addColorStop(0,'#fffada00');line.addColorStop(.25,'#ffedbd');line.addColorStop(.83,'#fff4c2');line.addColorStop(1,'#fffada00')
      c.strokeStyle=line
      c.setLineDash([4,9]);c.lineWidth=1.7;c.stroke()
      c.setLineDash([])
      const x=this.heroX-u*(this.small?1.12:1.76)
      const rr=clamp(u*.086,5,11)
      if(s.allies===0||s.stage===20){
        c.globalAlpha=i===s.lane?1:.5
        ellipse(c,x,yy,rr,rr,'#26191899')
        ellipse(c,x,yy,rr*.67,rr*.67,i===s.lane?'#ffe57f':'#fff4ce')
      }
    }
    c.globalAlpha=1
    const band=c.createLinearGradient(origin-r,0,end,0)
    const color=danger?'#f73928':ready&&aligned?'#63ffe6':'#ffd15c'
    band.addColorStop(0,color+'00');band.addColorStop(.21,color+(danger?'87':'5a'))
    band.addColorStop(.89,color+'33');band.addColorStop(1,color+'00')
    c.fillStyle=band;c.fillRect(origin-r,cy-r*.64,end-origin+r,r*1.28)
    c.strokeStyle=bright?'#fffbdd':ink;c.lineWidth=bright?3:1.9;c.globalAlpha=.84
    c.beginPath();c.moveTo(g,cy+r*.66);c.lineTo(this.right,cy+r*.66);c.stroke()
    if(danger){c.beginPath();c.moveTo(g,cy-r*.7);c.lineTo(this.right,cy-r*.7);c.stroke()}
    c.globalAlpha=.68
    const d=Math.min(5,Math.floor((this.right-g)/u*1.8))
    for(let i=0;i<d;i++){
      const x=g+r*1.36+i*((this.right-g-r*1.52)/d)
      c.beginPath();c.moveTo(x+r*.23,cy-r*.2);c.lineTo(x,cy);c.lineTo(x+r*.23,cy+r*.2)
      c.lineWidth=clamp(u*.022,1.7,4);c.lineCap=c.lineJoin='round'
      c.strokeStyle=ink;c.stroke()
    }
    c.globalAlpha=1
    if(ready)glow(c,g,cy,r*1.84,aligned?'#fffacda9':'#fc694984')
    c.beginPath();c.arc(g,cy,r,0,TAU)
    c.fillStyle=ready?'#3a354443':'#301e2a50';c.fill()
    c.strokeStyle=bright?'#081b2f':'#4e2d21bc';c.lineWidth=clamp(r*.224,5,10);c.stroke()
    c.strokeStyle=ink;c.lineWidth=clamp(r*.112,3,6);c.stroke()
    // The second ring collapses onto the target at the perfect window.
    const left=clamp((s.timer-this.sim.stat(5))/(s.period-this.sim.stat(5)))
    const outer=r*(1+left*.67)
    c.strokeStyle=bright?'#ffffff':ready?'#fff3c0':'#fff0c1db';c.lineWidth=bright?3:2
    c.beginPath();c.arc(g,cy,outer,-PI*.5,-PI*.5+TAU*(1-left));c.stroke()
    for(let i=0;i<4;i++)star(c,g+Math.cos(i*PI*.5)*r,cy+Math.sin(i*PI*.5)*r,r*(i%2?.24:.145),0,'#fff7d8')
    if(!aligned){
      const up=s.lane>s.target
      const x=g-r*1.32
      const by=cy+(this.settings.quiet?0:Math.sin(clock*9)*3)
      label(c,up?'↑':'↓',x,by,clamp(r*1.04,22,43),'#fff893',0,'Nunito')
    }
    c.restore()
  }

  party(){
    const {c,w,h,u,s,clock:t,heroX:x}=this
    const quiet=this.settings.quiet
    const carry=s.stage>=20
    const win=s.hp===0||s.stage===21
    const a=clamp(Math.abs(this.lane-s.lane)*1.14)
    const shift=this.dash
    const y=this.y(this.lane)
    const march=carry?this.plate/this.sim.stat(19):0
    const xx=carry?x+march*u*.70:x
    for(let i=0;i<3;i++){
      const n=s.team[i]
      if(n>s.allies)continue
      const act=this.anim[n]
      const lunge=Math.sin(PI*act)
      const laneY=this.y(i)
      const wu=u*(this.small?.535:.635)
      const px=this.crewX+lunge*u*.22
      const py=laneY-u*.03
      shadow(c,px,py,wu*1.16)
      if(s.target===i){
        c.save()
        c.strokeStyle='#fff2adce';c.lineWidth=2
        c.beginPath();c.ellipse(px,py,wu*.57,wu*.117,0,0,TAU);c.stroke()
        c.restore()
      }
      performer(c,n,px,py,wu,t,{swing:act,jump:quiet?0:lunge*.25,calm:quiet,win})
    }
    const heroU=u*(.962+this.lane*.041)
    if(s.minions>0){
      for(let i=0;i<Math.min(17,s.minions);i++){
        const mx=xx-heroU*.55+u*((i%6)*.208)-Math.floor(i/6)*u*.073
        const yy=y+u*(.029+Math.floor(i/6)*.071)
        shadow(c,mx,yy,u*.222)
        sprite(c,'gear',6,mx,yy-(quiet?0:Math.abs(Math.sin(t*9+i))*u*.075),u*.226,Math.cos(t*6+i)*.1,.5,.97)
      }
    }
    shadow(c,xx,y+1,heroU*1.16,1-a*.6)
    if(s.shield>0){
      c.save();c.globalAlpha=.22+.24*s.shield/this.sim.stat(3)
      const ry=y-u*.63
      c.strokeStyle='#b9fff1';c.lineWidth=u*.035
      c.beginPath();c.arc(xx,ry,u*.805,-1.22,1.18);c.stroke()
      c.strokeStyle='#52f1ec';c.lineWidth=u*.011;c.stroke()
      c.restore()
    }
    if(this.shout>0)glow(c,xx,y-u*.59,u*1.91,'#fff295bb')
    const scarf=s.allies?(this.small?.579:.91):1.085
    performer(c,0,xx,y,heroU,t,{swing:this.swing,jump:quiet?0:a*.21+this.shout*.2,dash:quiet?0:shift,hurt:this.hurt,calm:quiet,guard:s.timer<this.sim.stat(4)+9,shield:carry?0:s.shield,carry,win,scarf,double:s.levels[0],edge:s.levels[5]})
    if(!carry&&s.storm){
      for(let i=0;i<s.storm;i++){
        const angle=(quiet?0:t*3)+i*TAU/3
        const x=xx+Math.cos(angle)*u*.74,y1=y-u*(.8+Math.sin(angle)*.56)
        glow(c,x,y1,u*.23,'#3ceaffbc')
        star(c,x,y1,u*.09,angle,'#b9fffd')
      }
    }
    if(carry){
      const trayX=xx+u*.132
      const lift=quiet?0:Math.sin(t*7)*u*.024
      const py=y-u*1.405+lift
      c.save()
      c.strokeStyle='#382020';c.lineCap='round';c.lineWidth=u*.057
      c.beginPath();c.moveTo(xx-u*.371,y-u*.54);c.lineTo(xx-u*.398,py);c.stroke()
      c.beginPath();c.moveTo(xx+u*.451,y-u*.49);c.lineTo(xx+u*.52,py);c.stroke()
      c.restore()
      sprite(c,'gear',7,trayX,py,u*1.41,quiet?0:(this.lane-s.lane)*.14+Math.sin(t*4)*.039,.5,.90)
      star(c,trayX+u*.3,py-u*.81,u*.09,t*.24)
    }
    if(this.trail>0&&!quiet){
      c.save()
      c.globalAlpha=this.trail
      c.translate(xx+u*.57,y-u*.674)
      c.lineCap='round'
      c.beginPath();c.arc(0,0,u*.922,-1.34,-1.34+2.77*ease(1-this.trail))
      c.strokeStyle='#ffad20';c.lineWidth=u*.105;c.stroke()
      c.strokeStyle='#fff1a8';c.lineWidth=u*.068;c.stroke()
      c.strokeStyle='#fffceb';c.lineWidth=u*.02;c.stroke()
      c.restore()
    }
  }
  rival(){
    const {c,w,h,s,u,right,range:r,clock:t}=this
    const quiet=this.settings.quiet
    const y=this.y(s.target)
    const boss=s.foe>=9
    const ground=boss?this.y(1.54):this.y(this.enemyLane)
    const monsterSize=u*(boss?(this.small?1.82:2.06):1.06)
    const x=this.pointX(),cy=y-r*.76
    if(this.death&&s.rest>0){
      const k=clamp(this.death.t/.37)
      if(k<1&&!quiet){
        c.save()
        c.globalAlpha=1-k*k
        enemy(c,this.death.id,this.death.x+u*.94*k,this.death.y+u*.43-u*Math.sin(k*PI)*.72,s.stage===0?r*1.44:monsterSize,t,0,1-k*.6,k*1.24,quiet)
        c.restore()
      }
      return
    }
    if(s.rest>0)return
    if(s.stage===20){
      for(let i=0;i<3;i++){
        const yy=this.y(i)
        if(i===s.target)continue
        const xx=x+u*.23
        shadow(c,xx,yy,u*.89)
        sprite(c,'gear',2,xx,yy-u*.206,u*1.15,-.08,.5,.5)
      }
      shadow(c,x,y,r*1.58)
      glow(c,x,cy,r*1.32,'#fffcb298')
      sprite(c,'heart',0,x,cy,r*1.25,quiet?0:Math.sin(t*4)*.16)
      return
    }
    if(s.stage>0) {
      const entrance=quiet?0:this.launch
      const xx=right+entrance*entrance*u*.53
      if(s.butter>0){
        ellipse(c,xx,ground,u*.77,u*.12,'#d78f1dce')
        ellipse(c,xx,ground-u*.03,u*.75,u*.114,'#ffdc58')
        ellipse(c,xx-u*.34,ground-u*.07,u*.21,u*.022,'#fff6ae')
      }
      if(s.jam>0)for(let i=0;i<6;i++){
        ellipse(c,xx-u*.59+i*u*.237,ground+u*.02*Math.sin(i*3),u*.226,u*(.09+.053*Math.cos(i*14+t*2)),'#bb1537')
        ellipse(c,xx-u*.61+i*u*.237,ground-u*.044,u*.047,.016*u,'#ff9e90')
      }
      shadow(c,xx,ground+1,monsterSize*(boss?1.3:1.16))
      if(s.stagger>0)glow(c,xx,ground-.54*monsterSize,monsterSize*.91,'#729efe8d')
      if(s.signal>0&&!quiet)glow(c,xx,ground-.56*monsterSize,monsterSize*.77,'#ff752b81')
      const windup=!quiet&&s.signal?Math.sin(Math.PI*(1-s.timer/s.period)**1.6):0
      enemy(c,s.foe,xx,ground,monsterSize,t,quiet?0:this.kick,1,-.12*this.hurt,quiet,windup)
      if(s.stagger>0){
        for(let j=0;j<3;j++){
          const turn=j*TAU/3+t*4
          star(c,xx+Math.sin(turn)*monsterSize*.395,ground-monsterSize*(1.01+Math.cos(turn)*.068),u*.088,turn,'#fff595')
        }
      }
      if(s.sneeze>0){
        for(let i=0;i<8;i++){
          const turn=t*3+i*PI/4
          const sx=xx+Math.cos(turn)*monsterSize*.64
          const sy=ground-monsterSize*(.54+Math.sin(turn)*.28)
          star(c,sx,sy,u*(.036+Math.abs(Math.sin(turn))*.037),turn,'#a6fcff')
        }
      }
      if(s.fire>0){
        for(let j=0;j<8;j++){
          const tx=xx+Math.cos(j*6.9)*u*.54,ph=(j/8+t*1.5)%1
          glow(c,tx,ground-ph*u*.63,u*(1-ph)*.396,'#ff8614ea')
          ellipse(c,tx,ground-u*ph*.57,u*.042*(1-ph),u*.14*(1-ph),'#ffdf54',.3)
        }
      }
    }
    const progress=1-s.timer/s.period
    const z=quiet?0:Math.abs(Math.sin(progress*PI*3))*r*.186
    const px=x
    const py=cy-z
    const scale=s.stage===0?1.68:s.signal?1.25:1.04
    const tracking=s.stage===0?0:s.foe>=9?[1,4,6,8][s.foe-9]:s.foe
    shadow(c,px,y,r*scale*1.22)
    if(!quiet){
      for(let i=0;i<4;i++){
        const lineY=py+(-.46+i*.29)*r
        const from=px+r*scale*.53
        const end=from+(.5+.3*Math.sin(t*10+i*4))*r
        c.beginPath()
        c.moveTo(from,lineY);c.lineTo(end,lineY+r*.037)
        c.lineWidth=r*.042;c.strokeStyle=s.signal?'#ffd9a2':'#fff5ddcc';c.stroke()
      }
    }
    if(s.signal>0){
      glow(c,px,py,r*1.25,'#ff6023d4')
      c.beginPath();c.arc(px,py,r*.73,0,TAU)
      c.strokeStyle='#8c1b24';c.lineWidth=r*.14;c.stroke()
      c.strokeStyle='#ffcf45';c.lineWidth=r*.052;c.stroke()
    }
    // A rolling pea stays upright only near contact, letting the face read.
    const roll=quiet?0:tracking===0?TAU*(1-ease(progress)):.33*Math.sin(progress*TAU)
    sprite(c,'rivals',tracking,px,py,r*scale,roll)
    if(this.royal&&tracking===0){
      c.save()
      c.translate(px,py);c.rotate(roll-.12);c.scale(r*scale,r*scale)
      c.beginPath();c.moveTo(-.247,-.36);c.lineTo(-.33,-.68);c.lineTo(-.106,-.56)
      c.lineTo(.012,-.82);c.lineTo(.126,-.56);c.lineTo(.336,-.65);c.lineTo(.24,-.36);c.closePath()
      c.fillStyle='#fdbe32';c.fill();c.strokeStyle='#6b3019';c.lineWidth=.033;c.stroke()
      ellipse(c,.01,-.5,.069,.101,'#bf231d')
      star(c,.016,-.8,.124,0,'#fff488')
      c.restore()
    }
    if(s.signal>0)label(c,'!',px,py-r*.96,clamp(u*.37,18,47),'#ffdf6a')
  }
  effects(){
    const {c,w,h,u,settings}=this
    const q=settings.quiet
    for(const p of this.bits){
      c.save()
      c.globalAlpha=clamp((p.life-p.t)*4)
      if(p.seed<.23)star(c,p.x,p.y,p.r*2.1,p.rot,'#fff7be')
      else if(p.crumbs){
        c.translate(p.x,p.y);c.rotate(p.rot)
        c.fillStyle='#9c491b';c.fillRect(-p.r,-p.r,p.r*2,p.r*1.65)
        c.fillStyle=p.color;c.fillRect(-p.r*.86,-p.r*1.32,p.r*1.75,p.r*1.35)
      }else ellipse(c,p.x,p.y,p.r,p.r*.65,p.color,p.rot)
      c.restore()
    }
    for(const f of this.fx){
      const {x,y}=f,p=clamp(f.t/f.life),e=ease(p)
      c.save()
      c.globalAlpha=clamp((1-p)*3.2)
      switch(f.kind){
        case 'word':{
          const size=clamp(u*.259,17,34)*f.size*(q?1:1+Math.sin(clamp(p*4)*PI)*.13)
          const px=clamp(x,size*f.str.length*.294+4,w-size*f.str.length*.294-4)
          label(c,f.str,px,y-(q?0:Math.sqrt(p)*u*.55),size,f.color,q?0:-.05)
          break
        }
        case 'collect':{
          if(!q){
            const amount=Math.min(7,1+Math.ceil(Math.sqrt(f.count)))
            for(let j=0;j<amount;j++){
              const a=clamp((p-j*.029)*1.21)
              const dx=lerp(x,w*(this.small?.73:.81),a*a)+Math.sin(PI*a)*Math.sin(j*41)*u*.61
              const dy=lerp(y,34,a*a)-Math.sin(PI*a)*u*(.69+j*.082)
              sprite(c,'crumbs',0,dx,dy,u*.176*(1-a*.51),j*.95+a*2)
            }
          }
          break
        }
        case 'ring':case 'danger':{
          if(!q){
            c.beginPath();c.arc(x,y,u*(.18+e*.68),0,TAU)
            c.strokeStyle=f.color||'#ff9c59';c.lineWidth=u*.045*(1-p);c.stroke()
            for(let i=0;i<8;i++){
              const a=i*PI*.25+p*.2
              star(c,x+Math.cos(a)*u*e*.67,y+Math.sin(a)*u*e*.65,u*.103*(1-p),a,f.color||'#ffab6d')
            }
          }
          break
        }
        case 'return':{
          if(!q)sprite(c,'rivals',f.id,lerp(x,f.end[0],p),lerp(y,f.end[1],p)-u*.65*Math.sin(PI*p),u*.315,p*TAU)
          break
        }
        case 'charge':{
          if(q)break
          for(let i=0;i<f.n;i++){
            const a=clamp((p-i*.048)*1.45),wave=PI*a
            const px=lerp(x,f.end[0],a)-Math.sin(i*2.1)*u*.22
            const py=lerp(y,f.end[1]+u*.24,a)-u*(.35+.118*i)*Math.sin(wave)
            if(a>=1||a<=0)continue
            c.globalAlpha=Math.sin(wave)*.92
            shadow(c,px,lerp(y,f.end[1]+u*.52,a),u*.3)
            sprite(c,'gear',6,px,py,u*.282,.39*Math.cos(a*16+i),.5,.94)
          }
          break
        }
        case 'broadside':{
          if(q)break
          const across=clamp(p*1.43),wave=Math.sin(across*PI)
          const xx=lerp(x,f.end[0]+u*.6,across)
          const yy=lerp(y,f.end[1],across)-u*wave*.31
          for(const [width,color] of [[.18,'#d68917ba'],[.12,'#ffdf50c7'],[.032,'#fff5a3']]){
            c.strokeStyle=color;c.lineCap='round';c.lineWidth=u*width
            c.beginPath()
            for(let i=0;i<=30;i++){
              const t=across*i/30
              c.lineTo(lerp(x,f.end[0]+u*.6,t),lerp(y,f.end[1],t)-u*Math.sin(t*PI)*.31)
            }
            c.stroke()
          }
          glow(c,xx,yy,u*.74,'#ffec64a2')
          sprite(c,'gear',2,xx,yy-u*.13,u*1.69,-.17+across*.32)
          for(let i=0;i<10;i++)star(c,xx-u*(.3+.072*i),yy-u*(.1+.36*Math.abs(Math.sin(i*8.2+p*6))),u*.051,i+p*9)
          break
        }
        case 'rescue':{
          if(q)break
          for(let j=0;j<7;j++){
            const a=p*3.8+j*TAU/7
            const px=x+Math.cos(a)*u*(.42+.58*e)
            const py=y+Math.sin(a)*u*.51-u*p*.77
            glow(c,px,py,u*.25,'#ff4b69b5')
            sprite(c,'heart',0,px,py,u*.226,Math.sin(a)*.23)
          }
          break
        }
        case 'skill':{
          const px=lerp(x,f.end[0],p),py=lerp(y,f.end[1],p)-Math.sin(p*PI)*u*.87
          if(!q){
            c.strokeStyle=colors[f.id+1];c.lineWidth=u*(f.aligned?.059:.034)
            c.beginPath()
            for(let j=0;j<=7;j++){
              const m=clamp(p-j*.017)
              c.lineTo(lerp(x,f.end[0],m),lerp(y,f.end[1],m)-Math.sin(m*PI)*u*.87)
            }
            c.stroke()
            if(f.id===3)sprite(c,'gear',1,px,py,u*.359,.67)
            else if(f.id===1)sprite(c,'gear',2,px,py,u*.56,p*.64)
            else {
              ellipse(c,px,py,u*.123,u*.1,'#d0234e')
              ellipse(c,px-u*.042,py-u*.038,u*.032,u*.021,'#ffc4a4')
            }
          }
          break
        }
        case 'bolt':{
          if(q||!settings.flashes){star(c,x,y,u*.38,.22,'#96f6ff');break}
          c.globalAlpha*=.89
          const bolts=f.id===9?5:3
          for(let branch=0;branch<bolts;branch++){
            const dx=(branch-(bolts-1)*.5)*.66
            const big=branch===(bolts-1)*.5
            const origin=big?y-u*3.9:y-u*(2.49+Math.sin(branch*4)*.64)
            for(const [color,l] of [['#155697aa',.16],['#208fc1',.098],['#82fcff',.062],['#fffde0',.027]]){
              c.strokeStyle=color;c.lineWidth=u*l*(big?1:.49);c.lineJoin='bevel'
              c.beginPath()
              for(let j=0;j<=10;j++){
                const a=j/10
                const offset=Math.sin(j*14.71+f.id+branch*5.1)*u*.195
                c.lineTo(x+u*dx*(1-a)+(j===10?0:offset),lerp(origin,y,a))
              }
              c.stroke()
            }
          }
          glow(c,x,y,u*1.04,'#5afaffbf')
          for(let i=0;i<8;i++){
            const a=i*TAU/8+.07
            star(c,x+u*Math.cos(a)*e*1.24,y+u*Math.sin(a)*e*.89,u*.13*(1-p),a,'#cdfffc')
          }
          break
        }
        case 'slick':{
          ellipse(c,x,y,u*.71*e,u*.075,'#ffea73bb')
          break
        }
        case 'splash':{
          if(q)break
          const fall=p*p*u*.54
          glow(c,x,y,u*1.06,'#ff4c6691')
          for(let i=0;i<16;i++){
            const a=TAU*i/16+.36
            const l=u*e*(.84+.39*Math.sin(i*5.4))
            const px=x+Math.cos(a)*l,py=y+Math.sin(a)*l+fall
            const r=u*(.04+.056*Math.abs(Math.cos(i)))*(1-p**3)
            ellipse(c,px,py,r*1.84,r,'#ab1338',a)
            ellipse(c,px,py-r*.25,r*1.51,r*.72,'#ef2353',a)
            ellipse(c,px-r*.4,py-r*.49,r*.47,r*.3,'#ffd2ad',a)
            if(i%3===0)star(c,px+u*.106,py-r*1.69,r,a+p*6,'#fff2ca')
          }
          break
        }
        case 'arc':case 'blast':{
          const target=f.end?.[0]??x,dy=f.end?.[1]??y
          const col=f.color||'#ffe17d'
          if(f.kind==='blast'&&!q){
            const tip=lerp(x,target,e)
            for(const [line,ink] of [[u*.15,['#ff682c','#e46f09','#dc1747','#1486c4'][f.id]],[u*.09,['#ffef85','#fff286','#ffa8bb','#9dfdff'][f.id]],[u*.045,'#fff6da']]){
              c.beginPath();c.moveTo(x,y);c.lineTo(tip,lerp(y,dy,e))
              c.strokeStyle=ink;c.lineWidth=line;c.lineCap='round';c.stroke()
            }
          }
          if(q)break
          for(let j=0;j<6;j++){
            const angle=j*PI/3+.22
            ellipse(c,target+Math.cos(angle)*u*e*.6,dy+Math.sin(angle)*u*e*.6,u*.178*(1-p),u*.038,col,angle)
          }
          break
        }
      }
      c.restore()
    }
  }
}
