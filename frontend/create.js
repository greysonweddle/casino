// Function for creating a game
function createGame() {
  // Get opp value
  const opponent = document.getElementById('opponent').value;
  // API call
  fetch('/api/create-game', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({type: opponent}),
  }).then(async res => {
    // If error
    if(res.status !== 200) return console.error(res)

    // Get gameID
    res = await res.json();
    // Store the game ID in cookies
    document.cookie = `gid=${res.gameId};`;

    // If human player, provide them with code:
    if(opponent === 'human') alert(`Game created with ID: ${res.gameId} Share this with someone to have them join your game!`);

    // Redirect to game
    window.location.href = '/game.html'
  })
}
