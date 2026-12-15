let cachedClientId = null;

async function getClientId() {
  if (cachedClientId) return cachedClientId;
  const html = await fetch('https://soundcloud.com').then(r => r.text());
  const scriptUrls = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map(m => m[0]);
  for (const url of scriptUrls.slice(-6)) {
    const js = await fetch(url).then(r => r.text());
    const match = js.match(/client_id:"([a-zA-Z0-9]{32})"/);
    if (match) {
      cachedClientId = match[1];
      return cachedClientId;
    }
  }
  throw new Error('Client ID not found');
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  const q = url.searchParams.get('q') || '';
  const targetUrl = url.searchParams.get('url') || '';

  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  try {
    const clientId = await getClientId();
    let apiUrl = '';

    if (action === 'search') {
      apiUrl = `https://api-v2.soundcloud.com/search?q=${encodeURIComponent(q)}&client_id=${clientId}&limit=20`;
    } else if (action === 'resolve') {
      apiUrl = `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(targetUrl)}&client_id=${clientId}`;
    } else if (action === 'likes') {
      const userId = url.searchParams.get('userId');
      apiUrl = `https://api-v2.soundcloud.com/users/${userId}/likes?client_id=${clientId}&limit=30`;
    } else if (action === 'playlists') {
      const userId = url.searchParams.get('userId');
      apiUrl = `https://api-v2.soundcloud.com/users/${userId}/playlists?client_id=${clientId}&limit=20`;
    } else if (action === 'user_tracks') {
      const userId = url.searchParams.get('userId');
      apiUrl = `https://api-v2.soundcloud.com/users/${userId}/tracks?client_id=${clientId}&limit=30`;
    } else if (action === 'stream') {
      const transcodingUrl = url.searchParams.get('transcoding');
      const streamData = await fetch(`${transcodingUrl}?client_id=${clientId}`).then(r => r.json());
      return new Response(JSON.stringify(streamData), { headers });
    } else if (action === 'charts') {
      apiUrl = `https://api-v2.soundcloud.com/charts?kind=trending&genre=soundcloud%3Agenres%3Aall-music&client_id=${clientId}&limit=20`;
    }

    const res = await fetch(apiUrl);
    const data = await res.json();
    return new Response(JSON.stringify(data), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers });
  }
}

