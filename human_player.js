// The player for all human agents
// It must ensure correct actions before actually performing them AND update the player whenever it is the user's turn

// Include necessary classes
const Player = require(`./players/_player.js`)
const Card = require('./card.js')

// Player number is passed when started, must be 1 or 2
const PLAYER_NUM = Number(process.argv[2])
if(PLAYER_NUM !== 1 && PLAYER_NUM !== 2) throw console.error('Invalid PLAYER_NUM provided to human player!')

// Create a player
let player = new Player();

// Listen for messages from parent (game)
process.on('message', (data) => {
  const parsed = JSON.parse(data.trim());
  const { mid, action, args } = parsed;

  // If this is the player's move:
  if(action === 'userMove') {
    // Check if valid, if so, send to table, otherwise, inform server
    const validation = validateUserMove(args);
    if(validation.isValid) process.send(JSON.stringify({mid: mid, res: args[1], p: PLAYER_NUM}) + '\n')
    else process.send(JSON.stringify({server: true, action: 'invalidMove', mid: mid, error: validation.error}))
  }

  // Otherwise, just execute & return:
  else {
    // If valid player action:
    if(typeof player[action] === 'function') {

      // Actions that get 'interrupted' by the server as they require user action
      if(['playTurn'].includes(action)) {
        return process.send(JSON.stringify({server: true, mid: mid, action: action, args: args}))
      }

      // Actions that do not get interrupted by the server:

      // Actions that notify the server to update UI, but then execute as normal
      if(['draw', 'removeCardFromHand', 'startBuilding', 'stopBuilding', 'setDealer', 'clearCollected', 'addToCollected', 'gameEnded']) {
        process.send(JSON.stringify({server: true, mid: mid, action: action, args: args}))
      }

      // Execute action
      const result = player[action](...(args ? args : []));
      // If response, send response
      if(result !== undefined) process.send(JSON.stringify({mid: mid, res: result, p: PLAYER_NUM}) + '\n')
      // Else send empty response
      else process.send(JSON.stringify({mid: mid, res: {}, p: PLAYER_NUM}))
    }

    // Otherwise error
    else {
      throw console.error(`Invalid action: ${action}`);
    }
  }
})

// Function for validating user's action
// 2d array: first element is the table contents, second is the user's move
function validateUserMove(data) {
  // Construct table
  const table = player.protoTable(data[0]);

  // e.g.,  {action: 'play_card', obj: 'table', args: ['match', h_found, t_found]}
  const { action, obj, args } = data[1];

  // Sanity checks:
  if(action !== 'play_card' || obj !== 'table' || !Array.isArray(args)) return {isValid: false, error: 'Invalid action object'};

  // Define variables
  let move = args[0];
  const h_found = args[1];
  let t_found = args[2];
  if(!Array.isArray(t_found)) t_found = [t_found]
  const bnum = args[3];
  let aux = args[4];
  if(aux === undefined) aux = []

  // If not a valid move choice
  if(!['match', 'take', 'build', 'place', 'build-and-take'].includes(move)) return {isValid: false, error: 'Invalid move type'};

  // If no target
  if(move !== 'place' && t_found.length === 0) return {isValid: false, error: 'No target card provided!'};

  // Check to ensure h_found is in player's hand:
  h_found.__proto__ = Card.prototype; if(!h_found.getId) return {isValid: false, error: 'Invalid player card provided'};
  if(!player.getHandIds().includes(h_found.getId())) return {isValid: false, error: 'Player card not found in hand'};

  // If player is building and attempting to match/place
  if((move === 'match' || move === 'place') && player.isBuilding()) return {isValid: false, error: 'Player is currently building and cannot match or place.'}

  // Checks specific to each move:
  switch(move) {
    case 'match': {
      if(t_found[0].value !== h_found.value) return {isValid: false, error: 'Cards do not match!'};
      if(t_found.length > 1) return {isValid: false, error: 'Match can only target one card! Considering using build-and-take.'};
      break;
    };

    case 'take': {
      if(bnum !== h_found.value) return {isValid: false, error: 'Invalid build number provided to take!'};
      if(Array.isArray(t_found[0]) || t_found.length === 1) return {isValid: false, error: 'Invalid target provided to take!'};
      // Check to see if target is on table
      let tmpIds = t_found.map(x => x.suit+x.value);
      let found = table.filter(x => x.length === t_found.length).find(i => {
        return (i.map(z => z.suit+z.value).every(y => tmpIds.includes(y)))
      })
      if(!found) {
        return {isValid: false, error: 'Target stack not found on table for take!'};
      }
      break;
    };

    case 'build': {
      if(([h_found.value].concat(t_found.flat().map(x => x.value)).concat(aux.flat().map(x => x.value)).reduce((a, b) => a + b, 0) % bnum) !== 0) return {isValid: false, error: 'Invalid bnum provided to build!'};
      // Check to see if each targeted card is on the table
      t_found.concat(aux).forEach(x => {
        // If the target is a stack
        if(Array.isArray(x) && x.length > 1) {
          let found = table.filter(y => y.length === x.length).map(i => i.map(z => z.suit+z.value)).find(z => x.every(f => z.includes(f.suit+f.value)));
          if(!found) {
            return {isValid: false, error: 'Target stack not found on table for build!'};
          }
        }
        // If the target is a single card
        else {
          if(Array.isArray(x)) x = x[0];
          if(!table.filter(y => y.length === 1).flat().map(y => y.suit+y.value).includes(x.suit+x.value)) return {isValid: false, error: 'Target card not found on table for build!', x};
        }
      })
      break;
    };

    case 'build-and-take': {
      if(player.isBuilding() && bnum !== player.pendingBuild) return {isValid: false, error: 'Player is currently building and must finish their current stack!'};
      if(h_found.value !== bnum) return {isValid: false, error: 'Card not equal to build number!'};
      // Confirm that each targeted/auxiliary card is on the table
      t_found.concat(aux).forEach(x => {
        // If the target is a stack
        if(Array.isArray(x) && x.length > 1) {
          let found = table.filter(y => y.length === x.length).map(i => i.map(z => z.suit+z.value)).find(z => x.every(f => z.includes(f.suit+f.value)));
          if(!found) {
            return {isValid: false, error: 'Target stack not found on table for build-and-take!'};
          }
        }
        // If the target is a single card
        else {
          if(Array.isArray(x)) x = x[0];
          if(!table.filter(y => y.length === 1).flat().map(y => y.suit+y.value).includes(x.suit+x.value)) return {isValid: false, error: 'Target card not found on table for build-and-take!'};
        }
      })
      if((t_found.concat(aux).flat().map(x => x?.value).reduce((a, b) => a + b, 0) % bnum) !== 0) return {isValid: false, error: 'Build does not add up with selected cards!'};
      break;
    };
  }

  return {isValid: true}
}
