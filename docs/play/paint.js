// Cut rectangles in the original sprite sheets. Props have independent pivots.
const sheets={
 party: [[70,55,501,526],[656,76,544,480],[79,655,516,553],[680,634,490,579]],
 rivals: [[50,39,320,356],[439,12,352,395],[844,65,403,323],[0,421,412,394],[427,426,378,392],[846,420,405,397],[0,862,396,366],[413,857,434,367],[862,835,390,410]],
 bosses: [[15,0,593,613],[631,0,616,615],[6,625,585,629],[595,624,659,624]],
 gear: [[28,23,378,381],[476,43,299,350],[837,173,409,98],[42,473,343,317],[477,500,309,259],[869,446,348,368],[66,902,302,298],[416,905,410,282],[831,907,417,304]],
 // Reuse 172px icons for tiny particle and actor details.
 crumbs:[[8,18,164,141]],heart:[[3,22,158,142]],shield:[[0,0,168,165]],
 pea:[[50,39,320,356]]
}
export const backgrounds=['run','soup','pastry','service','road']
export const images={}
const loading=new Map()
export function loadImage(key,priority='auto') {
  if (!loading.has(key)) loading.set(key,new Promise((resolve,reject)=>{
    const image=new Image()
    image.fetchPriority=priority
    image.onload=()=>{images[key]=image;resolve(image)}
    image.onerror=()=>{loading.delete(key);reject(new Error('Couldn’t load '+key+' artwork. Check the connection and retry.'))}
    image.src=new URL('../assets/art/'+key+'.webp',import.meta.url)
  }))
  return loading.get(key)
}
function required(s){
  const keys=['party','gear','crumbs','heart','shield',backgrounds[s.chapter]]
  if(s.stage<20)keys.push(s.stage===0?'pea':'rivals')
  if(s.foe>=9&&s.stage<20)keys.push('bosses')
  if(s.stage===21)keys.push('home')
  return keys
}
export function prepared(s){return required(s).every(key=>images[key])}
export function prepare(s){return Promise.all(required(s).map(key=>loadImage(key,'high')))}
export function lookAhead(s){
  const conn=navigator.connection
  const careful=conn?.saveData||conn?.metered||conn?.type==='cellular'||
    ['slow-2g','2g','3g'].includes(conn?.effectiveType)||matchMedia('(prefers-reduced-data: reduce)').matches
  const next=[]
  // The first visit only needs the pea, the heroes and their table.
  if(s.stage===0&&s.wave>=(careful?3:1))next.push('rivals')
  if(s.stage>=(careful?3:1)&&s.stage<20)next.push('bosses')
  if(s.chapter<4&&s.stage%5>=(careful?3:1))next.push(backgrounds[s.chapter+1])
  if(s.stage>=(careful?19:18))next.push('home')
  if(s.stage===21&&!careful)next.push('run','rivals','bosses')
  for(const key of next)if(!images[key])loadImage(key,'low').catch(()=>{})
}

export const PI=Math.PI, TAU=PI*2
export const lerp=(a,b,u)=>a+(b-a)*u
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export function sprite(c,sheet,id,x,y,w,rot=0,ax=.5,ay=.5) {
  if(sheet==='rivals'&&id===0&&!images.rivals)sheet='pea'
  const img=images[sheet]
  if(!img||w<=0)return
  const [sx,sy,sw,sh]=sheets[sheet][id],h=w*sh/sw
  c.save()
  c.translate(x,y)
  c.rotate(rot)
  c.drawImage(img,sx,sy,sw,sh,-w*ax,-h*ay,w,h)
  c.restore()
}

export function ellipse(c,x,y,rx,ry,color,angle=0) {
  c.beginPath()
  c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),angle,0,TAU)
  c.fillStyle=color
  c.fill()
}
export function glow(c,x,y,r,color) {
  const grd=c.createRadialGradient(x,y,0,x,y,Math.max(.0001,r))
  grd.addColorStop(0,color)
  grd.addColorStop(1,'#fff8b300')
  ellipse(c,x,y,r,r,grd)
}
export function shadow(c,x,y,w,depth=1){
  c.save()
  c.translate(x,y);c.scale(1,.19)
  c.globalAlpha*=clamp(depth)
  const g=c.createRadialGradient(0,0,0,0,0,w*.75)
  g.addColorStop(0,'rgba(34,13,14,.73)')
  g.addColorStop(.6,'rgba(53,14,7,.36)')
  g.addColorStop(1,'rgba(35,12,4,0)')
  ellipse(c,0,0,w*.75,w*.75,g)
  c.restore()
}
export function star(c,x,y,size,a=0,color='#ffefaa') {
  c.save()
  c.translate(x,y)
  c.rotate(a)
  c.beginPath()
  for(let i=0;i<4;i++) {
    c.lineTo(0,-size)
    c.quadraticCurveTo(size*.13,-size*.09,size,0)
    c.rotate(PI*.5)
  }
  c.closePath();c.fillStyle=color;c.fill()
  c.restore()
}
export function label(c,str,x,y,px,fill='#ffe480',angle=0,font='Fraunces') {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 '+px+'px '+font+', Georgia, serif'
  c.strokeStyle='#35202a';c.lineJoin='round'
  c.lineWidth=Math.max(3,px*.16);c.strokeText(str,0,1)
  c.fillStyle=fill;c.fillText(str,0,0)
  c.restore()
}

// A little two-link arm or leg. Leather highlight travels along the outside.
function limb(c,sx,sy,ex,ey,length,bend=1,weight=.077){
  const dx=ex-sx,dy=ey-sy,span=Math.max(.01,Math.hypot(dx,dy))
  const h=bend*Math.sqrt(Math.max(0,length*length-span*span/4))
  const mx=(sx+ex)/2-dy*h/span,my=(sy+ey)/2+dx*h/span
  c.lineCap=c.lineJoin='round'
  for(const [w,col,raise] of [[weight,'#2a1416',0],[weight*.57,'#543526',-.008],[weight*.14,'#956642',-.018]]){
    c.beginPath()
    c.moveTo(sx,sy);c.lineTo(mx,my+raise);c.lineTo(ex,ey+raise)
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
}

// Feet plant and lift out of phase. Separate action arcs drive each hand.
// Body width is one local unit. The ground is y = 0.
export function performer(c,who,x,y,u,clock,pose={}) {
  const {swing=0,jump=0,hurt=0,dash=0,calm=false,shield=0,carry=false,win=false,guard=false}=pose
  const t=clock*(who===1?7:10)+who*2.1
  const run=calm?.07:1
  const lift=(.028+.045*Math.abs(Math.sin(t)))*run
  const faceY=who===3?-.89:who===2?-.84:-.81
  const spin=clamp(swing*1.55)
  const lunge=Math.sin(PI*swing)*.23
  const swingA=swing>0?(-.65+2.43*(1-(1-spin)**3)-1.78*clamp((swing-.65)/.35)):0
  c.save()
  c.translate(x,y)
  c.scale(u,u)
  c.translate(lunge-jump*.1-hurt*.1,-jump-lift)
  const centerX=.01+dash*.08
  if(who===1){
    sprite(c,'gear',2,-.01,.012,1.66,Math.sin(t)*.055*run-lunge*.45,.5,.72)
  }
  for(let i=0;i<2;i++){
    const cycle=t+PI*i
    const r=who===1?.18:run
    const offset=i===0?.18:-.18
    const fx=offset+Math.cos(cycle)*.245*r+(i===0?.12:-.1)*Math.sin(PI*swing)
    const fy=-.055-lift*.22-Math.max(0,Math.sin(cycle))*.113*r-jump*(i?.15:.3)
    limb(c,offset*.75,-.45,fx,fy,.235,i===0?-1:1,.092)
    sprite(c,'gear',3,fx,fy,.241,Math.cos(cycle+.9)*.32*r-jump*.4,.38,.70)
  }
  const tilt=.03+Math.sin(t)*.042*run+dash*.18+Math.sin(PI*swing)*.18-hurt*.22
  c.translate(centerX,faceY)
  c.rotate(tilt)
  if(who===0) {
    // The scarf has its own trailing pivot and drag, independent of the body.
    sprite(c,'gear',8,-.294,.048,pose.scarf||1.085,-tilt*.85+Math.sin(t*.7)*.1*run+dash*.14,.91,.58)
  }
  const armX=-.60+.09*Math.cos(t)*run-lunge
  const armY=.29+.1*Math.sin(t)*run-(win?.59:0)
  limb(c,-.26,.23,armX,armY,.205,-1)
  sprite(c,'gear',4,armX,armY,.209,1.78-lunge)
  sprite(c,'party',who,0,0,1)
  const handX=.56+lunge*.93+(who===2?.02:0)
  const handY=carry?-.04:guard?-.03:.18+.075*Math.sin(t+PI)*run-.20*Math.sin(swing*TAU)-(win?.45:0)
  limb(c,.29,.25,handX,handY,.205,1)
  if(who===0||who===3) {
    if(!carry){
      const dir=(guard?-.48:-.31)+Math.sin(t*.6)*run*.081+swingA-(win&&!swing?.26:0)
      const length=who===0?(pose.double?1.115:.997):.80
      if(pose.double){
        const dx=handX+Math.cos(dir-.79)*length*.64,dy=handY+Math.sin(dir-.79)*length*.64
        glow(c,dx,dy,.42,pose.edge?'#ff853cba':'#ffcc4f69')
      }
      sprite(c,'gear',who===0?0:1,handX,handY,length,dir,.135,.849)
      if(pose.double){
        const r=length*1.053,a=dir-.794
        const tipX=handX+Math.cos(a)*r,tipY=handY+Math.sin(a)*r
        // Caramelized edge and the small glint that travels along the breadstick.
        c.save();c.globalCompositeOperation='screen'
        if(pose.edge){
          c.strokeStyle='#fc96329e';c.lineWidth=.039
          c.beginPath();c.moveTo(handX,handY);c.lineTo(tipX,tipY);c.stroke()
        }
        const p=calm?1:(t*.074)%1
        star(c,lerp(handX,tipX,p),lerp(handY,tipY,p),.036+.067*Math.sin(PI*p),calm?0:t*.35,'#ffeb8d')
        c.restore()
      }
      if(swing>.06&&swing<.56) {
        const a=dir-.78
        star(c,handX+Math.cos(a)*1.05,handY+Math.sin(a)*1.05,.126,t,'#fffad4')
      }
    }
  }
  sprite(c,'gear',4,handX,handY,.238,-.31)
  if(who===2||shield>0){
    sprite(c,who===2?'gear':'shield',who===2?5:0,who===2?handX:-.31,.317,who===2?.59:.382,-tilt*.5)
  }
  if(hurt>.05){
    c.globalAlpha*=Math.min(.8,hurt)
    star(c,-.21,-.64,.12,t)
    star(c,.15,-.7,.08,t)
  }
  c.restore()
}

export function enemy(c,id,x,y,w,clock,kick=0,scale=1,lean=0,calm=false,windup=0){
  const boss=id>=9, sheet=boss?'bosses':'rivals',idx=boss?id-9:id
  const rect=sheets[sheet][idx]
  const h=rect[3]/rect[2]*w
  const t=clock*(boss?3:6)+id*.67
  const bob=calm?0:Math.max(0,Math.sin(t))*(boss?.025:.095)*w
  c.save()
  const lift=calm||!boss?0:windup
  c.translate(x+kick*w*.075-lift*w*(id===12?.20:.09),y-bob-w*kick*.05-lift*w*(id===9?.19:id===12?.17:.06))
  c.rotate(lean+(calm?0:Math.sin(t*.63)*(boss?.028:.092))+kick*.12-lift*(id===10?.23:id===11?.15:.08))
  c.scale(scale,scale)
  sprite(c,sheet,idx,0,0,w,0,.5,.99)
  if((boss||id===8)&&!calm)star(c,w*(.29+.029*Math.sin(t)),-h*.66,w*(.04+.038*Math.sin(t*2)),clock*.65)
  c.restore()
}
