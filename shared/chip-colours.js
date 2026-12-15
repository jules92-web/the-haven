// Dog name chip colours, from Jason Sadek's pool of 100 (see reference/colours.md).
// Each dog keeps one colour everywhere, on every visit. The table below was chosen so that dogs
// likely to share a room look clearly different. Don't reshuffle it: people learn the colours.
// A new dog gets a colour automatically from the unused ones; add a line only to choose it yourself.
(function () {
  var H = window.Haven;
  var POOL = [
    '#A8C686', '#B8D49A', '#8FBC8F', '#C4D6A4', '#9DBF70', '#D0DEA0', '#A3B899', '#B6C98B', '#85B59D', '#C5D9B7',
    '#B5B76B', '#C8C77E', '#A6AC65', '#D4D49B', '#BFC58F', '#9DAA79', '#D9DDB5', '#C5C092', '#ACB58C', '#D0D59A',
    '#E3C16F', '#D6AC50', '#F0D58C', '#C9A45D', '#E8C88A', '#DDBB77', '#E9D6A3', '#C4AD75', '#F1DF9B', '#D5B35C',
    '#F4E5C2', '#E5D2AD', '#D8C3A5', '#F0DCC9', '#CBB89D', '#EADCC8', '#F5EBD8', '#DCCBA7', '#D5C5B5', '#E7D5B9',
    '#D69A7B', '#C8876C', '#E0AD91', '#BC8068', '#D9A18C', '#E8B79B', '#C99578', '#DDAF83', '#C48E7F', '#E6C0A8',
    '#D8A5AC', '#E7BEC3', '#C98F9E', '#DDB2A5', '#EAC8D0', '#C9A1B0', '#D5A0B7', '#E0B5C8', '#D6B9B2', '#EBCFC5',
    '#A4BDB0', '#B9CEC0', '#91B3A4', '#C7D9CC', '#A5C8B5', '#9FB7B6', '#B5CCC9', '#88B5AC', '#C0D6C3', '#AFC3B0',
    '#83B9BF', '#A2C9D0', '#91B5CC', '#B2CDD9', '#79A9B6', '#A8C3D8', '#8EBFCF', '#B8D5DF', '#92AFC3', '#A3C8C4',
    '#B7A7CF', '#C9B8DC', '#A99BBE', '#D6C9E3', '#BDAAC1', '#C7B4D0', '#B1A5D4', '#D4B9D2', '#B7B4D1', '#DAD0E8',
    '#E9AD8F', '#F2C3A0', '#D99B91', '#F0B7A7', '#E5A47D', '#F4D0B2', '#DDA3A0', '#EDC4A9', '#E8B4BC', '#F2D4C4'
  ];
  // dog name (lower case, without anything in brackets): position in POOL
  var TABLE = {
    "benny": 84, "bhindi": 62, "bipsie": 26, "blackie": 93, "blondie": 15, "bravo": 87,
    "brownie": 73, "bubu": 5, "buster": 36, "capo": 27, "cheepu": 48, "creamy": 2,
    "dingolaappi": 83, "dobby": 68, "dungeli": 74, "feevi": 11, "fumblebee": 91, "gunita": 85,
    "holly": 9, "houdini": 43, "ivy": 21, "jackie": 95, "jibbu": 10, "jimmy": 72,
    "jinu": 57, "julia": 40, "julie": 63, "jungle dog": 1, "kanji": 24, "karimbi": 99,
    "karuppan": 92, "kerputti": 77, "kokku": 81, "kunjamma": 67, "kunjappan": 23, "kurumban": 96,
    "laddu": 16, "lechu": 88, "lemmu": 34, "loobu": 20, "lulu": 0, "lumbi": 46,
    "maapan": 82, "mandi": 70, "mavi": 30, "meela": 18, "mooben": 94, "moofy": 54,
    "muffin": 76, "ninja": 28, "paappi": 6, "panda": 35, "peethu": 98, "peter": 71,
    "plaabu": 80, "plumby": 25, "pulumpatti": 7, "pumbi": 33, "puppy black paws": 41, "puppy white paws": 55,
    "pupsy": 22, "quimby": 75, "raja": 64, "rani": 4, "rava": 97, "roofy": 50,
    "simba": 13, "socru": 79, "stella": 86, "sundari": 29, "tafari": 44, "tamu": 3,
    "teddy": 65, "teety": 56, "telly": 89, "temba": 90, "timmy": 12, "valad girl": 69,
    "veebukka": 78, "vellu": 52, "vicky": 47, "zira blackwave": 19, "zulu": 8, "zuumba": 59
  };
  var used = {};
  Object.keys(TABLE).forEach(function (n) { used[TABLE[n]] = true; });
  var spare = POOL.map(function (c, i) { return i; }).filter(function (i) { return !used[i]; });

  H.chipColour = function (name) {
    var key = H.short(name).toLowerCase();
    // A renamed dog keeps the colour of its earlier name (the first one in the "Old Name" column that has one).
    if (!Object.prototype.hasOwnProperty.call(TABLE, key) && H.oldNames && H.oldNames[name]) {
      var olds = H.oldNames[name].map(function (o) { return H.short(o).toLowerCase(); });
      key = olds.filter(function (o) { return Object.prototype.hasOwnProperty.call(TABLE, o); })[0] || olds[0];
    }
    if (Object.prototype.hasOwnProperty.call(TABLE, key)) return POOL[TABLE[key]];
    // Same name, same colour: worked out from the letters, so it never depends on who else is listed.
    for (var h = 2166136261, i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
    return POOL[spare.length ? spare[h % spare.length] : h % POOL.length];
  };
})();
