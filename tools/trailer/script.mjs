// These times follow the performed line readings in source/sound/narration.flac.
// A cue can have two lines. Position a few above controls or bottom-lane action.
import {writeFileSync} from 'node:fs'
export const spoken=[
  [0.407,3.264,'Here, we observe a small heel of sourdough,'],
  [3.965,5.717,'defending itself with a breadstick.',{until:5.83}],
  [6.891,7.695,'Against a pea.'],
  [8.980,10.025,'A promising start.'],
  [10.773,13.901,'Every crumb you catch can teach\nthe little fellow something new.',{from:10.62}],
  [15.266,18.401,'And under this table,\neven the butter has a plan.'],
  [19.464,20.645,'Slide them into the jam.',{until:20.79}],
  [21.082,23.956,'Add a pinch of pepper,\nand stand well back.'],
  [24.927,28.135,'Let your brigade take the watch\nwhile you cook up trouble.',{top:true}],
  [30.767,32.221,'Across the Soup Sea,'],
  [32.745,34.327,'high above the Pastry Cliffs,'],
  [34.969,38.028,'there’s a place at the table\nthat’s always empty.'],
  [39.153,41.758,'Can you get there before\nthe silver comes down?'],
  [43.117,43.984,'Crumb Brigade.'],
  [44.566,46.330,'Save a plate for someone.']
]
const descriptions=[
  [0,3.3,'In a sunlit dining hall, a heel of bread with a long red scarf brandishes a breadstick and parries a rolling green pea.'],
  [3.3,8.1,'In the Crumb Run, Rusk waits for the pea to reach the gold ring. Perfect! Six crumbs fly into the purse.'],
  [8.1,10.7,'Rusk jumps lanes to intercept another pea.'],
  [10.7,15.5,'In a book of 90 recipes, the player spends 42 crumbs on Double Bake to raise parry power from 12 to 18. The breadstick glints.'],
  [15.5,18.6,'Captain Pat joins the party and sets sail on a stolen butter knife.'],
  [18.6,21.1,'Pat and Bramble slide a trail of butter into a Jam Trap beneath the Egg Baron.'],
  [21.1,24.9,'Seer Pepper sneezes. A well-timed parry summons Fork Lightning over the Pasta Serpent.'],
  [24.9,30.6,'An automatic parry interrupts a bite. In the kitchen the player cooks a pot of Storm Broth.'],
  [30.6,34.8,'The crew battles on waves of soup, then rallies against the Duchess among towering pink cakes.'],
  [34.8,38.5,'Beyond the tiny brigade, candlelight falls on one empty chair. A folded napkin waits on its plate.'],
  [38.5,42.5,'A sweeping silver serving dome turns the lane red. Rusk interrupts the attack and lightning strikes the Cloche.'],
  [42.5,48,'Four friends hurry toward a glowing oven. Rusk holds a heaped plate overhead. The title reads “Crumb Brigade” and “Play free in your browser”.']
]
function time(t){return new Date(Math.round(1000*t)).toISOString().slice(11,23)}
export function writeScript(){
  const sub=[
    [0,3.35,'[Plucked strings]\n'+spoken[0][2]],
    ...spoken.slice(1).map(([a,b,text,display={}])=>[display.from??a,display.until??b,text,display.top]),
    [5.93,6.83,'[Swish, crunch]'],
    [7.8,8.94,'[Woodwinds join in]'],
    [13.94,15.23,'[Chime, then crunch]'],
    [18.49,19.43,'[Butter slides]'],
    [23.99,24.89,'[Forks crackle]'],
    [28.42,30.52,'[A pot bubbles over the strings]'],
    [38.07,39.11,'[A metallic clang]'],
    [41.79,43.05,'[Crackle, then chimes]'],
    [46.45,47.95,'[Music fades]']
  ].sort(([a],[b])=>a-b)
  for(let i=1;i<sub.length;i++)if(sub[i-1][1]>sub[i][0])throw Error('Overlapping caption')
  for(const [a,b,s] of sub)if(s.length/(b-a)>20)throw Error('Rapid caption '+s)
  const cues=sub.map(([a,b,s,top],i)=>`${i+1}\n${time(a)} --> ${time(b)}${top?' line:6%':''}\n${s}`)
  writeFileSync('docs/media/captions.vtt','WEBVTT\n\n'+cues.join('\n\n')+'\n')
  const text=['Crumb Brigade','Official gameplay trailer · English · 48 seconds','',
    'NARRATION AND SOUND','',
    ...sub.map(([a,,s])=>time(a).slice(3,8)+'  '+s.replace(/\n/g,s.startsWith('[')?'\n       ':' ')),
    '','ON SCREEN','',...descriptions.map(([a,,s])=>time(a).slice(3,8)+'  '+s),
    '','Play at https://nearbycoder.github.io/crumb-brigade/play/','']
  writeFileSync('docs/media/transcript.txt',text.join('\n'))
}
