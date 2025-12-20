const Card = require('./card.js')

// Table class that holds table contents and performs player moves
class Table {
  // Takes in player 1/player 2 instances and round number
  constructor(p1, p2, round) {
    this.contents = [];
    this.p1 = p1;
    this.p2 = p2;
    this.round = round;
    this.playedCards = [];
    this.lastCollected = 0;
  }
  // Add function adds cards to the table
  add(cards) {
    for(let i in cards) {
      this.contents.push([cards[i]]);
    }
  }
  // Converts table into a string
  toString() {
    return this.contents.map(c => {
      return c[0]?.getId()
    }).join(', ')
  }
  // Returns table contents
  getTableContents() {
    return this.contents;
  }
  // Gets the last player who collected from table
  getLastCollected() {
    return this.lastCollected;
  }
  // Unpacks the table into an array
  clearTable(arr = this.contents) {
    // Unpacks the table
    let ret = [];
    for(let i = 0; i < arr.length; i++) {
      let tmp = arr[i];
      if(tmp.length) {
        for(let x = 0; x < tmp.length; x++) {
          if(tmp[x].length) {
            let tm = tmp[x];
            for(let y = 0; y < tm.length; y++) {
              if(tm[y].length) {
                throw console.error('Too many levels!')
              }
              else {
                ret.push(tm[y])
              }
            }
          }
          else {
            if(tmp[x]) {
              ret.push(tmp[x])
            }
          }
        }
      }
      else {
        ret.push(arr[i])
      }
    }
    return ret;
  }
  // Finds the index for either a card or an array of cards
  findCardIndex(card) {
    if(Array.isArray(card)) {
      card = card.flat();
      return this.contents.findIndex(x => {
        if(x.length === card.length) {
          let t = card.map(y => `${y.suit}${y.value}`)
          return x.map(y => `${y.suit}${y.value}`).every(m => t.includes(m))
        }
      })
    }
    else {
      return this.contents.findIndex(x => {
        if(x.length === 1) {
          return (x[0].value === card.value && x[0].suit === card.suit);
        }
      })
    }
  }
  // p -> player, action -> action being taken, card -> card from player's hand, bnum -> build number, aux -> auxiliary cards from the table for building purposes
  play_card(p = 0, action, card, target = null, bnum = null, aux = []) {

    if(target !== null) {
      if(!Array.isArray(target)) target = [target]
    }

    if(card == null || !card) return {action: 'invalidMove', args: ['Invalid argument provided to table.play_card, :', action, card, target, bnum, aux]};
    card.__proto__ = Card.prototype
    if(!card.getId || !card.getValue) return {action: 'invalidMove', args: ['Invalid card provided to table.play_card', action, card, target, bnum, aux]}

    // Sanity check to ensure the card has not already been played
    // if(this.playedCards.find(x => x.getId() === card.getId())) return {action: 'invalidMove', args: ['Player attempted to play already played card!', action, card, target, bnum, aux]}
    // this.playedCards.push(card);

    // Handle action:
    switch(action) {

      // Match looks only at the first element of target
      // It does not use bnum or aux
      case 'match': {
        // If the target has multiple elements, error
        if(target.length > 1) return {action: 'invalidMove', args: ['Invalid target provided to `match`!', action, card, target, bnum, aux]}
        target = target[0];

        // If target does not match card, error
        if(target.value !== card.getValue()) return {action: 'invalidMove', args: ['Card is not a match!', action, card, target, bnum, aux]};

        // Remove from the table
        let index = this.findCardIndex(target)
        if(index === -1) return {action: 'invalidMove', args: ['Target card not on table!', action, card, target, bnum, aux]}
        this.contents.splice(index, 1)
        this.lastCollected = p;
        let actions = [
          {action: 'addToCollected', args: [card, target]},
          {action: 'removeCardFromHand', args: [card]}
        ]
        return actions;
        break;}

      // Take only considers a single target, which may be an array - just not an array of arrays
      // It does not consider aux
      case 'take': {
        // If the build/stack number isn't defined or is greater than 10, error
        if(bnum === null || bnum > 10 || bnum < 1) return {action: 'invalidMove', args: ['Invalid build number provided!', action, card, target, bnum, aux]}

        // If the card that is taking the stack doesn't have a value equal to the target, error
        if(card.getValue() !== bnum) return {action: 'invalidMove', args: ['Card not large enough to take stack!', action, card, target, bnum, aux]}

        // If the target is a single item, it cannot be 'take'n, it must be a match
        if(target.length <= 1) return {action: 'invalidMove', args: ['Invalid target provided!', action, card, target, bnum, aux]}

        // If the target does not modulo to zero when divided by target number, error
        if((target.map(x => x.value).reduce((a, b) => a + b, 0) % bnum) !== 0) return {action: 'invalidMove', args: ['Invalid build stack!', action, card, target, bnum, aux]}

        // Remove from table
        let index = this.findCardIndex(target)
        if(index === -1) return {action: 'invalidMove', args: ['Target stack not on table!', action, card, target, bnum, aux]}
        this.contents.splice(index, 1);
        this.lastCollected = p;
        let actions = [
          {action: 'addToCollected', args: target.concat([card])},
          {action: 'stopBuilding', args: []},
          {action: 'removeCardFromHand', args: [card]}
        ]
        return actions;
        break;}

      // Build takes in multiple targets and multiple auxiliary (e.g., when adding to a stack).
      // It pulls everything off the table & puts it into the same stack.
      case 'build': {
        // Define an array that will stand-in for the changed cards
        const newCardSet = target.concat(aux).concat([card]).flat();

        // If the build/stack number isn't defined or is greater than 10/less than 1, error
        if(bnum === null || bnum > 10 || bnum < 1) return {action: 'invalidMove', args: ['Invalid build number provided!', action, card, target, bnum, aux]}
        // If the cards selected do not match the build number, error
        if((newCardSet.map(x => x.value).reduce((a, b) => a + b, 0) % bnum) !== 0) return {action: 'invalidMove', args: ['Card set not evenly divisible by build number!!', action, card, target, bnum, aux]}

        // Remove cards from table
        target.concat(aux).forEach(c => {
          let index = this.findCardIndex(c)
          if(index === -1) return {action: 'invalidMove', args: ['Target/auxiliary card(s) not found!', action, card, target, bnum, aux]}
          this.contents.splice(index, 1);
        })
        this.contents.push(newCardSet);
        let actions = [
          {action: 'startBuilding', args: [bnum]},
          {action: 'removeCardFromHand', args: [card]}
        ]
        return actions;
        break;}

      // Only ever used when a player is building AND taking on the same turn
      // Uses multiple targets and multiple auxiliary
      case 'build-and-take': {
        // Define an array that will stand-in for the taken cards
        const newCardSet = target.concat(aux).concat([card]).flat();

        // If the build/stack number isn't defined or is greater than 10/less than 1, error
        if((bnum === null) || (bnum > 10) || (bnum < 1)) return {action: 'invalidMove', args: ['Invalid build number provided to build-and-take!', action, card, target, bnum, aux]}

        // If the cards selected do not match the build number, error
        if((newCardSet.map(x => x.value).reduce((a, b) => a + b, 0) % bnum) !== 0) return {action: 'invalidMove', args: ['Invalid card options provided to build-and-take!', action, card, target, bnum, aux]}

        // Remove the target card(s)
        target.concat(aux).forEach(c => {
          let index = this.findCardIndex(c)
          if(index === -1) return {action: 'invalidMove', args: ['Target card(s) not found!', action, card, target, bnum, aux]}
          this.contents.splice(index, 1);
        })
        let actions = [
          {action: 'stopBuilding', args: []},
          {action: 'addToCollected', args: target.concat([card]).concat(aux)},
          {action: 'removeCardFromHand', args: [card]}
        ]
        return actions;
        break;}

      case 'place': {
        this.add([card]);
        let actions = [
          {action: 'removeCardFromHand', args: [card]}
        ]
        return actions;
        break;}

      default: {
        return {action: 'invalidMove', args: ['Invalid action provided to table.play_card, :', action, action, card, target, bnum, aux]}
        break;}
    }
  }
}

module.exports = Table;
