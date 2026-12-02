/* 잔향록 — 데이터 정의 (모두 이 게임의 오리지널 설정) */
(function(){
  'use strict';

  var COL = {
    bg1:'#070a14', bg2:'#0b0f1e',
    player:'#cfc4ff', blade:'#a78bfa',
    echo:'#7dd3fc', devour:'#c084fc',
    danger:'#fb5f7a', gold:'#fbbf24', mint:'#34d399', ink:'#e8ecf8'
  };

  var ENEMY_TYPES = {
    stalker: {
      id:'stalker', name:'균열 추적자', kind:'기동형', color:'#ff6b6b', color2:'#ffb3b3',
      hp:46, atk:11, def:0, speed:118, r:15, xp:11, echo:1,
      ai:'charger', tele:0.55, dashSpeed:560, dashDist:175, recover:0.7, reach:230,
      expose:1.25, tip:'돌진 뒤 0.7초 동안 약점이 드러난다'
    },
    bombard: {
      id:'bombard', name:'잔향 포격수', kind:'원거리형', color:'#ffd166', color2:'#fff0b8',
      hp:60, atk:15, def:0, speed:44, r:17, xp:13, echo:1,
      ai:'bomber', tele:0.9, projSpeed:215, blast:76, recover:1.0, keep:210,
      expose:1.2, tip:'발사 직후 1초간 공격할 수 없다'
    },
    warden: {
      id:'warden', name:'봉인 수호자', kind:'방어형', color:'#a78bfa', color2:'#ded1ff',
      hp:124, atk:17, def:20, speed:34, r:22, xp:19, echo:2,
      ai:'warden', tele:0.75, cone:110, coneRange:125, recover:0.9,
      expose:1.4, tip:'공격 직후 0.9초 방어력이 0이 된다'
    },
    regen: {
      id:'regen', name:'재생 포식자', kind:'재생형', color:'#34d399', color2:'#b7f5d8',
      hp:92, atk:13, def:5, speed:66, r:18, xp:15, echo:1,
      ai:'brawler', tele:0.62, swipeRange:66, swipeArc:120, recover:0.8, regen:5, regenEvery:2,
      expose:1.3, tip:'공격 직후 0.8초 재생이 멈춘다'
    }
  };

  var BOSS = {
    id:'devourer', name:'기억을 삼킨 자', title:'무명의 심연 · 최종',
    hp:720, atk:14, def:15, speed:32, r:44,
    phases:[
      {hpAbove:0.66, name:'기억의 사냥', tele:1.05, dmg:10, arc:130, range:138, hits:3, gap:0.55, expose:1.3},
      {hpAbove:0.34, name:'잔향의 폭풍', tele:1.2, dmg:18, blast:82, count:3, expose:0.9},
      {hpAbove:0.0,  name:'존재의 붕괴', tele:1.0, dmg:16, beamWidth:42, beamLen:900, active:1.2, expose:1.5}
    ]
  };

  var SKILLS = {
    sever: {id:'sever', name:'절단 질주', icon:'⟫', tag:'공격', cd:6.0,
      desc:'전방으로 파고들며 200% 피해를 두 번 베고 잠깐 무적이 된다.',
      dmg:2.0, hits:2, range:190},
    burst: {id:'burst', name:'파동 폭발', icon:'✸', tag:'공격', cd:7.5,
      desc:'발밑에서 잔향을 터뜨려 주변 적에게 260% 피해를 준다.',
      dmg:2.6, radius:120},
    ward: {id:'ward', name:'역장 전개', icon:'◍', tag:'방어', cd:11,
      desc:'3초간 받는 피해 55% 감소, 맞을 때마다 잔향을 얻는다.'},
    reclaim: {id:'reclaim', name:'생체 회수', icon:'♻', tag:'회복', cd:12,
      desc:'최대 체력의 18%를 회복하고 주변을 밀쳐낸다.'},
    chain: {id:'chain', name:'사슬 균열', icon:'⚡', tag:'공격', cd:6.5,
      desc:'최대 3명을 잇달아 태워 각각 170% 피해와 경직을 준다.',
      dmg:1.7, targets:3},
    freeze: {id:'freeze', name:'시간 균열', icon:'❄', tag:'제어', cd:9,
      desc:'전장의 적을 2.6초간 55% 느리게 만든다.'}
  };

  var RELICS = [
    {id:'eye',     name:'금 간 사냥꾼의 눈', icon:'◉', r:'normal', desc:'치명타 확률 +9%'},
    {id:'heart',   name:'무음의 심장',       icon:'♡', r:'normal', desc:'회피 재사용 대기 -18%'},
    {id:'vein',    name:'역류하는 혈관',     icon:'❍', r:'normal', desc:'최대 체력 +26'},
    {id:'fragment',name:'굶주린 파편',       icon:'◆', r:'normal', desc:'적을 쓰러뜨리면 체력 2 회복'},
    {id:'resonant',name:'붉은 공명석',       icon:'◈', r:'rare',   desc:'포식 피해 +25%'},
    {id:'memory',  name:'마지막 기억',       icon:'✧', r:'rare',   desc:'체력 30% 이하일 때 주는 피해 +40%'},
    {id:'compass', name:'메아리 나침반',     icon:'◎', r:'normal', desc:'잔향 흡수 범위 +70%, 잔향 획득량 +10%'},
    {id:'frost',   name:'서리 각인',         icon:'❄', r:'rare',   desc:'공격이 적을 1.4초간 18% 느리게 한다'},
    {id:'needle',  name:'뾰족한 잔향',       icon:'⌖', r:'rare',   desc:'완벽한 회피 판정 폭 +70ms, 역습 지속 +0.4초'},
    {id:'breath',  name:'두 번째 숨결',      icon:'✦', r:'legend', desc:'한 번만, 체력 35%로 되살아난다'},
    {id:'ring',    name:'탐식의 고리',       icon:'◌', r:'rare',   desc:'포식 게이지 획득 +30%'},
    {id:'pulse',   name:'가속하는 심박',     icon:'⋙', r:'normal', desc:'공격 속도 +14%'},
    {id:'claw',    name:'섯빛 발톱',         icon:'✶', r:'normal', desc:'공격력 +12%'},
    {id:'trail',   name:'사냥의 잔상',       icon:'≡', r:'normal', desc:'이동 속도 +12%'},
    {id:'shatter', name:'파열된 시간',       icon:'⌛', r:'rare',   desc:'스킬 재사용 대기 -18%'},
    {id:'verse',   name:'재생의 문장',       icon:'☘', r:'rare',   desc:'모든 회복 효과 +35%'}
  ];

  var UPGRADES = [
    {id:'atk',    name:'검을 다듬는다', icon:'⚔', desc:'공격력 +3', apply:function(p){ p.atk += 3; }},
    {id:'hp',     name:'숨을 깊게',     icon:'♥', desc:'최대 체력 +22, 즉시 회복', apply:function(p){ p.maxHp += 22; p.hp += 22; }},
    {id:'crit',   name:'약점을 본다',   icon:'✧', desc:'치명타 확률 +5%', apply:function(p){ p.crit += 0.05; }},
    {id:'speed',  name:'손을 빠르게',   icon:'⋙', desc:'공격 속도 +9%', apply:function(p){ p.atkSpeed *= 1.09; }},
    {id:'dash',   name:'가벼운 발',     icon:'⟫', desc:'회피 대기 -12%', apply:function(p){ p.dashCd *= 0.88; }},
    {id:'gauge',  name:'탐식',          icon:'◌', desc:'포식 게이지 획득 +15%', apply:function(p){ p.gaugeMul *= 1.15; }}
  ];

  var JOBS = [
    {id:'cutter', name:'절단자', icon:'⚔', desc:'공격력 +20%, 회피 직후 3초간 주는 피해 +30%',
      apply:function(p){ p.atk *= 1.2; p.afterDashDmg = 1.3; }},
    {id:'chanter', name:'공명술사', icon:'◈', desc:'포식 피해 +30%, 스킬 재사용 대기 -18%',
      apply:function(p){ p.devourMul *= 1.3; p.skillCdMul *= 0.82; }},
    {id:'keeper', name:'잔흔수호자', icon:'◍', desc:'최대 체력 +30%, 받는 피해 -12%, 회복 +30%',
      apply:function(p){ p.maxHp *= 1.3; p.hp = p.maxHp; p.taken *= 0.88; p.healMul = 1.3; }}
  ];

  var STAGES = [
    {
      id:1, name:'부서진 숲', en:'THE SHATTERED GROVE',
      line:'기억이 나무뿌리에 걸려 버린 숲. 바스러진 뿌리 사이로 잔향이 새어 나온다.',
      gimmick:'잔향 균열', gimmickDesc:'12초마다 균열이 열린다. 밟으면 아프지만, 균열 곁에서 흡수한 잔향은 두 배가 된다.',
      tint:'#12312a', tint2:'#07161a', accent:'#4ade80',
      pool:['stalker','stalker','bombard'],
      waves:[
        ['stalker','stalker','stalker','bombard','stalker','stalker'],
        ['stalker','stalker','bombard','regen','stalker','bombard','stalker','stalker'],
        ['stalker','bombard','regen','warden','stalker','bombard','stalker','regen','bombard','stalker']
      ],
      rift:{interval:12, life:8, radius:58, dmg:8}
    },
    {
      id:2, name:'침묵의 성소', en:'THE SILENT SANCTUM',
      line:'기도가 끝난 성소. 아무도 답하지 않았고, 그 침묵이 형태를 얻었다.',
      gimmick:'공명 제단', gimmickDesc:'15초마다 제단이 열린다. 제단 안에서는 스킬 재사용이 35% 빨라진다. 적도 그 안에선 빨라진다.',
      tint:'#241a3d', tint2:'#0b0817', accent:'#a78bfa',
      pool:['warden','regen','bombard','stalker'],
      waves:[
        ['warden','stalker','stalker','stalker','warden','stalker','stalker'],
        ['regen','bombard','bombard','warden','stalker','regen','bombard','stalker','warden'],
        ['stalker','warden','regen','bombard','stalker','warden','regen','bombard','stalker','bombard','warden']
      ],
      altar:{interval:15, life:9, radius:88}
    },
    {
      id:3, name:'무명의 심연', en:'THE NAMELESS ABYSS',
      line:'이름을 잃은 것들이 모이는 바닥. 여기서 죽은 것은 아무도 기억하지 못한다.',
      gimmick:'차원 역전', gimmickDesc:'18초마다 구역이 뒤집힌다. 그 안에서는 모두 느려지고, 그 안에서 얻은 잔향은 1.5배가 된다.',
      tint:'#2a1030', tint2:'#0a0611', accent:'#f472b6',
      pool:['regen','warden','bombard','stalker'],
      waves:[
        ['regen','bombard','stalker','stalker','regen','bombard','stalker','warden','regen'],
        ['warden','regen','bombard','stalker','warden','regen','bombard','warden','stalker','regen'],
        ['stalker','stalker','bombard','warden','regen','bombard','warden','regen','stalker','bombard']
      ],
      inversion:{interval:18, life:10, radius:120}
    }
  ];

  var CALLS = {
    perfect:['역습','완벽한 회피','잔향을 읽었다'],
    crit:['파열','급소','찢겨라'],
    devour:['포식','삼켜라','메아리 폭발'],
    bossBreak:['균열!','무너진다','코어 개방']
  };

  window.DATA = {
    COL:COL, ENEMY_TYPES:ENEMY_TYPES, BOSS:BOSS, SKILLS:SKILLS, RELICS:RELICS,
    UPGRADES:UPGRADES, JOBS:JOBS, STAGES:STAGES, CALLS:CALLS
  };
})();
