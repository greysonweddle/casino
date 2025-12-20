const Card = require('../card.js')
const { format } = require('util')
class Player {
  constructor(isPlayerOne = false, name = 'Default Player') {
    // The player's current hands of card
    this.hand = [];
    // If the player is currently building something, USED INTERNALLY
    this.pendingBuild = 0;
    // The player's total points
    this.points = 0;
    // If the player is the dealer
    this.isDealer = false;
    // The name of the player
    this.name = name
    // The collected pile of this player
    this.collected = [];
  }
  // Helper functions that CANNOT be modified
  setName(name) {
    if(this.name === 'Default Player') {
      this.name = name;
    }
  }
  setDealer() {
    this.isDealer = !this.isDealer;
    return;
  }
  draw(cards) {
    if(this.hand.length === 0) {
      cards.forEach(c => {
        c.__proto__ = Card.prototype;
        this.hand.push(c)
      })
    }
    else {
      console.error('Player.js: Cards provided even though hand is not empty')
    }
  }
  removeCardFromHand(card) {
    card.__proto__ = Card.prototype;
    let index = this.hand.findIndex(x => card.getId() === x.getId());
    // console.log(`Removing ${cardId} at index ${index}`)
    if(index === -1) throw console.error('Player.js: Card to remove from hand not found');
    else this.hand.splice(index, 1);
  }
  startBuilding(bnum) {
    if((bnum < 1) || (bnum > 10)) return console.error('Invalid option provided to player.startBuilding')
    this.pendingBuild = bnum;
  }
  stopBuilding() {
    this.pendingBuild = false;
  }
  addPoints(points) {
    this.points += points;
  }
  isBuilding() {
    return this.pendingBuild > 0;
  }
  getPoints() {
    return this.points;
  }
  getHandCount() {
    return this.hand.length;
  }
  getHand() {
    return this.hand;
  }
  getHandIds() {
    return this.hand.map(x => x.getId());
  }
  calculatePoints() {
    let points = 0;
    // Number of aces: 0-4 points
    let aces = this.collected.filter(x => x.getValue() === 1).length;
    points += aces;

    // 10 of Diamonds 0 or 1 points
    let d10 = this.collected.find(x => (x.getValue() === 10) && x.getSuit() === 'D') ? 1 : 0;
    points+= d10

    // Two of spaces 0 or 1 point
    let s2 = this.collected.find(x => (x.getValue() === 2) && x.getSuit() === 'S') ? 1 : 0;
    points += s2;

    // Majority of spades 0 or 2 points
    let mos = (this.collected.filter(x => x.getSuit() === 'S').length > 6) ? 2 : 0
    points += mos

    // Majority of cards 0 or 3 points
    let moc = (this.collected.length > 26) ? 3 : 0
    if((moc !== 0) && (moc !== 3)) console.log(`MOC: ${moc}`)
    points += moc
    this.points += points;
  }
  addToCollected(...cards) {
    cards.forEach(c => {
      c.__proto__ = Card.prototype;
      this.collected.push(c)
    })
  }
  clearCollected() {
    this.collected = [];
  }
  protoTable(table) {
    table.contents.map(c => {
      if(c.length) {
        for(let i = 0; i < c.length; i++) {
          if(c[i].length) {
            for(let x = 0; x < c[i].length; x++) {
              if(c[i][x].length) return console.error('Too many layers in the table!');
              else {
                c[i][x].__proto__ = Card.prototype;
              }
            }
          }
          else {
            c[i].__proto__ = Card.prototype;
          }
        }
      }
      else return console.error('Invalid table provided!');
    });
    return table.contents;
  }
  // Called whenever the player attempts to play an invalid move
  invalidMove(err, action, card, target, bnum, aux) {
    console.error(`When attempting to '${action}', there was the following error: ${err}\nPlayer card: ${format(card)}\nTarget card: ${format(target)}\nBuild number: ${bnum}, \nAuxiliary cards: ${format(aux)}`);
  }

  // New creations that inherit Player are expected to implement this function, the default is to simply place the first card in the player's hand on the table
  playTurn(table) {
    let cardToPlay = this.hand[0];
    let res = {action: 'play_card', obj: 'table', args: ['place', cardToPlay]}
    return res;
  }
  gameEnded(p1Points, p2Points) {
    // Empty
  }
}

module.exports = Player
