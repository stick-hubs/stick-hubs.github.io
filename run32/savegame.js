/* Save Helvetic Script code as a BluePixel game (.sl2): a tiny project with one hidden sprite that holds the code.
   Run32Game.make(code, name) -> Blob. 2D and 3D games both use .sl2. */
(function (root) {
  'use strict';
  var BG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#9fd3ff"/></svg>', BG_MD5 = 'b7af0e9fc909d1157b97f09ee922b589';
  var BLANK = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2" viewBox="0 0 2 2"></svg>', BLANK_MD5 = '19f81014b5946bd9190216b6c7db40b5';
  var KEY = [0x5a, 0x17, 0xc3, 0x2e, 0x91, 0x4b, 0xe8, 0x06, 0x7d, 0xb2, 0x39, 0xf4, 0x60, 0x0d, 0xa5, 0x8c];
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  // a zip with no compression ("stored"), which BluePixel reads fine
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
      var head = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)), name);
      offset += head.length + name.length + data.length;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function (c, i) { var a = i % 2 ? c : new Uint8Array(c); parts.push(a); cdSize += a.length; });
    parts.push(new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(cdStart), u16(0))));
    var total = parts.reduce(function (n, p) { return n + p.length; }, 0), out = new Uint8Array(total), at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function make(code, name) {
    var project = {
      targets: [
        { isStage: true, name: 'Stage', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0,
          costumes: [{ name: 'backdrop1', dataFormat: 'svg', assetId: BG_MD5, md5ext: BG_MD5 + '.svg', rotationCenterX: 240, rotationCenterY: 180 }],
          sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null },
        { isStage: false, name: 'Game', variables: {}, lists: {}, broadcasts: {}, blocks: {},
          comments: { 'stick-lab-run32-code': { blockId: null, x: -100000, y: -100000, width: 200, height: 200, minimized: true, text: '#run32\n' + code } },
          currentCostume: 0,
          costumes: [{ name: 'blank', bitmapResolution: 1, dataFormat: 'svg', assetId: BLANK_MD5, md5ext: BLANK_MD5 + '.svg', rotationCenterX: 1, rotationCenterY: 1 }],
          sounds: [], volume: 100, layerOrder: 1, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around' }
      ],
      monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'Helvetic Script', name: name || 'My Game' }
    };
    var z = zip([
      { name: 'project.json', data: JSON.stringify(project) },
      { name: BG_MD5 + '.svg', data: BG },
      { name: BLANK_MD5 + '.svg', data: BLANK }
    ]);
    var out = new Uint8Array(9 + z.length);
    out.set([83, 84, 73, 67, 75, 76, 65, 66, 2]);
    for (var i = 0; i < z.length; i++) out[9 + i] = z[i] ^ KEY[i & 15];
    return new Blob([out], { type: 'application/octet-stream' });
  }
  root.Run32Game = { make: make, zip: zip };
})(typeof window !== 'undefined' ? window : this);
