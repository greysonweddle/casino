// Declare suits object
const SUITS = {
  'S': 'spades',
  'D': 'diams',
  'C': 'clubs',
  'H': 'hearts'
};
// Declare values/ranks array
const RANKS = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

// Variable declaration
let isBuilding = false;
let isDealer = false;
let isTurn = false;
let curTurn = 0;
let pMid = 0;
let cardsRemaining = 48;
const hand = [];
const table = [];
const collected = []

// Wait for opponent
document.getElementById('table').innerHTML = '<h1>Waiting for opponent</h1>'

// Listener for updating game state, effectively updates full page with game info
socket.on('updateGameState', data => {
  socket.emit('getGameData', 'getOppHandCount')
  data = JSON.parse(data)
  updateTable(data.table);
  updateHand(data.hand);

  collected.length = 0; data.collected.forEach(x => collected.push(x));
  document.getElementById('collCount').textContent = `Collected Cards: ${collected.flat().length}`

  document.getElementById('round').textContent = `Round: ${data.round}`

  document.getElementById('uScore').textContent = `Your Score: ${data.points[0]}`
  document.getElementById('oppScore').textContent = `Opponent's Score: ${data.points[1]}`
  document.getElementById('dealer').textContent = `Dealer: ${data.isDealer ? 'You' : 'Opponent'}`
  isDealer = data.isDealer;
})

// Listener for game updates
socket.on('gameUpdate', (msg) => {
  msg = JSON.parse(msg);

  switch(msg.action) {
    case 'playTurn':
      curTurn++;
      // Update table:
      updateTable(msg.args[0].contents)
      isTurn = true; pMid = msg.mid;
      socket.emit('getGameData', 'getOppHandCount')
      document.getElementById('curTurn').innerHTML = `Current Turn: ${isTurn ? 'You' : 'Opponent'}`
      break;

    case 'draw':
      document.getElementById('deckLabel').textContent = `Deck | ${cardsRemaining / 8} Draws Remaining`
      document.getElementById('deckGraphic').innerHTML = '<li><div class="card back">*</div></li>'.repeat(cardsRemaining > 0 ? cardsRemaining : 0)
      if(cardsRemaining === 0) document.getElementById('deckGraphic').innerHTML = ''
      cardsRemaining-=8;
      updateHand(msg.args[0])
      document.getElementById('oppHand').innerHTML = '<div class="card back">*</div>'.repeat(4);
      socket.emit('getGameData', 'getOppHandCount')
      socket.emit('getGameData', 'getTable')
      break;

    case 'removeCardFromHand':
      isTurn = false;
      document.getElementById('hand').removeChild(document.getElementById(msg.args[0].suit+msg.args[0].value).parentNode)
      socket.emit('getGameData', 'getTable')
      socket.emit('getGameData', 'getOppHandCount')
      let index = hand.findIndex(y => y.suit === msg.args[0].suit && y.value === msg.args[0].value);
      if(index !== -1) {hand.splice(index, 1);}
      else {console.error('Invalid index.')}
      break;

    case 'startBuilding':
      isBuilding = true;
      break;

    case 'stopBuilding':
      isBuilding = false;
      break;

    case 'setDealer':
      document.getElementById('dealer').textContent = `Dealer: ${isDealer ? 'You' : 'Opponent'}`
      isDealer = !isDealer;
      break;

    case 'clearCollected':
      collected.length = 0;
      socket.emit('getGameData', 'getTable')
      socket.emit('getGameData', 'getOppHandCount')
      cardsRemaining = 48;
      document.getElementById('round').textContent = `Round: ${+(document.getElementById('round').textContent.split(' ')[1])++}`
      break;

    case 'addToCollected':
      msg.args.forEach(x => collected.push(x));
      document.getElementById('collCount').textContent = `Collected Cards: ${collected.flat().length}`
      break;

    case 'pointsUpdate':
      document.getElementById('uScore').textContent = `Your Score: ${msg.args[0]}`
      document.getElementById('oppScore').textContent = `Opponent's Score: ${msg.args[1]}`
      break;

    // Server specific methods
    case 'updateTable':
      updateTable(msg.args[0].contents)
      document.getElementById('curTurn').innerHTML = `Current Turn: ${isTurn ? 'You' : 'Opponent'}`
      break;

    case 'updateOppHandCount':
      document.getElementById('oppHand').innerHTML = '<div class="card back">*</div>'.repeat(msg.args[0])
      break;
  }
})

// Listener for errors
socket.on('error', (msg) => {
  console.error(msg)
  window.alert(msg);
})

// Listener for game start
socket.on('gameStart', () => {
  console.log('game started')
})

// Listener for other player disconnecting
socket.on('playerDisconnected', () => {
  window.alert('Your opponent has disconnected. You will be redirected back to the homepage.')
  window.location.href = '/'
})

// Listener for game ending
socket.on('gameEnded', isWinner => {
  if(isWinner) window.alert('Congratulations! You won! Redirecting home..');
  else window.alert('You lost. Redirecting home..')
  window.location.href = '/'
})

// Listener for chat messages
socket.on('messageReceived', function(data) {
  const messagesDiv = document.getElementById("messages");
  const messageElement = document.createElement("div");
  messageElement.textContent = '(Opp): ' + data; // data would be the message object or string
  messagesDiv.appendChild(messageElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight; // Auto-scroll to latest message
});

// Listener for invalid moves
socket.on('invalidMove', args => {
  let err = args[0];
  window.alert(err);
})

// Function for sending messages in chat
document.getElementById("sendButton").addEventListener("click", function() {
    const messageInput = document.getElementById("messageInput");
    const messageText = messageInput.value.trim();

    if (messageText.length > 52) {
        alert("Message cannot exceed 52 characters.");
        return;
    }
    if (messageText) {
        const messagesDiv = document.getElementById("messages");
        const messageElement = document.createElement("div");
        messageElement.textContent = '(You): ' + messageText;
        messagesDiv.appendChild(messageElement);
        socket.emit('messageSent', messageText); // Emit the message to the server
        messageInput.value = ''; // Clear the input after sending
        messagesDiv.scrollTop = messagesDiv.scrollHeight; // Auto-scroll to the bottom
    }
});

// Select a card within the player's hand
function selectHandCard(id) {
  // De select any selected cards:
  Array.from(document.getElementById('hand').children).map(x => x.children[0]).forEach(x => {
    deSelectHandCard(x.id)
  })

  let val = RANKS[Number(id.slice(1))];
  let st = SUITS[id[0]];
  Array.from(document.getElementsByClassName('action')).forEach(x => x.disabled = false)
  document.getElementById(id).innerHTML = `<strong onclick="deSelectHandCard('${id}')"><span class="card rank-${val} ${st}"><span class="rank">${val}</span><span class="suit">&${st};</span></span></strong>`
  if(Number(id.slice(1)) > 10) {
    document.getElementById('buildButton').disabled = true
    document.getElementById('takeButton').disabled = true
    document.getElementById('bATButton').disabled = true
  }
}

// Deselect a card within the player's hand
function deSelectHandCard(id) {
  let val = RANKS[Number(id.slice(1))];
  let st = SUITS[id[0]];
  document.getElementById(id).innerHTML = `<div onclick="selectHandCard('${id}')" class="card rank-${val} ${st}"><span class="rank">${val}</span><span class="suit">&${st};</span></div>`
  Array.from(document.getElementsByClassName('action')).forEach(x => x.disabled = true)
}

// Update table to provided contents
function updateTable(contents) {
  // Clear table
  document.getElementById('table').innerHTML = ''
  contents.sort((a, b) => a.length - b.length).forEach(x => {
    // If single card
    if(x.length === 1) {
      let st = SUITS[x[0].suit]
      let val = RANKS[x[0].value];
      let crd = document.createElement('li');
      crd.innerHTML = `<label for="c-${x[0].suit + x[0].value}" class="card rank-${val} ${st}"><span class="rank">${val}</span><span class="suit">&${st};</span><input type="checkbox" name="c-${st + val}" id="c-${x[0].suit + x[0].value}" value="select"/></label>`
      document.getElementById('table').append(crd)
    }
    // If stack
    else {
      let wrp = document.createElement('ul');
      wrp.className = 'hand';
      wrp.innerHTML = `<label for="c-${x.map(y => y.suit + '' + y.value).join('-')}"><input type="checkbox" name="Stack Select" id="c-${x.map(y => y.suit + '' + y.value).join('-')}" value="select"/>`
      x.forEach(y => {
        let st = SUITS[y.suit]
        let val = RANKS[y.value]
        let crd = document.createElement('li');
        crd.innerHTML = `<div class="card rank-${val} ${st}"><span class="rank">${val}</span><span class="suit">&${st};</span></div>`
        wrp.append(crd);
      })
      wrp.innerHTML += '</label>'
      document.getElementById('table').append(wrp)
    }
  })
}

// Update hand to provided contents
function updateHand(contents) {
  contents.forEach(x => {
    hand.push(x)
    let st = SUITS[x.suit], val = RANKS[Number(x.value)]
    let crd = document.createElement('li');
    crd.innerHTML = `<div id="${x.suit+x.value}"><label for><div onclick="selectHandCard('${x.suit+x.value}')" class="card rank-${val} ${st}"><span class="rank">${val}</span><span class="suit">&${st};</span></div></label></div>`
    document.getElementById('hand').append(crd)
  })
}

// Attempt to play a card
function playCard(action) {
  socket.emit('getGameData', 'getOppHandCount')
  if(!isTurn) return window.alert('It is not your turn.')
  let h_card = Array.from(document.getElementById('hand').children).map(x => x.children[0]).find(x => x.innerHTML.includes('deSelectHandCard'))?.id
  if(!h_card) return console.error('No selected card.');
  h_card = {suit: h_card[0], value: Number(h_card.slice(1))};
  // Selected cards
  let t_cards = Array.from(document.getElementsByTagName('input')).filter(x => x.checked).map(x => {
    let t = x.id.split('-').slice(1);
    if(t.length === 1) return {suit: t[0][0], value: Number(t[0].slice(1))};
    else return t.map(y => {return {suit: y[0], value: Number(y.slice(1))}})
  });
  switch(action) {
    case 'place':
      socket.emit('userMove', JSON.stringify({mid: pMid, move: {action: 'play_card', obj: 'table', args: ['place', h_card]}}));
      break;
    case 'build':
      const total = h_card.value + t_cards.flat().reduce((a, b) => a + b.value, 0);
      let bnum;
      let high_card = t_cards.flat().sort((a, b) => b.value - a.value)[0];
      let h_high_card = hand.filter(x => x.suit !== h_card.suit || x.value !== h_card.value).filter(x => x.value <= 10).sort((a, b) => b.value - a.value)[0];
      if((high_card.value <= h_high_card.value) && (total % h_high_card.value) === 0) bnum = h_high_card.value;
      else if(high_card.value > h_high_card.value) return console.error('Invalid build.')
      bnum = hand.find(x => ((total % x.value) === 0) && x.value >= high_card.value)?.value
      socket.emit('userMove', JSON.stringify({mid: pMid, move: {action: 'play_card', obj: 'table', args: ['build', h_card, t_cards, bnum]}}))
      break;
    case 'match':
      socket.emit('userMove', JSON.stringify({mid: pMid, move: {action: 'play_card', obj: 'table', args: ['match', h_card, t_cards[0]]}}))
      break;
    case 'take':
      socket.emit('userMove', JSON.stringify({mid: pMid, move: {action: 'play_card', obj: 'table', args: ['take', h_card, t_cards[0], h_card.value]}}))
      break;
    case 'build-and-take':
      socket.emit('userMove', JSON.stringify({mid: pMid, move: {action: 'play_card', obj: 'table', args: ['build-and-take', h_card, [t_cards[0]], h_card.value, t_cards.slice(1)]}}))
      break;
  }
}
