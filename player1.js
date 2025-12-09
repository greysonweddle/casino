// The Player 'agent' that the child process spawns
// It handles all of the logic for card playing
let type = ''
if(['match', 'build', 'human'].includes(process.argv[2])) type = process.argv[2]

// Include player class & spawn player
const Player = require(`./players/${type}_player.js`)
const PLAYER_NUM = 1
let player = new Player();

// Listen for messages from parent
process.on('message', async (data) => {
  const parsed = JSON.parse(data.trim());
  const { mid, action, args } = parsed;

  // If the message contains a valid action
  if(typeof player[action] === 'function') {
    // Perform the action, then send back response
    const result = await player[action](...(args ? args : []));
    if(result !== undefined) {
      process.send(JSON.stringify({mid: mid, res: result, p: PLAYER_NUM}) + '\n')
    }
    // If no response, send empty response
    else process.send(JSON.stringify({mid: mid, res: {}, p: PLAYER_NUM}))
  }

  // If invalid action, error
  else {
    console.error(`Invalid action: ${action}`);
  }
})
