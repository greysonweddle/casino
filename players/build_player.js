// The build player looks at their hand and the table; if any card's value within their hand matches the sum of one card on the table and one card from their hand, they stack then take
// Otherwise, they place a card, they do not match
// Does NOT steal opponent's stacks
const Player = require('./_player.js')
const Card = require('../card.js')
class Build_Player extends Player {
  constructor(isPlayerOne = false, name = 'Default Player') {
    super(isPlayerOne, name)
  }
  playTurn(table) {
    table = this.protoTable(table)
    // If a pending build exists, take the stack
    if(this.isBuilding()) {
      let h_found = this.getHand().find(x => x.getValue() === this.pendingBuild);
      let t_found = table.filter(x => x.length > 1).find(x => {
        return (x.flat().reduce((a, b) => a + b.getValue(), 0) % this.pendingBuild) === 0
      })
      // Indicating another player stole the stack
      if(!t_found) {
        let res = {action: 'play_card', obj: 'table', args: ['place', h_found]}
        this.stopBuilding();
        return res;
      }
      else {
        let res = {action: 'play_card', obj: 'table', args: ['take', h_found, t_found, this.pendingBuild]}
        return res;
      }
    }
    else {
      let b_table = table.filter(x => x.length === 1).map(x => x[0]).filter(x => x.getValue() < 10), b_hand = this.getHand().filter(x => x.getValue() < 10);
      let possibleCombinations = combinations(b_table, b_hand);

      // If the player has numeric cards:
      if(Object.keys(possibleCombinations).length) {
        // Prioritize the combination that offers the most cards
        let bnum = +Object.keys(possibleCombinations).sort((a, b) => possibleCombinations[b].flat().length - possibleCombinations[a].flat().length)[0];

        // If there's a valid combination set/build number:
        if(bnum !== NaN && possibleCombinations[''+bnum].flat().length !== 1) {
          let chosenCombinations = possibleCombinations[''+bnum];
          // Identify a 'taking' card
          let takingCard = this.getHand().sort((a, b) => a.getValue() - b.getValue()).find(x => x.getValue() === bnum);
          // Separate out the combinations that are already on the table vs. those that need to be built
          let onTable = chosenCombinations.filter(x => x.every(y => !this.getHandIds().includes(y.getId())));
          let toBeBuilt = chosenCombinations.find(y => y.some(x => (x.getId() !== takingCard.getId()) && this.getHandIds().includes(x.getId())));
          // If there's something to build:
          if(toBeBuilt) {
            let h_found = this.getHand().find(x => toBeBuilt.map(y => y.getId()).includes(x.getId()));
            toBeBuilt = toBeBuilt.filter(x => x.getId() !== h_found.getId());
            if(toBeBuilt.length) {
              let res = {action: 'play_card', obj: 'table', args: ['build', h_found, [toBeBuilt.flat()[0]], bnum, toBeBuilt.flat().slice(1).concat(onTable.flat()).flat()]}
              return res;
            }
            else if(onTable.length) {
              let res = {action: 'play_card', obj: 'table', args: ['build', h_found, [onTable.flat()[0]], bnum, onTable.flat().slice(1).flat()]}
              return res;
            }
            else {
              let res = {action: 'play_card', obj: 'table', args: ['place', h_found]}
              return res;
            }
          }
          else {
            // Otherwise, just take the cards:
            let res = {action: 'play_card', obj: 'table', args: ['build-and-take', takingCard, chosenCombinations.flat().filter(x => x.getId() !== takingCard.getId()), bnum]}
            return res;
          }
        }
      }

      // If no buildable stacks, place a random card in the player's hand
      let cardToPlay = this.getHand()[Math.floor(Math.random() * this.getHandCount())]
      let res = {action: 'play_card', obj: 'table', args: ['place', cardToPlay]}
      return res;
    }
  }
}
module.exports = Build_Player;

// Calculates the sum total of all possible calculations on the table ignoring stacks
// Table & hand are assumed to only be NUMERIC cards - player is expected to filter arrays
// This function allows the player to determine which the best 'choice' is - it just provides all the possible combinations for each respective card, albeit with some bias
// Also it's horribly inefficient
// If no combinations found, it just returns back the hand
function combinations(table, hand) {
  let handIds = hand.map(x => x.getId());
  // Combinations only ever go up to 10, only consider the values within player's hand
  const comboCounts = {}
  hand.forEach(x => {
    if(x.getValue() > 1) comboCounts[x.getValue()+''] = []
  });

  let allCards = table.concat(hand);

  // There are 2^n possible subsets for an array of length n
  let total = 2 ** allCards.length;
  // For every possible combination on the table - and including cards within the hand - create an array of it
  for(let i = 0; i < total; i++) {
  const combination = [];
    // Check each bit of the mask; if the bit is 1, include that element.
    for (let x = 0; x < allCards.length; x++) {
      if (i & (1 << x)) {
        combination.push(allCards[x]);
      }
    }
    let sum = combination.reduce((a, b) => a + b.getValue(), 0);
    if(sum <= 10 && sum > 0 && Array.isArray(comboCounts[sum])) comboCounts[sum+''].push(combination)
  }

  // After creating all the calculations, filter by game rules/sanity
  for(let i = 0; i < hand.length; i++) {
    if(hand[i].getValue() === 1) continue;
    let valCombos = []
    // This player ignores builds that would take two or more cards from the player's hands to create - while it is TECHNICALLY possible in certain circumstances, it makes it a lot easier to just ignore them
    for(let x = 0; x < comboCounts[hand[i].getValue()+''].length; x++) {
      // Look at the current combination
      let currCombo = comboCounts[hand[i].getValue()+''][x];
      // If it only contains at most one card from the player's hand it is a valid combo:
      if(currCombo.filter(x => handIds.includes(x.getId())).length < 2) valCombos.push(currCombo)
    }

    // Look over the valid combos to remove ones that rely on cards within other combos, prioritizing length
    // I recognize that this isn't the best implementation as its concievable there's a better set of combinations that doesn't include the longest array, but that's a little too much math for me to worry about right now
    valCombos.sort((a, b) => b.length - a.length)
    let ret = [];
    let alreadyUsedCards = new Set();
    for(let x = 0; x < valCombos.length; x++) {
      // If this combination uses already made combinations, ignore
      if(valCombos[x].some(i => alreadyUsedCards.has(i.getId()))) continue;
      ret.push(valCombos[x]);
      valCombos[x].forEach(i => alreadyUsedCards.add(i.getId()))
    }
    comboCounts[hand[i].getValue()] = ret;
  }
  return comboCounts;
}
