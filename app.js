

async function loadStores() {
  const container = document.getElementById('stores-list');

  try {
    // 1. Ask Express backend for the stores JSON
    const response = await fetch('/api/stores');
    const Stores = await response.json();
    const User = await fetch('/api/users').then(res => res.json()); // Fetch user data
    let ownerMap = User.map(user => ({ id: user.id, name: `${user.Fname} ${user.Lname}` }));

    // 2. Clear "Loading..." and build HTML for each store
    container.innerHTML = Stores.map(store => `
      <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 10px;">
        <h3>${store.name}</h3>
        <p>Location: ${store.city}, ${store.street} (${store.region}, ${ownerMap.find(u => u.id == store.User_id)?.name})</p>
        <p>Coordinates: ${store.lat}, ${store.lng}</p>
      </div>
    `).join('');
  } catch (err) {
    container.textContent = 'Failed to load stores.';
    console.error(err);
  }
}
  
loadStores();