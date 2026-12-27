export const chapters=[
  ['I','The Crumb Run','run','Follow the red napkin to the far side of breakfast.'],
  ['II','The Soup Sea','soup','Ride a butter knife across the broth.'],
  ['III','Pastry Cliffs','pastry','Climb by candlelight and learn who made the feast.'],
  ['IV','Midnight Service','service','Keep the last place setting from being cleared.'],
  ['V','One More Plate','road','Bring supper home.']
]
export const courses=[
  'A Pea at Large','Knife Landing','The Jam Jar','Tea on the Tiles','The Egg Baron',
  'Port Parsley','Crouton Shoals','The Long Ladle','Basil Strait','The Pasta Serpent',
  'Sugar Snow','The Macaron Steps','Cherry Lift','Puff Pass','The Duchess',
  'Fork Alley','Under the Candles','The Spare Chair','Last Orders','The Silver Cloche',
  'A Seat by the Oven'
]
export const foes=[
  'Rolling Pea','Cherry Bomb','Crouton Scout','Shrimp Corsair','Soup Dumpling','Plum Pasha',
  'Macaron Marauder','Croissant Cat','Fork Bandit','The Egg Baron','Pasta Serpent','The Duchess','Silver Cloche'
]
export const warnings=['','Shell slam','Undertow','Sugar rush','Silver sweep']
export const hazards=['','Triple damage','Drains 35 rally','Heals the rival','Strips your shield']
export const rallyTricks=[
  ['Rally','Clear the first boss to unlock a trick from whoever moves first.'],
  ['Butter Broadside','Pat adds three crew hits and 4 s of butter. The next crewmate attacks within 0.1 s.'],
  ['Jam Jar Rescue','Bramble covers the rival in jam for 4 s and restores 24 hearts and 24 shield.'],
  ['Storm Front','Pepper charges the next three parries with lightning. Fork Lightning adds one extra hit.']
]
export const secondLines={10:'jam4',14:'pepper4'}
export const crew=[
  ['Rusk','pip','A runaway heel with a very respectable sword. Match the lane of the attack and parry in the ring.'],
  ['Captain Pat','pat','A pat of butter on a stolen knife. Slicks the target for Bramble. She hits harder after jam with Brown Butter.'],
  ['Bramble','jam','A preserve with no interest in staying put. Lands Jam Trap after Pat. Serve Slippery Scone or learn Jam Trap.'],
  ['Seer Pepper','pepper','A peppercorn with a four-pronged forecast. Primes a sneeze. Parry with Fork Lightning or Storm Broth to call the storm.']
]
export const remixes=[
  ['A second helping','All twenty courses with your entire kitchen. Revisit the story or try a new recipe.'],
  ['Red Pepper','Four boss courses. Every other bite carries a warning. Uninterrupted sweeps punish idle parties.'],
  ['Upside Down Cake','Four tougher boss courses. Companions act in reverse order. Rethink every link.'],
  ['Rush Hour','The hardest four courses. Faster bites, heavier hits and a longer walk home.']
]
// A new note goes into the journey book at each checkpoint.
// speaker art, headline, passage, call to action, optional voiced cue
export const story={
  1:['pat','A knife with a captain','Under the table, something yellow is sailing round and round a puddle of tea. “You’re going the wrong way,” says Rusk. The captain takes off her hat. “Oh, good. You can steer.”','Recruit Captain Pat','pat0','Pat fights on her own. Find Watch Duty in the Clockwork recipes to automate Rusk too.'],
  3:['jam','The jar rolled away','A cork pings off Rusk’s forehead. A blob of strawberry jam takes a grand bow. She’s been waiting under the table for somebody to ask her on an adventure. Nobody has to ask twice.','Recruit Bramble','jam0','Let Pat act before Bramble. Cook a Slippery Scone or learn Jam Trap for a sticky explosion.'],
  5:['pat','A sea in a soup bowl','The Baron’s crown makes an excellent little lifeboat. Pat ties it to the butter knife. “For whoever we pick up next,” she says. Halfway out, they hear a very polite sneeze.','Set sail','pat3','Rally tricks unlocked! The first crew member to act adds a special move to every rally. Change your formation in Brigade.'],
  6:['pepper','The forecast is forks','A peppercorn floats by in a napkin. “I would take my hat off,” he explains, “but at the moment it’s my boat.” Bramble hauls him aboard, feather first.','Recruit Seer Pepper','pepper0','Cook Storm Broth or learn Fork Lightning. A parry after a sneeze summons lightning.'],
  8:['pat','A better kind of captain','The soup boils. Pat starts to melt. A shining path stretches away behind the knife. “Captain!” calls Rusk. “Look!” A hundred tiny croutons are skating along it to shore.','Follow the golden trail','pat5','Swap crew lanes in Brigade. The first companion acts at the top, then the middle, then the bottom.'],
  10:['jam','Up the pastry cliffs','There is a thumbprint on the underside of every plate. Flour, mostly, and a tiny heart. Bramble knows that mark. “Bea,” she says. “She made me.”','Climb the sugar steps','jam3','The second dish slot is open. Both dishes work at full strength.'],
  12:['jam','No more lids','A macaron loses its footing. Bramble stretches to catch it, then stays stretched until the others can climb over. For the first time, being sticky feels less like being stuck.','Across the jam bridge','jam5','An interrupted Sugar Rush can’t heal your rival. Save rally for the warning.'],
  14:['pepper','A wish on every wick','The Duchess has lit a thousand candles. “I once blew out an entire birthday,” says Pepper. Rusk pats his shoulder. “This time, we’ve all made a wish.” Pepper breathes in.','Make a wish','pepper3','Open Recipes to try a new build. Returning a branch gives back every crumb spent on it.'],
  15:['pepper','Dinner after dark','One magnificent sneeze. A thousand curls of smoke. In the dark, somebody far away is still singing to the rhythm of a rolling pin. Pepper puts a proud little curl in his moustache.','Follow the song','pepper5','Silver sweeps clear shields and scatter recruits. Interrupt with a parry or rally.'],
  17:['pip','The chair nobody takes','Every night, they set a place for Bea. Every night, by the time she’s tucked tomorrow’s dough into bed, the plates have all been cleared. The little heart on this plate is made of flour, too.','Keep the plate','pip5','One chair. One warm meal. Two courses until the silver comes down.'],
  19:['cloche','Last orders','“Dinner is over,” booms the silver dome. “Everything must be cleared away. Even the little bits.” Rusk draws the breadstick. Four pairs of very small boots stand their ground.','Face the Cloche',null,'Interrupt the sweep before it strips your shield. When the Cloche is exposed, every hit deals 40% more.'],
  20:['plate','One more plate','“I never meant to take her plate,” whispers the Cloche. “She works so late, you see.” Rusk gives it a little polish. “You can keep it warm.” And four small friends lift a very large supper.','Carry it home','pip6','Move to the heart’s lane and press Steady in the ring. No automatic parries on the walk home. Missed steps can be tried again.']
}
export const finale=[
  ['A seat by the oven','“I saved the heel for breakfast,” Bea says, peering down at her plate. “It appears to have organised a union.” Rusk bows so low his scarf lands in the soup.'],
  ['Five for supper','“I thought you’d forgotten me,” she says. “We didn’t know where to find you,” says Rusk. Bea sets out four thimbles of tea. She puts the little crown on the salt.'],
  ['The next evening','They move the whole table into the kitchen. The Cloche gets a new job keeping the rolls warm. And every night after that, when the bread is cut, the heel gets first pick of the chairs.']
]
export function short(n){
  if(n<10000)return String(n)
  return (n>999999?(n/1000000).toFixed(1)+'m':(n/1000).toFixed(1)+'k').replace('.0','')
}
export function clockTime(t){
  const seconds=Math.max(0,Math.floor(t))
  if(seconds<60)return seconds+'s'
  return (seconds>=3600?Math.floor(seconds/3600)+'h ':'')+Math.floor(seconds/60%60)+'m'
}
