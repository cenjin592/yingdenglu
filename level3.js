(function () {
  'use strict';

  // 坐标对应微信全景图的原始尺寸。每一条线都是可以从下方穿过的落脚面。
  var lines = [
    [[0,323],[85,324],[194,317],[296,320],[326,326],[370,356],[451,367],[578,375]],
    [[205,302],[292,231],[369,226],[520,226]],
    [[121,145],[207,140],[302,145],[328,153],[372,210],[409,225]],
    [[303,116],[383,108],[420,121]],
    [[715,82],[760,110],[852,116]],
    [[651,241],[740,240],[816,233],[868,233]],
    [[528,307],[610,304],[704,292],[744,296]],
    [[538,399],[561,433],[604,446],[646,442],[678,421]],
    [[673,409],[739,406],[810,405],[835,415]],
    [[812,373],[838,367],[872,369]],
    [[881,365],[904,365]], [[913,347],[940,346]], [[954,324],[981,323]], [[996,301],[1020,301]],
    [[1040,298],[1074,297]], [[1061,251],[1091,245],[1140,247]],
    [[1019,375],[1045,369],[1064,371]],
    [[908,432],[945,430]],
    [[975,500],[1006,496],[1026,500]],
    [[1231,317],[1295,316],[1343,311],[1385,307]],
    [[1135,390],[1170,401],[1206,400],[1232,387],[1270,344]],
    [[1383,232],[1441,232],[1509,216],[1572,217],[1666,215],[1741,224]],
    [[1737,160],[1815,159],[1872,168],[1934,173],[1980,199],[2011,209]],
    [[1974,212],[2010,205],[2053,155],[2075,144],[2171,144]],
    [[1992,211],[2019,213],[2058,242],[2093,269],[2120,274]],
    [[1842,319],[1906,313],[1971,290],[2034,283],[2101,274],[2171,276]],
    [[145,448],[214,448],[273,446],[322,453]],
    [[248,534],[346,532],[416,537],[501,533],[611,534]],
    [[600,595],[650,588],[669,594]], [[653,624],[696,620]],
    [[687,655],[732,648],[766,651]],
    [[843,519],[882,543],[923,553],[970,550],[988,531]],
    [[1147,493],[1200,488],[1257,490],[1290,474],[1354,469]],
    [[1202,539],[1233,533],[1250,535]],
    [[1340,590],[1374,586]], [[1368,551],[1409,549]],
    [[1406,521],[1428,522]], [[1447,506],[1473,506]],
    [[1490,485],[1516,485]], [[1517,467],[1538,467]],
    [[1553,456],[1588,450],[1652,457]],
    [[1657,521],[1696,517],[1724,520]],
    [[1687,496],[1735,519],[1773,533],[1824,535],[1867,523],[1906,504]],
    [[1682,447],[1706,446]], [[1724,429],[1749,429]],
    [[1768,411],[1835,408],[1889,413]],
    [[1878,485],[1956,483]],
    [[1946,412],[2007,407],[2090,414],[2171,403]]
  ];
  var platforms = lines.map(function (points, index) {
    return { points: points, left: points[0][0], right: points[points.length - 1][0], index: index };
  });
  var width = 2172, height = 724, gravity = 2430;
  var monkeyJump = 925, links, distances = [];
  var checkpoints = [
    { x: 117, platform: platforms[0] },
    { x: 1102, platform: platforms[15] },
    { x: 1554, platform: platforms[21] },
    { x: 1955, platform: platforms[25] }
  ];

  function surfaceY(platform, x) {
    if (!platform || x < platform.left || x > platform.right) return null;
    var points = platform.points;
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      if (x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    }
    return null;
  }

  function landing(x0, y0, x, y, ignoreDisabled) {
    var best = null, first = 2;
    for (var i = 0; i < platforms.length; i++) {
      var platform = platforms[i];
      if ((!ignoreDisabled && platform.disabled) || x < platform.left || x > platform.right) continue;
      var points = platform.points;
      for (var j = 1; j < points.length; j++) {
        var a = points[j - 1], b = points[j];
        if (Math.max(x0, x) < a[0] || Math.min(x0, x) > b[0]) continue;
        var slope = (b[1] - a[1]) / (b[0] - a[0]);
        var gap = a[1] + slope * (x0 - a[0]) - y0;
        var closing = y - y0 - slope * (x - x0);
        if (gap < -0.001 || closing <= 0) continue;
        var t = Math.max(0, gap) / closing;
        var crossX = x0 + (x - x0) * t;
        if (t <= 1 && t < first && crossX >= a[0] && crossX <= b[0]) {
          first = t; best = platform;
        }
      }
    }
    return best;
  }

  function move(body, dx, dt, lift, drop) {
    var x0 = body.x;
    body.x = Math.max(8, Math.min(width - 8, body.x + dx));
    if (lift || drop) {
      body.platform = null;
      body.vy = lift ? -lift : 45;
      if (drop) body.footY += 3;
    }
    var floor = body.platform && !body.platform.disabled ? surfaceY(body.platform, body.x) : null;
    if (floor !== null) {
      body.footY = floor;
      body.vy = 0;
    } else {
      if (body.platform) {
        // 接上与台阶相接、同高的路面，越过崖缘时自然下落。
        for (var i = 0; i < platforms.length; i++) {
          var join = platforms[i].disabled ? null : surfaceY(platforms[i], body.x);
          if (join === null || Math.abs(join - body.footY) > 6) continue;
          body.platform = platforms[i]; body.lastPlatform = platforms[i];
          body.footY = join; body.vy = 0; body.onGround = true;
          return;
        }
      }
      body.platform = null;
      body.vy += gravity * dt;
      var y = body.footY + body.vy * dt;
      if (body.vy >= 0) body.platform = landing(x0, body.footY, body.x, y);
      if (body.platform) {
        body.footY = surfaceY(body.platform, body.x);
        body.vy = 0;
      } else {
        body.footY = y;
      }
    }
    body.onGround = body.platform !== null;
    if (body.onGround) body.lastPlatform = body.platform;
  }

  function supportBelow(x, y) {
    var nearest = null;
    for (var i = 0; i < platforms.length; i++) {
      var floor = platforms[i].disabled ? null : surfaceY(platforms[i], x);
      if (floor !== null && floor >= y - 1 && (nearest === null || floor < nearest)) nearest = floor;
    }
    return nearest;
  }

  function spawnNear(hero, side) {
    var target = hero.x + side * 285, best = null, bestScore = Infinity;
    for (var i = 0; i < platforms.length; i++) {
      var p = platforms[i];
      if (p.disabled || p.right - p.left < 46) continue;
      var x = Math.max(p.left + 16, Math.min(p.right - 16, target));
      var dx = (x - hero.x) * side;
      var y = surfaceY(p, x);
      if (dx < 140 || dx > 440 || Math.abs(y - hero.footY) > 151) continue;
      var score = Math.abs(x - target) + Math.abs(y - hero.footY) * 1.7;
      if (score < bestScore) {
        best = {x: x, y: y, platform: p}; bestScore = score;
      }
    }
    return best;
  }

  function buildLinks() {
    var velocities = [-320,-238,-156,0,156,238,320], dt = 1 / 60;
    links = platforms.map(function (platform) {
      var routes = [];
      var count = Math.max(1, Math.ceil((platform.right - platform.left - 10) / 61));
      for (var i = 0; i <= count; i++) {
        var from = platform.left + 5 + (platform.right - platform.left - 10) * i / count;
        for (var j = 0; j < velocities.length; j++) {
          var vx = velocities[j], x = from, y = surfaceY(platform, x), vy = -monkeyJump;
          for (var frame = 0; frame < 76; frame++) {
            var oldX = x, oldY = y;
            x += vx * dt; vy += gravity * dt; y += vy * dt;
            if (x < 8 || x > width - 8 || y > height + 70) break;
            var hit = vy >= 0 ? landing(oldX, oldY, x, y, true) : null;
            if (!hit) continue;
            if (hit !== platform && x > hit.left + 5 && x < hit.right - 5) {
              routes.push({ from: from, vx: vx, to: hit.index, x: x });
            }
            break;
          }
        }
      }
      return routes;
    });
  }

  function routeTo(platform, target, x, targetX) {
    if (!target || target === platform) return null;
    if (!links) buildLinks();
    var distance = distances[target.index];
    if (!distance) {
      distance = platforms.map(function () { return Infinity; });
      distance[target.index] = 0;
      var queue = [target.index];
      for (var i = 0; i < queue.length; i++) {
        var at = queue[i];
        for (var j = 0; j < links.length; j++) {
          if (distance[j] === Infinity && links[j].some(function (link) { return link.to === at; })) {
            distance[j] = distance[at] + 1;
            queue.push(j);
          }
        }
      }
      distances[target.index] = distance;
    }
    var best = null, bestScore = Infinity;
    links[platform.index].forEach(function (link) {
      var score = distance[link.to] * 280 + Math.abs(x - link.from) + Math.abs(targetX - link.x) * 0.14;
      if (!platforms[link.to].disabled && distance[link.to] < distance[platform.index] && score < bestScore) {
        best = link; bestScore = score;
      }
    });
    return best;
  }

  window.CliffLevel = {
    name: '第三关 · 猴影天堑',
    bg: 'bg3', w: width, h: height, zoom: 0.88, goal: 2068, foes: [],
    platforms: platforms, checkpoints: checkpoints, exit: platforms[23],
    trail: [[408,0],[664,5],[771,5],[1081,15],[1102,15],[1405,21],[1715,21],[2013,23],[2107,23]],
    speed: 365, jump: 1030, monkeyJump: monkeyJump,
    move: move, surfaceY: surfaceY, supportBelow: supportBelow,
    spawnNear: spawnNear, routeTo: routeTo
  };
})();
