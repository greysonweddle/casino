// Database class for mapping sockets with socket IDs and games

class Database {
  constructor() {
    // Maps game IDs to socketIds:
    // gid -> {p1: socketId, p2; socketId}
    this.games = new Map();
    // Maps socket IDs to sockets
    // socketId -> Socket Object
    this.sockets = new Map();
    // Maps socket IDs to game ids
    // socketId -> gid
    this.socketIds = new Map();
  }
  // Check to see if a given game ID exists
  hasGame(gameId) {
    return this.games.has(gameId);
  }
  // Check to see if a given socket exists
  hasSocket(socketId) {
    return this.socketIds.has(socketId)
  }
  // Adds a game to the set given the gameId, p1, and optional player 2
  addGame(gameId, p1, p2 = null) {
    this.games.set(gameId, {p1: p1, p2: p2})
  }
  // Removes a game & associated sockets:
  removeGame(gameId) {
    if(!this.games.has(gameId)) return console.error('Game not found!')
    let p1 = this.games.get(gameId).p1;
    let p2 = this.games.get(gameId).p2;
    if(p1) {
      this.socketIds.delete(p1); this.sockets.delete(p1)
    }
    if(p2) {
      this.socketIds.delete(p2); this.sockets.delete(p2)
    }
  }
  setGamePlayer(socket, gameId, p) {
    if(p !== 1 && p!== 2) throw console.error('Invalid player provided')
    if(!this.games.has(gameId)) throw console.error('Game not found!');
    let game = this.games.get(gameId)
    game[`p${p}`] = socket.id;
    this.sockets.set(socket.id, socket);
    this.socketIds.set(socket.id, gameId)
  }
  // Updates the socket in its associated maps given the old socket ID and new socket
  updatePlayer(pid, socket) {
    if(!this.socketIds.has(pid)) throw console.error('Player ID not found!')
    // Get & delete the old socket
    let gameId = this.socketIds.get(pid)
    let game = this.games.get(gameId);
    if(pid === game.p1) game.p1 = socket.id;
    else game.p2 = socket.id;
    this.socketIds.delete(pid);
    this.sockets.delete(pid)
    this.games.set(gameId, game)
    this.sockets.set(socket.id, socket);
    this.socketIds.set(socket.id, gameId)
  }
  getSocket(socketId) {
    return this.sockets.get(socketId)
  }
  getgameId(socketId) {
    return this.socketIds.get(socketId)
  }
  getGame(socketId) {
    return this.games.get(this.socketIds.get(socketId));
  }
  getGameById(gid) {
    return this.games.get(gid);
  }
}

module.exports = Database;
