# 잔향록 — 잔향을 삼키는 자

오리지널 액션 RPG. 외부 라이브러리·외부 이미지·외부 음원 없이 **한 페이지 Canvas 게임**으로 동작한다.
세계관·용어·메커니즘·사운드 전부 이 게임만의 것.

## 실행

- 웹: `index.html`을 정적 호스팅하면 바로 플레이 (GitHub Pages, 어떤 정적 서버든).
- 단일 파일: `python3 build_single.py dist/app/index.html` → HTML 한 장으로 번들.
- 미니앱: `dist/app/index.html`을 Pickle 미니앱으로 등록해 폰에서 바로 플레이.

## 조작

| | 모바일 | PC |
|---|---|---|
| 이동 | 화면 아무 곳이나 드래그 | WASD / 방향키 |
| 기본 공격 | 사거리 안 가장 가까운 적 자동 | 마우스 방향 우선 |
| 회피 | ⟫ 버튼 | Space |
| 포식 | ◉ 버튼 (게이지 30 이상) | E |
| 스킬 | ✦ 버튼 2개 | Q / R |
| 일시정지 | ❚❚ | Esc |

## 전투 규칙

- **잔흔**: 적 사망 시 드롭, 175px 자기장으로 자동 흡수 → **포식 게이지**.
- **포식**: 게이지 30 소비(반경 105px, 피해 35+공격력×2.2, 최대 체력 5% 회복).
- **공명폭주**: 게이지 100 소비(반경 168px, 피해 110+공격력×4.5, 최대 체력 15% 회복, 슬로모션).
- **역습**: 회피 무적 시간에 적 공격을 흘리면 2초간 주는 피해 1.5배 + 게이지 12.
- **브레이크**: 보스 공격을 역습으로 흘리면 브레이크 게이지 충전 → 100에서 3초 무력화(방어 0, 피해 1.5배).
- **성장**: 전투 종료 후 3택 카드(각인/유물/단련), 레벨업마다 단련 3택, 스테이지 1 클리어 후 허상진화 3분기.
- **적 4종**: 균열 추적자(돌진) · 잔향 포격수(광역 포격) · 봉인 수호자(부채꼴 충격파·방어형) · 재생 포식자(근접·자가 회복).
- **스테이지 기믹**: 잔향 균열(밟으면 피해·잔향 2배) / 공명 제단(스킬 쿨 35% 감소, 적도 빨라짐) / 차원 역전(이동 22% 감소·잔향 1.5배).
- **보스 3페이즈**: 기억의 사냥(3연속 베기) → 잔향의 폭풍(3점 폭격) → 존재의 붕괴(추적 레이저).

## 파일 구성

```
index.html          화면 골격 + 오류 오버레이
style.css           UI/카드/타이틀 스타일
js/sfx.js           절차 생성 WebAudio 사운드 (외부 음원 0)
js/data.js          적·보스·스킬·유물·스테이지·전직 데이터
js/game.js          전투 엔진, 렌더링, 입력, 웨이브, UI
build_single.py     단일 HTML 번들러
test/               헤드리스 검증 도구
  stub.js           DOM/Canvas 스텁 + 그리기 호출 레코더
  bot.js            자동 플레이 봇
  run.py            한 판 실행/프레임 캡처
  sim.py            여러 판 밸런스 시뮬레이션
  render.py         기록된 드로우 콜을 PNG로 재구성
screenshots/        검증용 렌더 이미지
```

## 검증

이 작업 환경에서는 로컬 서버를 브라우저가 열 수 없어, QuickJS + DOM/Canvas 스텁으로 게임을 실제로
구동하고(전투·웨이브·보상·보스·승패 전 경로), 매 프레임의 드로우 콜을 기록해 PNG로 재구성했다.

```
python3 test/sim.py 5 900      # 5판 자동 플레이 밸런스 리포트
python3 test/run.py --secs 30 --god --capture 20 --out test/frame.json
python3 test/render.py test/frame.json test/frame.png
```

측정(최종): 웨이브 25~45초, 보스 50~90초, 풀 클리어 6.5~10.5분, 봇 클리어율 40~60%.

## 배포 (GitHub Pages)

```
git init -b main
git add . && git commit -m "잔향록: 오리지널 액션 RPG"
gh repo create silkmini9012-bit/jamhyangrok --public --source=. --push
gh api -X POST repos/silkmini9012-bit/jamhyangrok/pages -f 'source[branch]=main' -f 'source[path]=/'
```
→ `https://silkmini9012-bit.github.io/jamhyangrok/`
