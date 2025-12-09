// navbar.js
function loadNavbar() {
  fetch('navbar.html').then(async res => {
    res = await res.text()
    document.getElementById('navbar-container').innerHTML = res;
  })
}; loadNavbar();
