const Card = require('./card.js');

// The number of times that the deck will be shuffled
const SHUFFLE_COUNT = 5;

// Deck class that provides a deck and helper methods
class Deck {
  constructor() {
    this.cards = [];
    let suits = ['C', 'D', 'H', 'S']
    shuffle(suits);
    const st = Date.now();
    for(let s = 0; s < 4; s++) {
      for(let v = 1; v < 14; v++) {
        Math.floor(Math.random() * 2) ? this.cards.push(new Card(suits[s], v)) : this.cards.unshift(new Card(suits[s], v))
      }
    }
    shuffle(this.cards)
    const e = Date.now()
  }
  draw(q = 1) {
    let drawn = [];
    for(let _ = 0; (_ < q) && !(this.isEmpty()); _++) {
      drawn.push(this.cards.pop());
    }
    return drawn;
  }
  isEmpty() {
    return this.cards.length === 0;
  }
  toString() {
    return this.cards.map(c => c.getId()).join(', ')
  }
}

function shuffle(arr, x = SHUFFLE_COUNT) {
  for(let _ = 0; _ <= Math.abs(x); _++) {
    for(let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
}

module.exports = Deck;
