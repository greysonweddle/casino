// Required library
const { fork } = require('child_process');

// WaitMap as a asynchronous queue for promises
const waitMap = new Map();
let mId = 0

// Score needed to win
const WIN_SCORE = 21

// Other needed files
const Deck = require('./deck.js');
const Table = require('./table.js');


// Game class that takes in two 'types' of players, spawns, and handles Game actions
class Game {
  // Types can be either 'human', 'default', 'build', or 'match'
  constructor(p1Type, p2Type) {
    if(p1Type === 'human') this.p1 = fork(process.cwd() + '/human_player.js', [1])
    else this.p1 = fork(process.cwd() + '/player1.js', [p1Type])
    this.p1Listener = this.spawnPlayerListener(this.p1)

    if(p2Type === 'human') this.p2 = fork(process.cwd() + '/human_player.js', [2])
    else this.p2 = fork(process.cwd() + '/player2.js', [p2Type])
    this.p2Listener = this.spawnPlayerListener(this.p2)
  }

  // Begins the actual game loop
  async begin() {
    // Set player names
    await this.sendData(this.p1, 'setName', ['Player 1'])
    await this.sendData(this.p2, 'setName', ['Player 2'])

    // Player 2 starts as dealer
    await this.sendData(this.p2, 'setDealer');

    // While neither player has reached 21 points:
    let round = 0;
    while((await this.sendData(this.p1, 'getPoints') < WIN_SCORE) && (await this.sendData(this.p2, 'getPoints') < WIN_SCORE)) {
      // While the current game has not ended:
      round++;
      this.table = new Table(this.p1, this.p2, round);
      this.deck = new Deck();
      let turn = 0;
      this.table.add(this.deck.draw(4))
      // 24 turns per round
      while(turn < 24) {
        if(turn % 4 === 0) {
          await this.sendData(this.p1, 'draw', [this.deck.draw(4)])
          await this.sendData(this.p2, 'draw', [this.deck.draw(4)])
        }
        if(round % 2 == 1) {
          await this.sendData(this.p1, 'playTurn', [this.table])
          await this.sendData(this.p2, 'playTurn', [this.table])
        }
        else {
          await this.sendData(this.p2, 'playTurn', [this.table])
          await this.sendData(this.p1, 'playTurn', [this.table])
        }
        turn++;
        // console.log(this.table.toString())
      }
      // Have last player to take cards somehow collect rest from table
      let ar = this.table.clearTable();
      await new Promise(async (resolve, reject) => {
        switch(this.table.getLastCollected()) {
          case 1:
            await this.sendData(this.p1, 'addToCollected', ar);
            resolve();
            break;
          case 2:
            await this.sendData(this.p2, 'addToCollected', ar);
            resolve();
            break;
          default:
            console.log('NO PLAYER DETECTED FOR LAST TAKEN\n');
            resolve();
            break;
        }
      })
      // Calculate the player's points
      await this.sendData(this.p1, 'calculatePoints');
      await this.sendData(this.p2, 'calculatePoints');

      // Update which player is the dealer
      await this.sendData(this.p1, 'setDealer');
      await this.sendData(this.p2, 'setDealer');

      // Ensure the player collection piles are empty
      await this.sendData(this.p1, 'clearCollected');
      await this.sendData(this.p2, 'clearCollected');

    }
    console.log('Game ended\n\n')
    console.log(`Rounds: ${round}`)
    let p1Points = await this.sendData(this.p1, 'getPoints');
    let p2Points = await this.sendData(this.p2, 'getPoints');
    console.log(`Player 1: ${p1Points}\nPlayer 2: ${p2Points}`)

    await this.sendData(this.p1, 'gameEnded', [p1Points, p2Points]);
    await this.sendData(this.p2, 'gameEnded', [p1Points, p2Points]);
  }

  // Helper function used for communicating asynchronously with player processes
  sendData(player, action, args = undefined) {
    // Returns a promise
    return new Promise((resolve, reject) => {
      // Incrememnt message ID
      const _mId = mId++;
      // Save in waitMap
      waitMap.set(_mId, {action: action, resolve: resolve, reject: reject})
      // If the player exists:
      if(player) {
        // Send data
        player.send(JSON.stringify({mid: _mId, action: action, args: args ? args : undefined}) + '\n', err => {
          // If error, log
          if(err) console.error(err);
        })
      }
      // If player doesn't exist, log
      else console.error(`Invalid player provided; args: ${action, args}`)
    })
  }

  // Player listener used to listen for messages from player processes
  spawnPlayerListener(player) {
    // Listen for messages from given player
    player.on('message', async (re) => {
      re = JSON.parse(re.trim())
      // If the message is intended for the server, ignore
      if(re.server) return;

      // Get callback from message queue
      const _r = waitMap.get(re.mid);
      if(!_r) console.error(`Callback not found for ${re.mid}`)
      const res = re.res;
      // If the action is for fetching data, respond with that data
      if(_r.action.startsWith('get')) {
        _r.resolve(res)
      }

      // If an action requested, attempt to execute the action
      else if(res.action) {
        let _args = [...res.args]
        let act_res = this[res.obj][res.action](re.p, ..._args)

        // If it requires another set of actions to be sent:
        if(Array.isArray(act_res)) {
          await new Promise((resolve, reject) => {
            // For each of these actions, await response
            act_res.forEach(async x => {
              await this.sendData(player, x.action, x.args)
            })
            resolve();
          })
          _r.resolve();
        }

        // If it's just one action:
        else if(act_res.action) {
          await this.sendData(player, act_res.action, act_res.args)
          _r.resolve();
        }
        else _r.resolve();
      }
      else {
        _r.resolve()
      }
    })
  }
}

// A function for calling the player's turn
function playTurn(player, table) {
  // Returns a promise
  return new Promise(async (resolve, reject) => {
    // Counts the player's cards
    let preC = await sendData(player, 'getHandCount');
    // Waits for the player's turn
    let res = await sendData(player, 'playTurn', [this.table]);
    if(res === true) {
      // Check to see that the player actually played only one card
      if((preC - 1) === await sendData(player, 'getHandCount')) resolve(true);
      else reject()
    } else reject(res)
  })
}

module.exports = Game;
