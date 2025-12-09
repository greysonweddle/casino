// Card class that provides helper methods
function Card(suit, value) {
  this.value = value
  this.suit = suit
}

Card.prototype = {
  getId: function() {
    return this.suit + this.value;
  },
  getValue: function() {
    return this.value;
  },
  getSuit: function() {
    return this.suit;
  },
  isBuildable: function() {
    return this.value <= 10;
  },
}

module.exports = Card;
