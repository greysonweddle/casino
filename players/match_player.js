// The match player looks at their hand and takes the best match based on point value - DOES NOT BUILD
// If no match found, places the first card within their hand down
const Player = require('./_player.js')
const Card = require('../card.js')
class Match_Player extends Player {
  constructor(isPlayerOne = false, name = 'Default Player') {
    super(isPlayerOne, name)
  }
  playTurn(table) {
    table = this.protoTable(table)
    // This player ignores any stacked cards, and so only
    table = table.filter(x => x.length === 1).map(x => x[0] || x)
    // Since match_player operates mostly based off of points, hnd/tbl represent ID only mappings of the hand/table
    let hnd = this.getHand().map(x => x.getId());
    let tbl = table.map(x => x.getId());
    let h_found, t_found;

    // Check for aces
    // Condition: hand contains an ace AND table contains an ace
    if(hnd.filter(x => ['H1', 'D1', 'C1', 'S1'].includes(x)).length && table.filter(x => ['H1', 'D1', 'C1', 'S1'].includes(x.getId())).length) {
      h_found = this.getHand().find(x => ['H1', 'D1', 'C1', 'S1'].includes(x.getId()));
      t_found = table.find(x => ['H1', 'D1', 'C1', 'S1'].includes(x.getId()));
      // console.log('aces match')
      let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
      // console.log(res)
      return res;
    }

    // Check for 10 of diamonds
    // Condition: 10 of diamonds is in hand AND table contains a 10, OR 10 of diamonds is on table AND hand contains a 10
    if((hnd.includes('D10') && /[CHS]10/.test(tbl.join(' '))) ||
      (tbl.includes('D10') && /[CHS]10/.test(hnd.join(' ')))) {
      // If the hand includes the 10 of diamonds, get it & find the 10 on the table
      if(hnd.includes('D10')) {
        h_found = this.getHand().find(x => x.getId() === 'D10');
        t_found = table.find(x => /^[CHS]10$/.test(x.getId()));
      }
      // If the table contains the 10 of diamonds, get it & find 10 in hand
      else {
        h_found = this.getHand().find(x => /^[CHS]10$/.test(x.getId()));
        t_found = table.find(x => x.getId() === 'D10');
      }
      // console.log('d10 match')
      let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
      return res;
    }

    // Check for 2 of spades
    // Condition: 2 of spades is in hand AND table includes 2, OR 2 of spades on table AND hand contains a 2
    if((hnd.includes('S2') && /[CDH]2/.test(tbl.join(' '))) ||
      (tbl.includes('S2') && /[CDH]2/.test(hnd.join(' ')))) {
      // If hand contains 2 of spades, get it & find 10 on table
      if(hnd.includes('S2')) {
        h_found = this.getHand().find(x => x.getId() === 'S2');
        t_found = table.find(x => /[CDH]2/.test(x.getId()));
      }
      // If table contains 2 of spades, get it & find 2 in hand
      else {
        h_found = this.getHand().find(x => /^[CDH]2$/.test(x.getId()));
        t_found = table.find(x => x.getId() === 'S2');
      }
      // console.log('2 spades match')
      let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
      return res;
    }

    // Check for spades in hand or on table
    if(/S[0-9]{1,2}/.test(hnd.join(' ')) || /S[0-9]{1,2}/.test(tbl.join(' '))) {
      let tmp_tbl = tbl.filter(x => x.startsWith('S'));
      let tmp_hnd = hnd.filter(x => x.startsWith('S'))
      // If the hand has a spade, look for a match on the table
      if(tmp_hnd.length) {
        // For every card in the hand,
        for(let i = 0; i < tmp_hnd.length; i++) {
          // If the table has a match
          if(table.map(x => x.getValue()).includes(Number(tmp_hnd[i].slice(1)))) {
            h_found = this.getHand().find(x => x.getId() === tmp_hnd[i]);
            t_found = table.find(x => x.getValue() == Number(tmp_hnd[i].slice(1)));
            // console.log('spades match')
            let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]};
            return res;
          }
        }
      }

      // If the table has a spade, look for a match in the hand
      else {
        for(let i = 0; i < tmp_tbl.length; i++) {
          if(tmp_hnd.join(' ').includes(tmp_tbl[i].slice(1))) {
            h_found = this.getHand().find(x => x.getValue() == Number(tmp_tbl[i].slice(1)))
            t_found = table.find(x => x.getId() === tmp_tbl[i]);
            // console.log('spades match')
            let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
            return res;
          }
        }
      }
    }

    // Check for any match
    let tmp_tbl = table.map(x => x.getId());
    // console.log(tmp_tbl)
    for(let i = 0; i < hnd.length; i++) {
      // If the table's values includes the current hand's values
      if(tmp_tbl.includes(hnd[i].slice(1))) {
        h_found = this.getHand().find(x => x.getId() === hnd[i]);
        t_found = table.find(x => x.getValue() === h_found.getValue());
        // console.log(h_found.getValue())
        // console.log('gen match')
        let res = {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
        return res;
      }
    }

    // Place first card if no match found
    let cardToPlay = this.getHand()[0];
    let res = {action: 'play_card', obj: 'table', args: ['place', cardToPlay]}
    return res;
  }
}

module.exports = Match_Player;
