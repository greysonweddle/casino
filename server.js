// Required libraries
const http = require('http')
const { Server } = require('socket.io')
const { readFile, readdir } = require('fs')
const { fork } = require('child_process');

// Required files
const Database = require('./database.js')
const Deck = require('./deck.js');
const Table = require('./table.js');
const Game = require('./game.js')

// Tracks the currently connected sockets & games
// If a new socket connects with an old (valid) ID, it replaces that ID
const db = new Database();
// Maps game IDs with Game instances
const games = new Map();

// Store frontend files
const files = {}

// Read frontend files
readdir('./frontend/', (er, f) => {
  if(er) throw console.error(er);
  f.forEach(x => {
    readFile(`./frontend/${x}`, 'utf8', (e, d) => {
      if(e) throw console.error(e);
      files[x] = d;
    })
  })
})
// Read in card.js
readFile('./card.js', 'utf8', (e, d) => {
  if(e) throw console.error(e);
  files['card.js'] = d.split('\n').slice(0, -2).join('\n');
})
// Read in cards.css
readFile('./cardCSS/cards.css', 'utf8', (e, d) => {
  if(e) throw console.error(e);
  files['cards.css'] = d;
})



// HTTP server handler
const ws = new Server(http.createServer((req, res) => {
  // Redirect base url to index.html
  if(req.url === '/') {
    res.writeHead(302, {Location: '/index.html'});
    res.end();
  }

  // Ignore socket.io urls
  // Handler for HTML/CSS/JS files
  if(!req.url.startsWith('/socket.io') &&(req.url.endsWith('.html') || req.url.endsWith('.js') || req.url.endsWith('.css'))) {
    let f = req.url.slice(1).split('?')[0];
    if(files[f]) {
      let ct = {'css': 'css', 'js': 'javascript', 'html': 'html'}[f.split('.')[1]]
      res.writeHead(200, {'Content-Type': `text/${ct}`});
      res.end(files[f])
    }
    else {
      res.writeHead(404)
      res.end('Not found.')
    }
  }


  // API functions for creating a game & checking if its available
  if(req.url === '/api/create-game' && req.method === 'POST') {
    let dat = '';
    req.on('data', d => {
      dat += d;
    })
    req.on('end', () => {
      console.log(dat)
      dat = JSON.parse(dat);
      // If invalid type provided:
      if(!['default', 'match', 'build', 'human'].includes(dat.type)) {
        res.writeHead(400);
        return res.end(JSON.stringify({error: 'Invalid type provided.'}))
      }

      // Otherwise, create a game:
      const gameId = Date.now().toString().slice(3);
      // db.addGame(gameId, null)
      games.set(gameId, new Game('human', dat.type));
      console.log('human against ', dat.type)
      db.addGame(gameId, null, dat.type === 'human' ? null : 'bot')
      res.writeHead(200);
      res.end(JSON.stringify({gameId: gameId}))
    })

  }
  if(req.url === '/api/game-exists' && req.method === 'POST') {
    let dat = '';
    req.on('data', d => {
      dat += d;
    })
    req.on('end', () => {
      dat = JSON.parse(dat);
      if(games.has(dat.gameId)) {
        const game = db.getGameById(dat.gameId);
        console.log('found ', game)
        if(game.p1 !== null && game.p2 !== null) {
          res.writeHead(402);
          res.end('Game already full!')
        }
        else {
          res.writeHead(204);
          res.end('')
        }
      }
      else {
        res.writeHead(404);
        res.end('Game not found.')
      }
    })
  }
}).listen(9960))


// Websocket error/timeout handler
ws.on('connect_error', (error) => {
  console.error('Connection error:', error);
});
ws.on('error', (error) => {
  console.error('Socket.IO error:', error);
});
ws.on('connect_timeout', (socket) => {
  console.warn('Connection timed out for: ' + socket.id);
});


// Handler for new connections
ws.on('connection', (socket) => {
  // If no cookies (which store game IDs) send them back home
  if(!socket.request.headers.cookie) return socket.emit('redirect', '/')
  const gID = socket.request.headers.cookie.split('gid=')[1]?.split(';')[0]

  // If game ID and cookies and game exists in database
  if(gID && db.hasGame(gID)) {
    let game = db.getGameById(gID)

    // If player 1 is null, have the user take it
    if(game.p1 === null) {
      db.setGamePlayer(socket, gID, 1)
      socket.game = games.get(gID);
      socket.player = socket.game.p1
      socket.player.on('message', async (msg) => {
        playerListener(msg, socket)
      })
      // If player two has already joined (e.g., a bot)
      if(game.p2 !== null) {
        socket.game.begin();
        socket.emit('gameStart');
      }
    }

    // If player 2 is null, have the user take it
    else if(game.p2 === null) {
      db.setGamePlayer(socket, gID, 2)
      socket.game = games.get(gID);
      socket.player = socket.game.p2
      socket.player.on('message', async (msg) => {
        playerListener(msg, socket)
      })
      // Then start the game
      socket.game.begin();
      socket.emit('gameStart');
    }
    else {
      socket.emit('redirect', '/');
    }
  }

  // Otherwise, redirect back to home
  else {
    socket.emit('redirect', '/');
  }


  // Only used for user turns - take in user's actions
  socket.on('userMove', (data) => {
    // If it's the player's turn
    if(socket.isTurn) {
      data = JSON.parse(data);
      const args = [data.move]; args.unshift(socket.game.table)
      socket.player.send(JSON.stringify({mid: data.mid, action: 'userMove', args: args}) + '\n', err => {
        console.error(err);
      })
    }
    else {
      socket.emit('error', 'It is not your turn.')
    }
  })

  // Used to fetch game data from Game instance
  socket.on('getGameData', async (msg) => {
    switch(msg) {
      case 'getTable':
        socket.emit('gameUpdate', JSON.stringify({action: 'updateTable', args: [socket.game.table]}))
        break;
      case 'getOppHandCount':
        socket.emit('gameUpdate', JSON.stringify({action: 'updateOppHandCount', args: [await socket.game.sendData(socket.game.p2, 'getHandCount')]}));
        break;
    }
  })

  // If the socket disconnects, inform the other player & remove the game
  socket.on('disconnect', () => {
    if(socket.game) {
      let game = db.getGame(socket.id);
      console.log(game)
      if(socket.id === game?.p1) {
        if(db.hasSocket(game.p2)) db.getSocket(game.p2).emit('playerDisconnected')
      }
      else if(socket.id === game?.p2) {
        if(db.hasSocket(game.p1)) db.getSocket(game.p1).emit('playerDisconnected');
      }
      db.removeGame(db.getGameId(socket.id));
    }
  })

  // If a player sends a message, send it to the other player
  socket.on('messageSent', msg => {
    if(socket.game) {
      let game = db.getGame(socket.id);
      if(game === undefined) return;
      let opp = socket.id === game?.p2 ? 'p1' : 'p2'
      if(game[opp] !== undefined && game[opp] !== 'bot' && db.hasSocket(game[opp])) {
        db.getSocket(game[opp]).emit('messageReceived', msg)
      }
    }
  })
})


// Function used to listen for messages from human_player.js
async function playerListener(msg, socket) {
  msg = JSON.parse(msg.trim())

  // If not intended for the server, disregard
  if(msg.server) {
    if(msg.action === 'playTurn') socket.isTurn = true;
    if(msg.action === 'removeCardFromHand') socket.isTurn = false;

    // If clearing collected (i.e., new round) collect & pass along the points:
    if(msg.action === 'clearCollected') {
      socket.emit('gameUpdate', JSON.stringify({action: 'pointsUpdate', args: [await socket.game.sendData(socket.game.p1, 'getPoints'), await socket.game.sendData(socket.game.p2, 'getPoints')]}));
    }

    // If game ended
    if(msg.action === 'gameEnded') {
      let p1Points = msg.args[0], p2Points = msg.args[1]
      // If player one won
      if(p1Points > p2Points) {
        socket.emit('gameEnded', p1Points === await socket.game.sendData(socket.player, 'getPoints'))
      }
      // If player two won
      else {
        socket.emit('gameEnded', p2Points === await socket.game.sendData(socket.player, 'getPoints'))
      }
      // Remove from games database:
      let game = db.getGame(socket.id);
      if(game === undefined) return;
      db.removeGame(game)
    }

    // Send along the message:
    socket.emit('gameUpdate', JSON.stringify(msg))
  }
}
