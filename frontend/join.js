// Function for joining a game
function joinGame() {
  // If there's already a linked game, remove
  if(document.cookie) {
    if(document.cookie.includes('gid=')) {
      document.cookie = 'gid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
    }
  }

  // Get gameID from input
  const gameId = document.getElementById('gameCode').value;

  // API call to check if exists
  fetch('/api/game-exists', {
    method: 'POST',
    body: JSON.stringify({gameId: gameId})
  }).then(async r => {
    // If game exists and can be joined, set cookie and redirect
    if(r.status === 204) {
      document.cookie = `gid=${gameId}`;
      window.location.href = '/game.html'
    }
    // If game does not exist
    else if(r.status === 404) {
      window.alert('Game not found!')
      document.getElementById('gameCode').value = ''
    }
    // If game is full
    else {
      window.alert('Game is full!')
      document.getElementById('gameCode').value = ''
    }
  })
}
