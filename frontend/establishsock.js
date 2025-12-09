// Socket declaration
let socket;

// Get cookies as an object
function getCookiesAsObject() {
  const cookieObject = {};
  if(document.cookie.length > 0) {
    document.cookie.split('; ').filter(x => x.length).forEach(cookie => {
      if(cookie !== 'undefined') {
        const [key, value] = cookie.split('=');
        cookieObject[decodeURIComponent(key)] = decodeURIComponent(value);
      }
    });
  }
  return cookieObject;
}

// Function to get a cookie by name
function getCookie(name) {
  if(document.cookie.split('; ').map(x => x.split('=')[0]).includes(name)) return getCookiesAsObject()[name]
  else return false
}

// Set cookie (expire old if exists, then set new)
function setCookie(name, value) {
  document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax;`
  document.cookie = `${name}=${encodeURIComponent(value)}; `
}

// On page load, check for existing socket ID and connect
function _(fr = false) {
  localStorage.clear()
    const sid = getCookie('sid');
    if (sid && !fr) {
      if(socket) socket.close()
        // Connect to the server using the existing Socket.IO instance.
        socket = io({reconnection: false, transports: [ "websocket" ] });  // Optional: can pass socketId as a query if needed
    } else {
      if(socket) socket.close()
        socket = io({reconnection: false, transports: [ "websocket" ]});  // Create a new socket connection if no existing socketId is found
    }
    // Callback function for connection
    const onConnect = () => {
      setCookie('sid', socket.id);
      socket.off('connect', onConnect);
    };
    socket.on('connect', onConnect);

    const onRedirect = (loc) => {
      window.location.href = loc
    }
    socket.on('redirect', onRedirect)

    // Additional socket event handlers can be added here
}; _();
