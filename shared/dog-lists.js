// For a Haven that has no map yet: a "coming soon" note, the dog lists, and the Discussion board.
(function () {
  var H = window.Haven, $ = H.$, esc = H.esc;

  H.startComingSoon = function (opts) {
    var haven = H.haven, B = H.board, search = '';
    function card(id, title) {
      return '<section class="card"><h2>' + title + ' <span id="' + id + 'N"></span></h2><div class="dlist" id="' + id + '"></div></section>';
    }
    H.page({ title: opts.title, other: opts.other, sub: 'Who is at the ' + haven.name + ' now, and who is planned to stay.', body:
      '<div class="card soon"><strong>Map coming soon</strong><span class="small">Once the ' + esc(haven.name) + ' map is ready you will be able to drag dogs onto it and publish plans. Publishing plans is switched off until then.</span></div>' +
      '<div class="dlists">' + card('here', 'Currently here') + card('planned', 'Planned to stay here (tentative)') + card('undecided', 'Not decided yet (?)') + '</div>' +
      '<section class="card"><h2>All dogs <span id="allN"></span></h2><input type="search" id="search" placeholder="Find a dog…" aria-label="Find a dog in the full list" autocomplete="off"><div class="dlist" id="all"></div>' + H.sexLegend + '</section>' +
      B.discussionHtml() });

    function chip(n) {
      var g = H.sex(n);
      return '<span class="dchip"><i class="sx ' + g + '"></i>' + esc(H.short(n)) + '<span class="sr">, ' + H.sexWord(g) + '</span></span>';
    }
    function fill(id, dogs, empty) {
      $(id + 'N').textContent = H.dogs.length ? '(' + dogs.length + ')' : '';
      $(id).innerHTML = dogs.length ? dogs.map(chip).join('') : '<span class="small">' + (H.dogs.length ? empty : 'No dogs loaded yet.') + '</span>';
    }
    function render() {
      var q = search.trim().toLowerCase();
      fill('here', H.dogsCurrentlyHere(), 'No dog is marked as currently here.');
      fill('planned', H.dogsPlannedHere(), 'No dog is marked as planned to stay here.');
      fill('undecided', H.dogsUndecided(), 'No dog is marked with a question mark.');
      fill('all', q ? H.dogs.filter(function (n) { return n.toLowerCase().indexOf(q) >= 0; }) : H.dogs, 'No dog with that name.');
      if (q) $('allN').textContent = '';
    }
    $('search').addEventListener('input', function () { search = this.value; render(); });
    B.start(); render();
    H.poll(function () { H.loadDogs(render); B.load(); });
  };
})();
