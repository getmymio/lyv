// The stream, private controls and authoritative room all use these same
// landmark IDs, recipes, times in seconds and market prices.
export const places={
  field:'Your field',coop:'Henhouse',dairy:'Dairy',pasture:'Pasture',sty:'Pigsty',
  apiary:'Apiary',orchard:'Orchard',mill:'Mill',pond:'Pond',
  market:'Market',bakery:'Bakery',inn:'Inn',smith:'Forge',chapel:'Chapel'
};

const seed=(name,seconds,count,price)=>({name,seconds,yield:count,price});
export const crops={
  grain:seed('Grain',16,3,2),
  carrot:seed('Carrot',20,4,2),
  cabbage:seed('Cabbage',30,5,3),
  tomato:seed('Tomato',24,4,3),
  corn:seed('Corn',36,7,2),
  pumpkin:seed('Pumpkin',48,8,4),
  berry:seed('Strawberry',28,4,4)
};

const chore=(name,place,item,seconds,coins,count=1)=>({name,place,item,seconds,coins,yield:count});
export const chores={
  coop:chore('Gather eggs','coop','egg',12,1,2),
  ducks:chore('Collect feathers','coop','feather',16,2),
  dairy:chore('Milk cows','dairy','milk',14,2),
  goat:chore('Make goat cheese','dairy','cheese',24,3),
  pasture:chore('Shear sheep','pasture','wool',18,2),
  horse:chore('Reshoe horses','pasture','shoe',20,3),
  sty:chore('Hunt truffles','sty','truffle',24,3),
  rabbit:chore('Brush rabbits','sty','fur',14,1),
  apiary:chore('Gather honey','apiary','honey',22,2),
  orchard:chore('Pick apples','orchard','apple',16,1,2),
  mill:chore('Bag flour','mill','flour',10,1),
  pond:chore('Catch fish','pond','fish',12,2)
};
const item=(name,price)=>({name,price});
export const goods={
  ...crops,egg:item('Egg',1),feather:item('Feather',2),milk:item('Milk',2),cheese:item('Cheese',4),
  wool:item('Wool',3),shoe:item('Old horseshoe',2),truffle:item('Truffle',4),fur:item('Angora',3),
  honey:item('Honey',4),apple:item('Apple',2),flour:item('Flour',2),fish:item('Fish',3)
};
export const bonusSeconds=12, maxBonus=4;
export const upgrades=[
  {price:10,name:'Harvest basket',effect:'+1 item per harvest'},
  {price:20,name:'Work gloves',effect:'+1 coin per chore'},
  {price:30,name:'Panniers',effect:'+1 item per chore'}
];

// A job starts in town. The trip and the goods can be completed in either
// order. Every ingredient is independently obtainable by a solo farmer.
const job=(title,dialogue,item,qty,visit,reward)=>({title,dialogue,item,qty,visit,reward});
export const npcs={
  baker:{name:'Pip',role:'Baker',place:'bakery',quests:[
    job('First loaf','The sails have stopped. Check the mill and bring me two grain for bread.','grain',2,'mill',12),
    job('Feast cake','Find out how many guests the inn expects. I need two eggs for the cake.','egg',2,'inn',10),
    job('Berry tart','Ask the bees for help pollinating our berries. Bring three strawberries.','berry',3,'apiary',19),
    job('Apple turnovers','Check on the flour delivery at the mill and bring two apples.','apple',2,'mill',12)
  ]},
  merchant:{name:'Mara',role:'Merchant',place:'market',quests:[
    job('Market day','Check the pasture gate before the carts arrive. Bring me two apples.','apple',2,'pasture',11),
    job('Soup stall','Stop by the inn for their soup recipe. Then bring three carrots.','carrot',3,'inn',15),
    job('A fine cloak','Check the chapel for a lost clasp. Bring a fleece from the sheep.','wool',1,'chapel',12),
    job('Green cart','Check the axle at the forge and bring me three cabbages.','cabbage',3,'smith',17)
  ]},
  innkeeper:{name:'Una',role:'Innkeeper',place:'inn',quests:[
    job('Riverside supper','Pick up a loaf at the bakery. A fresh fish will finish our supper.','fish',1,'bakery',10),
    job('Pond picnic','Scout a spot beside the pond and bring three tomatoes.','tomato',3,'pond',16),
    job('Harvest stew','Ask the merchant for spices and bring one truffle.','truffle',1,'market',13),
    job('Cold night','Check on the horses at the pasture and bring a pail of milk.','milk',1,'pasture',11)
  ]},
  smith:{name:'Bram',role:'Blacksmith',place:'smith',quests:[
    job('Lucky charm','Check the chapel bell and bring an old horseshoe for the casting.','shoe',1,'chapel',11),
    job('Forge lunch','Call in at the dairy and bring me three ears of corn.','corn',3,'dairy',16),
    job('A softer grip','Inspect the millstone and bring soft angora for my gloves.','fur',1,'mill',12),
    job('A new bellows','Check the henhouse roof and bring a bag of flour to make paste.','flour',1,'coop',10)
  ]},
  keeper:{name:'Sol',role:'Bell keeper',place:'chapel',quests:[
    job('Votive lights','Count the lanterns at the pond and bring honey for our vigil.','honey',1,'pond',13),
    job('Festival lanterns','Find the carving tools at the forge and bring two pumpkins.','pumpkin',2,'smith',20),
    job('A new quill','Check the harvest tally at the market and bring me a duck feather.','feather',1,'market',11),
    job('Pilgrim lunch','Check the benches in the orchard and bring some goat cheese.','cheese',1,'orchard',13)
  ]}
};
