// The New Haven site map, as data only. shared/map-view.js draws it.
// Coordinates are plan units; scaleX / scaleY turn them into screen units.
window.HAVEN_MAP = {
  viewBox: '0 0 1720 1110',
  footnote: 'Not to scale. Front at the bottom. If a room is too full to show every name, open the list below.',
  examplePlanName: 'e.g. Calm Nook idea',
  // Order used in the room list, published plans and copied text.
  roomOrder: ['room1', 'room2', 'room3', 'room4', 'room5', 'room6', 'terrace', 'yardA', 'yardB', 'yardC1', 'yardC2', 'yardC3', 'yardD', 'yardE'],
  // Old zone ids still found in earlier published plans and saved drafts.
  renamedZones: { yardC: 'yardC1' },
  scaleX: [[16,20],[114,128],[124,140],[233,290],[260,330],[334,530],[413,750],[459,880],[479,962],[483,1000],[544,1200],[570,1430],[586,1455],[698,1690]],
  scaleY: [[17,10],[35,60],[81,290],[100,335],[112,364],[144,455],[145,457],[180,535],[200,587],[207,675],[215,732],[233,781],[249,815],[439,1075]],
  // kind: yard | room | terrace | strip. drop: true means dogs can be placed there.
  // rect or box = [left, top, right, bottom]; poly = outline points.
  zones: [
    { id: 'yardA', name: 'The Wiggle Club', kind: 'yard', drop: true, poly: [[24,112],[114,100],[233,100],[233,249],[114,249],[16,215]], box: [34,118,228,246] },
    { id: 'yardB', name: 'Hideaway', kind: 'yard', drop: true, poly: [[124,17],[413,17],[413,35],[260,35],[260,100],[124,100]], green: [[124,17],[233,17],[233,100],[124,100]], box: [126,19,231,98] },
    { id: 'yardD', name: 'Paddock', kind: 'yard', drop: true, poly: [[486,249],[570,249],[586,439],[469,439]], box: [492,252,568,436], note: 'continues ↓' },
    { id: 'yardE', name: 'Coffee Grove', kind: 'yard', drop: true, poly: [[570,233],[698,233],[698,439],[586,439],[570,249]], box: [592,240,694,436], note: 'continues ↓' },
    { id: 'yardC1', name: 'Welcome Zone', kind: 'strip', drop: true, box: [262,209,411,247] },
    { id: 'yardC2', name: 'Sun Deck', kind: 'strip', drop: true, box: [415,209,542,247] },
    { id: 'yardC3', name: 'The Starboard', kind: 'strip', drop: true, box: [546,84,568,205] },
    { id: 'room3', name: 'The Cubhouse', kind: 'room', drop: true, rect: [260,35,334,145] },
    { id: 'room2', name: 'The Nook', kind: 'room', drop: true, rect: [260,145,334,207] },
    { id: 'room1', name: 'The Hearth', kind: 'room', drop: true, rect: [334,35,413,180] },
    { id: 'terrace', name: 'Terrace', kind: 'terrace', drop: true, rect: [334,180,413,207] },
    { id: 'wc', name: 'W.C.', kind: 'room', rect: [413,35,459,81] },
    { id: 'storage', name: 'Storage', kind: 'room', rect: [459,35,479,81], short: 'S' },
    { id: 'room6', name: 'The Cove', kind: 'room', drop: true, rect: [479,35,544,81] },
    { id: 'room5', name: 'The Den', kind: 'room', drop: true, rect: [413,81,483,144] },
    { id: 'room4', name: 'The Nest', kind: 'room', drop: true, rect: [413,144,483,207] },
    { id: 'kitchen', name: 'Kitchen', kind: 'room', rect: [483,81,544,207] }
  ],
  paving: [[233,17],[557,17],[557,79],[570,79],[570,249],[233,249]],
  stairs: { x: [234, 259], y: [150,158,165,173,180,188] },
  outlines: [[360,253,388,260], [360,262,388,269]],
  gates: [[[23,128],[21,150]],[[204,100],[223,100]],[[233,200],[260,200]],[[260,217],[260,245]],[[544,79],[557,79]],
    [[570,212],[570,230]],[[570,236],[570,247]],[[551,249],[567,249]],[[360,249],[388,249]]],
  doors: [[[260,124],[260,133]],[[334,120],[334,129]],[[334,158],[334,167]],[[350,180],[365,180]],[[413,42],[413,51]],
    [[463,35],[475,35]],[[544,64],[544,73]],[[413,94],[413,103]],[[483,93],[483,102]],[[544,93],[544,102]],[[413,156],[413,165]]],
  // Fences and gates that are planned but not built yet.
  planned: {
    lines: [
      { line: [[413,17],[413,35]] }, { line: [[413,207],[413,249]] }, { line: [[233,100],[260,100]] },
      { line: [[544,207],[544,222]] }, { line: [[544,222],[544,234]], gate: true }, { line: [[544,234],[544,249]] }
    ],
    badges: [{ x: 246, y: 58, dy: -4, n: '1' }, { x: 534, y: 238, n: '2' }, { x: 413, y: 249, dy: 20, n: '3' }]
  },
  // y is in plan units; svgY is already in screen units.
  labels: [
    { text: 'Pawpath', x: 300, svgY: 45, anchor: 'middle' }, { text: 'Cove Alley', x: 480, svgY: 45, anchor: 'middle' },
    { text: 'Driveway →', x: 150, y: 295, anchor: 'start' }, { text: 'Parking lot ↓', x: 379, y: 315, anchor: 'middle' }
  ]
};
