// Windows 7 style icons for Stick Hubs (and simple line icons for the modern looks), the Web Store and MX Launcher (like Windhawk's Resource Redirect
// with the Windows 7 icon theme): glossy gradients, soft outlines, a shine on top. No emoji.
// W7.svg('star', 20) gives the <svg> as text; <i data-w7="star"></i> in a page is swapped for the icon.
(function () {
  var G = function (id, a, b, c) {
    return '<linearGradient id="w7' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/>' +
      (c ? '<stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/>' : '<stop offset="1" stop-color="' + b + '"/>') + '</linearGradient>';
  };
  var DEFS = '<defs>' +
    G('Gold', '#fff4a8', '#ffcf2e', '#e08f00') + G('Green', '#a6ea86', '#3cb22c', '#1f7d18') + G('Blue', '#a8d8ff', '#2f8ae5', '#1452a8') +
    G('Red', '#ffa392', '#e2412d', '#a01a10') + G('Steel', '#fbfcfd', '#bcc5cf', '#7a8693') + G('Folder', '#ffeaa8', '#f7cf5c', '#e0a51c') +
    G('Wood', '#f3cf96', '#d79a4e', '#a8651f') + G('Orange', '#ffd29a', '#ff9a2e', '#d2620a') + G('Paper', '#ffffff', '#dbe6f3') +
    G('Skin', '#ffe3c4', '#f5c08e') + G('Shirt', '#8fd0ff', '#2f7fd6', '#1a4f9c') +
    '<linearGradient id="w7Shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '</defs>';
  var I = {
    star: '<path d="M16 2.5 L20.1 11 L29.4 12.2 L22.6 18.6 L24.3 27.8 L16 23.3 L7.7 27.8 L9.4 18.6 L2.6 12.2 L11.9 11 Z" fill="url(#w7Gold)" stroke="#a86a00" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M16 5.5 L19 11.8 L25.6 12.8 L16 15 L6.4 12.8 L13 11.8 Z" fill="url(#w7Shine)"/>',
    tag: '<path d="M3.5 4.5 a1.5 1.5 0 0 1 1.5-1.5 H15 L29 17 L17 29 L3 15 Z" fill="url(#w7Orange)" stroke="#9a4a05" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<circle cx="9.5" cy="9.5" r="2.6" fill="#fff" stroke="#9a4a05"/><path d="M5 5 H14.5 L20 10.5 L9 12 Z" fill="url(#w7Shine)" opacity=".8"/>' +
      '<path d="M13 16 L19 22 M16 13 L22 19" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>',
    key: '<circle cx="10" cy="11" r="7" fill="url(#w7Gold)" stroke="#a06400" stroke-width="1.2"/><circle cx="8.5" cy="9.5" r="2.4" fill="#fff" stroke="#a06400"/>' +
      '<path d="M15 16 L27 28 L27 24 L24.5 24 L24.5 21.5 L22 21.5 L22 19 L19 16" fill="url(#w7Gold)" stroke="#a06400" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M5 8 a6 5 0 0 1 10 0" fill="none" stroke="#fff" stroke-width="1.4" opacity=".7"/>',
    lock: '<path d="M10 14 V10 a6 6 0 0 1 12 0 V14" fill="none" stroke="url(#w7Steel)" stroke-width="3.6"/><path d="M10 14 V10 a6 6 0 0 1 12 0 V14" fill="none" stroke="#5d6873" stroke-width=".8"/>' +
      '<rect x="6" y="13.5" width="20" height="15" rx="2.5" fill="url(#w7Gold)" stroke="#9a6000" stroke-width="1.2"/><rect x="7.5" y="15" width="17" height="5" rx="1.5" fill="url(#w7Shine)"/>' +
      '<circle cx="16" cy="20.5" r="2.2" fill="#6b4200"/><path d="M15 21 H17 L17.6 25.5 H14.4 Z" fill="#6b4200"/>',
    palette: '<path d="M16 3.5 C8 3.5 3 9.5 3 16 C3 23.5 9 28.5 15.5 28.5 C18.5 28.5 19 26.5 18 24.8 C16.8 22.8 18 21 20.2 21 H23.5 C26.8 21 29 18.6 29 15.5 C29 8.5 23 3.5 16 3.5 Z" fill="url(#w7Wood)" stroke="#7a4512" stroke-width="1.2"/>' +
      '<circle cx="9" cy="17" r="2.6" fill="#e2412d" stroke="#7a1a10" stroke-width=".7"/><circle cx="10.5" cy="10.5" r="2.6" fill="#ffcf2e" stroke="#8a6000" stroke-width=".7"/>' +
      '<circle cx="16.5" cy="8" r="2.6" fill="#3cb22c" stroke="#1f5d18" stroke-width=".7"/><circle cx="22.5" cy="11" r="2.6" fill="#2f8ae5" stroke="#123f80" stroke-width=".7"/>' +
      '<circle cx="23" cy="24.5" r="3" fill="#7a4512" opacity=".25"/><path d="M7 8 C10 5 14 4.5 18 5" fill="none" stroke="#fff" stroke-width="1.4" opacity=".6"/>',
    bag: '<path d="M11 11 V8.5 a5 5 0 0 1 10 0 V11" fill="none" stroke="#1a4f9c" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M5 10 H27 L25.5 29 H6.5 Z" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.2" stroke-linejoin="round"/><path d="M6.5 11.5 H25.5 L25.2 16 H6.8 Z" fill="url(#w7Shine)"/>' +
      '<circle cx="11" cy="13.5" r="1.3" fill="#0d3466"/><circle cx="21" cy="13.5" r="1.3" fill="#0d3466"/>',
    addon: '<path d="M4 9 H11 C10 6.5 11.2 4 14 4 S18 6.5 17 9 H24 V15.5 C26.5 14.5 29 15.7 29 18.5 S26.5 22.5 24 21.5 V28 H4 Z" fill="url(#w7Green)" stroke="#185f12" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M5.5 10.5 H11.8 L12.5 9 M15.5 9 L16.2 10.5 H22.5 V14 L5.5 15 Z" fill="url(#w7Shine)"/>',
    user: '<circle cx="16" cy="10.5" r="6.2" fill="url(#w7Skin)" stroke="#a86b3a" stroke-width="1.1"/><path d="M10 9.5 C10 4.5 22 4.5 22 9.5 C20 7.5 12 7.5 10 9.5 Z" fill="#7a4a1e"/>' +
      '<path d="M4.5 29 C4.5 21 10 18 16 18 S27.5 21 27.5 29 Z" fill="url(#w7Shirt)" stroke="#123f80" stroke-width="1.1"/><path d="M8 23 C10 20.5 13 19.5 16 19.5 S22 20.5 24 23 Z" fill="url(#w7Shine)"/>',
    trophy: '<path d="M9 4 H23 V11 a7 7 0 0 1 -14 0 Z" fill="url(#w7Gold)" stroke="#9a6000" stroke-width="1.2"/>' +
      '<path d="M9 6.5 H5 V9 a5 5 0 0 0 5 5 M23 6.5 H27 V9 a5 5 0 0 1 -5 5" fill="none" stroke="#c58a00" stroke-width="2"/>' +
      '<path d="M14 17.5 H18 V22 H14 Z" fill="url(#w7Gold)" stroke="#9a6000"/><path d="M9.5 22 H22.5 L24 28 H8 Z" fill="url(#w7Wood)" stroke="#6b3a10" stroke-linejoin="round"/>' +
      '<path d="M10.5 5.5 H15 V12 C12 12 10.5 10 10.5 8 Z" fill="url(#w7Shine)"/>',
    warning: '<path d="M16 3.5 L29.5 27.5 H2.5 Z" fill="url(#w7Gold)" stroke="#9a6000" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M16 6.5 L25 22 H7 Z" fill="url(#w7Shine)" opacity=".5"/><path d="M16 11 V19.5" stroke="#3a2600" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="23.6" r="1.8" fill="#3a2600"/>',
    check: '<circle cx="16" cy="16" r="13" fill="url(#w7Green)" stroke="#185f12" stroke-width="1.2"/><path d="M5 13 a11 9 0 0 1 22 0 Z" fill="url(#w7Shine)"/>' +
      '<path d="M9.5 16.5 L14 21 L22.5 11.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    error: '<circle cx="16" cy="16" r="13" fill="url(#w7Red)" stroke="#7a1208" stroke-width="1.2"/><path d="M5 13 a11 9 0 0 1 22 0 Z" fill="url(#w7Shine)"/>' +
      '<path d="M11 11 L21 21 M21 11 L11 21" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>',
    folder: '<path d="M3 8 a1.5 1.5 0 0 1 1.5-1.5 H12 L14.5 9 H27.5 a1.5 1.5 0 0 1 1.5 1.5 V26 H3 Z" fill="#d89a1c" stroke="#9a6400" stroke-width="1.1"/>' +
      '<path d="M2.5 13 H29.5 L28 27 H4 Z" fill="url(#w7Folder)" stroke="#9a6400" stroke-width="1.1" stroke-linejoin="round"/><path d="M3.5 14 H28.5 L28.2 17 H3.8 Z" fill="url(#w7Shine)"/>',
    refresh: '<path d="M25.5 12.5 A10 10 0 0 0 7.5 10.5" fill="none" stroke="url(#w7Green)" stroke-width="4.2" stroke-linecap="round"/><path d="M27.5 5 L26.5 14 L18.5 12 Z" fill="#2f9a24" stroke="#185f12"/>' +
      '<path d="M6.5 19.5 A10 10 0 0 0 24.5 21.5" fill="none" stroke="url(#w7Blue)" stroke-width="4.2" stroke-linecap="round"/><path d="M4.5 27 L5.5 18 L13.5 20 Z" fill="#2476cf" stroke="#10407e"/>',
    play: '<circle cx="16" cy="16" r="13" fill="url(#w7Green)" stroke="#185f12" stroke-width="1.2"/><path d="M5 13 a11 9 0 0 1 22 0 Z" fill="url(#w7Shine)"/><path d="M12.5 9.5 L23 16 L12.5 22.5 Z" fill="#fff"/>',
    signout: '<path d="M5 3.5 H19 V28.5 H5 Z" fill="url(#w7Wood)" stroke="#6b3a10" stroke-width="1.2"/><circle cx="16" cy="16.5" r="1.3" fill="#ffd84a" stroke="#7a4a00" stroke-width=".6"/>' +
      '<path d="M19 16 H28 M24.5 12 L28.5 16 L24.5 20" fill="none" stroke="#c8322c" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    globe: '<circle cx="16" cy="16" r="13" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.2"/>' +
      '<path d="M9 8 C12 9 11 12 14 13 S13 18 10 18 S6 21 7 24 M20 5.5 C19 8 21 9 23 9.5 S26 13 24 15 S21 19 23 22" fill="none" stroke="#5fcf4a" stroke-width="3" stroke-linecap="round" opacity=".9"/>' +
      '<path d="M5 13 a11 9 0 0 1 22 0 Z" fill="url(#w7Shine)"/>',
    bell: '<path d="M16 3.5 a2 2 0 0 1 2 2 V6.5 C22.5 7.5 24.5 11 24.5 15.5 V20.5 L27.5 24.5 H4.5 L7.5 20.5 V15.5 C7.5 11 9.5 7.5 14 6.5 V5.5 a2 2 0 0 1 2-2 Z" fill="url(#w7Gold)" stroke="#9a6000" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M12.5 26 a3.5 3.5 0 0 0 7 0 Z" fill="#c58a00" stroke="#9a6000"/><path d="M10 15 C10 11 12 9 16 8.5 C13 10 12 12.5 12 16 Z" fill="url(#w7Shine)"/>',
    gear: '<path d="M14 2.5 H18 L18.7 6.2 L21.7 7.4 L24.8 5.3 L27.6 8.1 L25.5 11.2 L26.7 14.2 L30.4 14.9 V18.9 L26.7 19.6 L25.5 22.6 L27.6 25.7 L24.8 28.5 L21.7 26.4 L18.7 27.6 L18 31.3 H14 L13.3 27.6 L10.3 26.4 L7.2 28.5 L4.4 25.7 L6.5 22.6 L5.3 19.6 L1.6 18.9 V14.9 L5.3 14.2 L6.5 11.2 L4.4 8.1 L7.2 5.3 L10.3 7.4 L13.3 6.2 Z" transform="translate(0 -0.9)" fill="url(#w7Steel)" stroke="#5d6873" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<circle cx="16" cy="16" r="5" fill="#eef2f6" stroke="#5d6873" stroke-width="1.1"/><path d="M6 12 C8 7 12 5 16 5 C12 7 9 9 8 13 Z" fill="url(#w7Shine)"/>',
    help: '<circle cx="16" cy="16" r="13" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.2"/><path d="M5 13 a11 9 0 0 1 22 0 Z" fill="url(#w7Shine)"/>' +
      '<path d="M12 12.5 a4 4 0 1 1 5.5 3.7 C16.4 16.7 16 17.5 16 19" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="23.5" r="1.9" fill="#fff"/>',
    save: '<path d="M4 5.5 a1.5 1.5 0 0 1 1.5-1.5 H23 L28 9 V26.5 a1.5 1.5 0 0 1 -1.5 1.5 H5.5 A1.5 1.5 0 0 1 4 26.5 Z" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.2"/>' +
      '<rect x="9" y="4" width="13" height="8" fill="url(#w7Steel)" stroke="#5d6873" stroke-width=".8"/><rect x="18" y="5.5" width="2.5" height="5" fill="#2f3b47"/>' +
      '<rect x="8" y="16" width="16" height="12" rx="1" fill="url(#w7Paper)" stroke="#7d93ad" stroke-width=".8"/><path d="M10.5 19.5 H21.5 M10.5 22.5 H21.5 M10.5 25.5 H18" stroke="#9fb3c9" stroke-width="1.2"/>',
    gamepad: '<path d="M9 9 H23 C27.5 9 30 13 30 18.5 C30 23.5 27.5 26 25 26 C22.5 26 21.5 22.5 19.5 21.5 H12.5 C10.5 22.5 9.5 26 7 26 C4.5 26 2 23.5 2 18.5 C2 13 4.5 9 9 9 Z" fill="url(#w7Steel)" stroke="#4d5966" stroke-width="1.2"/>' +
      '<path d="M8.5 13.5 V19.5 M5.5 16.5 H11.5" stroke="#2f3b47" stroke-width="2.6" stroke-linecap="round"/><circle cx="22" cy="14.5" r="1.9" fill="#3cb22c" stroke="#185f12" stroke-width=".6"/>' +
      '<circle cx="25.5" cy="18" r="1.9" fill="#e2412d" stroke="#7a1208" stroke-width=".6"/><circle cx="18.5" cy="18" r="1.9" fill="#2f8ae5" stroke="#10407e" stroke-width=".6"/><circle cx="22" cy="21.5" r="1.9" fill="#ffcf2e" stroke="#8a6000" stroke-width=".6"/>' +
      '<path d="M6 11.5 C9 10 23 10 26 11.5 L25 13 H7 Z" fill="url(#w7Shine)"/>',
    search: '<circle cx="13" cy="13" r="9" fill="url(#w7Paper)" stroke="#3d5f86" stroke-width="2.6"/><circle cx="13" cy="13" r="6.5" fill="#cfe7ff" opacity=".7"/>' +
      '<path d="M9 9.5 a5 5 0 0 1 6 -1.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M19.5 19.5 L28 28" stroke="url(#w7Wood)" stroke-width="5" stroke-linecap="round"/><path d="M19.5 19.5 L28 28" stroke="#6b3a10" stroke-width="1" stroke-linecap="round" opacity=".5"/>',
    picture: '<rect x="3" y="5" width="26" height="22" rx="1.5" fill="url(#w7Paper)" stroke="#6d84a0" stroke-width="1.2"/><rect x="5.5" y="7.5" width="21" height="17" fill="url(#w7Blue)" opacity=".85"/>' +
      '<circle cx="21.5" cy="12" r="2.6" fill="#fff4a8"/><path d="M5.5 24.5 L12 15 L17 21 L20 18 L26.5 24.5 Z" fill="url(#w7Green)" stroke="#185f12" stroke-width=".6"/>',
    film: '<rect x="3" y="6" width="26" height="20" rx="2" fill="#2b3440" stroke="#11161c" stroke-width="1.1"/><rect x="7" y="9" width="18" height="14" rx="1" fill="url(#w7Blue)"/>' +
      '<path d="M4.5 8 h1.5 M4.5 12 h1.5 M4.5 16 h1.5 M4.5 20 h1.5 M4.5 24 h1.5 M26 8 h1.5 M26 12 h1.5 M26 16 h1.5 M26 20 h1.5 M26 24 h1.5" stroke="#dfe6ee" stroke-width="2"/>' +
      '<path d="M13.5 12.5 L19.5 16 L13.5 19.5 Z" fill="#fff"/><path d="M7 9 H25 V13 H7 Z" fill="url(#w7Shine)"/>',
    news: '<path d="M6 5 H28 V25 a2.5 2.5 0 0 1 -2.5 2.5 H6.5 A2.5 2.5 0 0 1 4 25 V11 H6 Z" fill="url(#w7Paper)" stroke="#6d84a0" stroke-width="1.2"/><path d="M6 11 V25 a1.5 1.5 0 0 1 -3 0" fill="none" stroke="#6d84a0"/>' +
      '<rect x="9" y="8.5" width="15.5" height="4" fill="#c8322c"/><rect x="9" y="15" width="7" height="6" fill="url(#w7Blue)"/><path d="M18 15.5 H25 M18 18.5 H25 M9 23.5 H25" stroke="#8fa3bb" stroke-width="1.5"/>',
    book: '<path d="M5 5 H22 a3 3 0 0 1 3 3 V28 H8 a3 3 0 0 1 -3 -3 Z" fill="url(#w7Red)" stroke="#7a1208" stroke-width="1.1"/><path d="M8 24 H25 V28 H8 a2 2 0 0 1 0 -4 Z" fill="url(#w7Paper)" stroke="#7a1208" stroke-width=".9"/>' +
      '<rect x="10" y="9" width="11" height="5" rx="1" fill="#ffe7a8" stroke="#a06400" stroke-width=".6"/><path d="M6.5 6.5 H21 V9 H6.5 Z" fill="url(#w7Shine)"/>',
    flask: '<path d="M12 3.5 H20 M13.5 3.5 V12 L5.5 25 a2.2 2.2 0 0 0 1.9 3.3 H24.6 a2.2 2.2 0 0 0 1.9 -3.3 L18.5 12 V3.5" fill="url(#w7Paper)" stroke="#5d6873" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M9.5 19 H22.5 L26 25 a1.6 1.6 0 0 1 -1.4 2.4 H7.4 A1.6 1.6 0 0 1 6 25 Z" fill="url(#w7Green)"/><circle cx="13" cy="22.5" r="1.4" fill="#d9ffcf"/><circle cx="18" cy="24.5" r="1" fill="#d9ffcf"/><circle cx="16.5" cy="20.8" r=".8" fill="#d9ffcf"/>',
    cap: '<path d="M16 6 L30 12.5 L16 19 L2 12.5 Z" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 16 V22 C8 25 24 25 24 22 V16 L16 19.5 Z" fill="#1d3f6e" stroke="#0b2140"/>' +
      '<path d="M27 13.5 V21" stroke="#ffcf2e" stroke-width="1.6"/><circle cx="27" cy="22.5" r="1.8" fill="url(#w7Gold)" stroke="#9a6000" stroke-width=".6"/><path d="M6 12 L16 7.5 L26 12" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/>',
    map: '<path d="M3 7 L11 4 L21 7 L29 4 V25 L21 28 L11 25 L3 28 Z" fill="url(#w7Paper)" stroke="#6d84a0" stroke-width="1.1" stroke-linejoin="round"/><path d="M11 4 V25 M21 7 V28" stroke="#9fb3c9"/>' +
      '<path d="M4 18 C9 15 12 20 16 17 S24 13 28 15" fill="none" stroke="#2f8ae5" stroke-width="2"/><path d="M19 9 a3.5 3.5 0 0 1 7 0 C26 12 22.5 16 22.5 16 S19 12 19 9 Z" fill="url(#w7Red)" stroke="#7a1208" stroke-width=".8"/><circle cx="22.5" cy="9" r="1.2" fill="#fff"/>',
    clock: '<circle cx="16" cy="16" r="13" fill="url(#w7Paper)" stroke="#3d5f86" stroke-width="2"/><circle cx="16" cy="16" r="10.5" fill="#fff"/>' +
      '<path d="M16 9 V16 L21 19" fill="none" stroke="#1d3f6e" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="1.4" fill="#c8322c"/><path d="M6.5 11 a10 8 0 0 1 19 0" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>',
    tools: '<path d="M21.5 3.5 a6.5 6.5 0 0 0 -6 8.8 L4.6 23.2 a2.7 2.7 0 0 0 3.8 3.8 L19.3 16.1 a6.5 6.5 0 0 0 8.8 -6 L24.5 13.7 L19.9 12.1 L18.3 7.5 Z" fill="url(#w7Steel)" stroke="#4d5966" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<circle cx="6.5" cy="25.1" r="1.2" fill="#4d5966"/>',
    health: '<path d="M16 28 C6 21 3 15.5 3 11 a6.5 6.5 0 0 1 13 -2 a6.5 6.5 0 0 1 13 2 C29 15.5 26 21 16 28 Z" fill="url(#w7Red)" stroke="#7a1208" stroke-width="1.1"/>' +
      '<path d="M13.5 11.5 H18.5 V15 H22 V20 H18.5 V23.5 H13.5 V20 H10 V15 H13.5 Z" fill="#fff"/><path d="M6 10 a4.5 4.5 0 0 1 8 -1" fill="none" stroke="#fff" stroke-width="1.4" opacity=".6"/>',
    stickman: '<circle cx="16" cy="16" r="14" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.1"/><path d="M4 12 a12 10 0 0 1 24 0 Z" fill="url(#w7Shine)"/>' +
      '<circle cx="16" cy="8.5" r="3.2" fill="#ffcf3f"/><path d="M16 12 V19 M16 19 L12 26 M16 19 L20 26 M16 14 L21.5 17.5 M21.5 17.5 L24.5 10" stroke="#ffcf3f" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
    sun: '<circle cx="16" cy="16" r="7.5" fill="url(#w7Gold)" stroke="#c07a00" stroke-width="1.1"/><path d="M16 2 V5.5 M16 26.5 V30 M2 16 H5.5 M26.5 16 H30 M6 6 L8.5 8.5 M23.5 23.5 L26 26 M6 26 L8.5 23.5 M23.5 8.5 L26 6" stroke="#f0a400" stroke-width="2.2" stroke-linecap="round"/>',
    partsun: '<circle cx="13" cy="13" r="6.5" fill="url(#w7Gold)" stroke="#c07a00" stroke-width="1.1"/><path d="M13 1.5 V4.5 M13 21.5 V24.5 M1.5 13 H4.5 M21.5 13 H24.5 M4.9 4.9 L7 7 M19 19 L21.1 21.1 M4.9 21.1 L7 19 M19 7 L21.1 4.9" stroke="#f0a400" stroke-width="2" stroke-linecap="round"/><path d="M9 27 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Paper)" stroke="#7d8fa6" stroke-width="1.2"/><path d="M10 17 a6 6 0 0 1 12 -2" fill="none" stroke="#fff" stroke-width="1.6"/>',
    cloud: '<path d="M9 27 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Paper)" stroke="#7d8fa6" stroke-width="1.2"/><path d="M10 17 a6 6 0 0 1 12 -2" fill="none" stroke="#fff" stroke-width="1.6"/>',
    fog: '<path d="M9 27 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Paper)" stroke="#7d8fa6" stroke-width="1.2"/><path d="M10 17 a6 6 0 0 1 12 -2" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M4 29 H26 M8 31 H22" stroke="#9fb0c4" stroke-width="1.8" stroke-linecap="round"/>',
    rain: '<path d="M9 23 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Steel)" stroke="#5d6873" stroke-width="1.2"/><path d="M11 25 L9 30 M17 25 L15 30 M23 25 L21 30" stroke="#2f8ae5" stroke-width="2.2" stroke-linecap="round"/>',
    snow: '<path d="M9 23 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Steel)" stroke="#5d6873" stroke-width="1.2"/><circle cx="10" cy="27.5" r="1.6" fill="#fff" stroke="#9fb0c4" stroke-width=".6"/><circle cx="16" cy="29.5" r="1.6" fill="#fff" stroke="#9fb0c4" stroke-width=".6"/><circle cx="22" cy="27.5" r="1.6" fill="#fff" stroke="#9fb0c4" stroke-width=".6"/>',
    storm: '<path d="M9 23 a6 6 0 0 1 -0.5 -12 a8 8 0 0 1 15.5 -1.5 a6.5 6.5 0 0 1 1 13.5 Z" fill="url(#w7Steel)" stroke="#5d6873" stroke-width="1.2"/><path d="M17 21 L12.5 27 H16 L13.5 31.5 L20.5 25 H17 L19.5 21 Z" fill="url(#w7Gold)" stroke="#9a6000" stroke-width=".7" stroke-linejoin="round"/>',
    drop: '<path d="M16 3 C16 3 6.5 14 6.5 20 a9.5 9.5 0 0 0 19 0 C25.5 14 16 3 16 3 Z" fill="url(#w7Blue)" stroke="#10407e" stroke-width="1.1"/><path d="M11 19 a5 5 0 0 0 3 5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>',
    speaker: '<path d="M4 12 H9 L16 6 V26 L9 20 H4 Z" fill="url(#w7Steel)" stroke="#4d5966" stroke-width="1.1" stroke-linejoin="round"/><path d="M20 11 a7 7 0 0 1 0 10 M23.5 7.5 a12 12 0 0 1 0 17" fill="none" stroke="#2f8ae5" stroke-width="2.2" stroke-linecap="round"/>',
    gift: '<rect x="4" y="12" width="24" height="16" rx="1.5" fill="url(#w7Red)" stroke="#7a1208" stroke-width="1.1"/><rect x="3" y="9" width="26" height="5" rx="1.2" fill="url(#w7Red)" stroke="#7a1208"/>' +
      '<path d="M14 9 H18 V28 H14 Z" fill="url(#w7Gold)" stroke="#9a6000" stroke-width=".8"/><path d="M16 9 C12 3 6 5 9 9 M16 9 C20 3 26 5 23 9" fill="none" stroke="#e5a400" stroke-width="2"/>' +
      '<rect x="4" y="10" width="24" height="2" fill="url(#w7Shine)"/>'
  };
  // Simple line icons for the modern looks (Modern Orange, Minimalist): one thin line, the look's own colour.
  var LINE = {
    star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15.5 15H18a3 3 0 0 0 3-3c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    bag: '<path d="M4 8h16l-1 12H5z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    addon: '<path d="M9 4h3a2 2 0 1 1 4 0h3v5a2 2 0 1 0 0 4v6H5v-6a2 2 0 1 0 0-4V4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.5-6 8-6s8 2 8 6"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M8 20h8M9 17h6"/>',
    warning: '<path d="M12 3l10 17H2z"/><path d="M12 10v4M12 17h.01"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    error: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    folder: '<path d="M3 6.5a1.5 1.5 0 0 1 1.5-1.5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5M4 13a8 8 0 0 0 14.5 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
    signout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
    save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M8 3v5h7V3M8 21v-6h8v6"/>',
    gamepad: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 13.5h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    picture: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4"/>',
    book: '<path d="M12 6.5C9.5 5 6.5 4.5 3.5 5v13.5c3-.5 6 0 8.5 1.5 2.5-1.5 5.5-2 8.5-1.5V5c-3-.5-6 0-8.5 1.5zM12 6.5V20"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v5"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tools: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    health: '<path d="M12 20s-8-4.5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.5 12 20 12 20z"/><path d="M8 12h2l1.5-2 2 4 1.5-2h1"/>',
    stickman: '<circle cx="12" cy="5" r="2.5"/><path d="M12 8v7M12 10l4 3M12 10l-4 3M12 15l-3 6M12 15l3 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2L19 19M5 19l1.8-1.8M17.2 6.8L19 5"/>',
    partsun: '<path d="M8 3v1.5M3 8h1.5M4.5 4.5l1 1M11.5 4.5l-1 1"/><path d="M11 9a3.5 3.5 0 0 0-6 2.5"/><path d="M7 19h10a3.5 3.5 0 0 0 .5-7A5 5 0 0 0 8 13a3 3 0 0 0-1 6z"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 11 3.5 3.5 0 0 0 7 18z"/>',
    fog: '<path d="M7 13h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 6 3.5 3.5 0 0 0 7 13zM4 17h16M6 20.5h12"/>',
    rain: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 7 3.5 3.5 0 0 0 7 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
    snow: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 7 3.5 3.5 0 0 0 7 14zM8 18h.01M12 20h.01M16 18h.01M10 21.5h.01M14 21.5h.01"/>',
    storm: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 7 3.5 3.5 0 0 0 7 14zM13 15l-3 4h4l-3 4"/>',
    drop: '<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>',
    speaker: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1.5S10 8 12 8zM12 8c1.5-3 5-3.5 5-1.5S14 8 12 8z"/>'
  };
  function lineMode() { try { return /^(orange|github)$/.test(document.documentElement.getAttribute('data-skin') || ''); } catch (e) { return false; } }
  function svg(name, size, cls) {
    if (!I[name]) return '';
    if (LINE[name] && lineMode()) {
      size = size || 16;
      return '<svg class="w7 w7line' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (size > 30 ? 1.6 : 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="vertical-align:middle;flex:none">' + LINE[name] + '</svg>';
    }
    size = size || 16;
    return '<svg class="w7' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 32 32" aria-hidden="true" focusable="false" style="vertical-align:middle;flex:none">' + DEFS + I[name] + '</svg>';
  }
  function paint(root) {
    var list = (root || document).querySelectorAll('i[data-w7]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      el.outerHTML = svg(el.getAttribute('data-w7'), +el.getAttribute('data-size') || 16, el.className);
    }
  }
  window.W7 = {svg: svg, paint: paint, names: Object.keys(I)};
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { paint(); });
    else paint();
  }
})();
