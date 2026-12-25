(() => {
  'use strict';
  const player = new PhotoWalk();
  player.mount(romePassage(player, {
    id:'colosseum-at-blue-hour',
    step(dt,yaw,move) {
      MuseumVisit.walk(dt,player.keys,player.navigation,yaw,move);
    }
  }));
})();
