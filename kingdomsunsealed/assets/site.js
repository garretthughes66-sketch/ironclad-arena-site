// The address of the game server that takes the contact form. ONE place. Empty = the form is closed and says where to write instead.
// Set it to the permanent server before the pages go online: node tools/site_ready_check.js refuses an empty or an old address.
window.WARCHIEF_API = 'https://kingdomsunsealed.com'; // the website worker passes /v1/contact on to the game server
