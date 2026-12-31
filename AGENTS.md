# 내사바 보호소 — AI 작업 안내 (OpenCode / DeepSeek)

이 파일만 먼저 읽고, 고칠 파일만 골라 읽으세요. 저장소는 **공개**입니다. 비밀번호·키·개인정보를 어떤 파일이나 커밋에도 넣지 않습니다.

## 최우선 — 할인 시간대 작업 시작 전 우편함 확인
- 피크 시간이 끝나 할인 시간대에 일을 시작할 때는, 어떤 작업보다 먼저 우편함(`AI 우편함/딥시크에게`)의 새 글(.txt·.md·확장자 없음)을 확인하고 시작합니다.
- 새 편지에 요청이 있으면 대기 중인 작업과 함께 묶어 처리합니다.

## 가장 중요한 것
1. **`main` 에 들어가면 바로 라이브**입니다(GitHub Pages). `main` 에 직접 커밋·푸시하지 않습니다. 브랜치 → PR 은 계속 만들어 두되(PR 단위 되돌리기 기록용), 주인은 코드 diff를 직접 검토하지 않습니다.
   - **`world3d-test/`(테스트 페이지)만 수정하는 PR**: 테스트 통과 후 딥시크가 바로 머지해서 주인이 폰에서 `https://eehnow.github.io/naesaba-shelter/world3d-test/` 로 바로 확인합니다.
   - **`world3d-v4/`(라이브 본판) 수정 PR**: 반드시 **주인 OK 후에만** 머지합니다.
   - 클로드 검수는 필수가 아닙니다(문제가 생길 때만 호출).
2. 순서: 테스트 페이지(`world3d-test/`) → 주인이 폰에서 확인 → OK → 라이브(`world3d-v4/`). `world3d-test/run/` 은 3D 스튜디오(동작·의상 보는 곳)입니다.
3. 게임은 **아주 가볍게, 오래된 폰을 포함해 웬만한 폰에서 다 작동**해야 합니다. 큰 파일·라이브러리를 새로 넣지 않습니다.
4. 결제·유료 크레딧·영구 삭제·외부 발송은 하지 않고 주인에게 맡깁니다. 추가 비용 0원.
5. 저장 데이터 `v:1` 형식을 바꾸지 않습니다. **DB에 쓰는 시험 금지.** 서버(Supabase) 키·비밀 키를 AI에게 붙여넣거나 저장소에 넣지 않습니다. 서버 설정·SQL은 주인 확인 없이 건드리지 않습니다.

## 우편함 (주인이 "우편함 확인해"라고 하면)
- 맥에 동기화된 구글 드라이브의 `AI 우편함` 폴더: `find ~ -maxdepth 6 -type d -name "AI 우편함"`. 안 나오면 Google Drive for desktop이 없거나 동기화 전이니 그렇다고 말합니다.
- 그 안의 `딥시크에게`(또는 `딥식에게`) 폴더에서 **새 글 파일부터** 읽고 작업 메모로 씁니다(`.txt`·`.md`·확장자 없는 파일). `.gdoc` 은 링크뿐이라 못 읽으니 글 파일로 달라고 합니다. 이미 답한 편지는 다시 하지 않습니다.
- 결과는 새 파일로, 편지에 적힌 폴더에 넣습니다. 안 적혀 있으면 **`모두에게`**에 넣습니다(`클로드에게`가 아님). 다른 드라이브 폴더는 열지 않습니다.
- 피클 플레이어 작업·빌드는 **`AI 우편함/피클 플레이어/`** 폴더에서만 진행합니다(최신 APK·source.zip·`debug.keystore` 위치). 새 빌드를 올릴 때 이전 버전 APK·source.zip은 휴지통으로 옮겨 정리하고 `debug.keystore`는 유지합니다.
- 주인에게 복사·붙여넣기를 시키지 않습니다.

## 작업 규칙
- 바깥 공간의 이름은 항상 **"운동장"**. 옛 표기(`마`+`당`)는 화면·주석·문서·커밋 어디에도 쓰지 않습니다.
- `V4LEG` 는 0줄 유지. 옛 다리 보정 코드를 되살리지 않습니다.
- 새 이모지를 넣지 않습니다. 화면에는 이미 쓰는 기호(♪ ✕ ↑ ■ · ›)만.
- **지우거나 바꿔치기하기 전에 먼저 확인**받습니다(파일·기능·데이터).
- 필요한 곳만 고칩니다. 파일 전체를 다시 쓰지 않고, 되는 기능은 그대로 둡니다. 덮어쓰기·중복 레이어를 쌓지 말고 있는 코드를 다시 씁니다.
- `js/ui/`, `js/game/` 에는 **function 선언만** 둡니다(본문보다 먼저 읽힙니다).
- 파일을 고치면 `index.html` 의 그 파일 `?v=` 값을 올립니다.
- 한 번에 한 가지 일. 한 PR에는 한 가지 일만 담습니다.
- 다른 AI의 우편함 파일은 건드리지 않습니다. 저장소 코드는 주인이 맡긴 대로 수정합니다.
- 주인 OK 뒤에는 클로드 검수 없이 딥시크가 직접 PR 머지·라이브 확인까지 진행합니다.
- 고친 뒤 검사(Node 필요, 2026-12-31 기준 55개 통과): `node --test world3d-v4/tests/*.test.mjs`
- 검사가 통과해도 실제 폰 확인이 아니면 "폰에서 확인 안 함"이라고 말합니다.

## 파일 지도 (`world3d-v4/`, 테스트 페이지도 비슷한 구조)
- `index.html` : 화면 뼈대, 공용 값, 시작 코드
- `js/data/` : 상점 가격표 · 의상 · 아이 명단 · 지도 모델 · 문구
- `js/ui/` : shop, menu, touch, chat-voice, care-gift, map-screen, records, sound, hud, lottery, account
- `js/game/` : world-build, rooms, yard, props, dogs, farm, characters, net-save, plants, pathfinding, weather-world, online, outfits
- `js/activity/`, `js/core/` : 돌봄 동작, 저장 기본
- `css/game.css` : 화면 모양
- 큰 파일(`world-build.js`, `rooms.js`, `yard.js`, `index.html`, `game.css`)은 검색해서 필요한 부분만 읽습니다.

테스트 페이지는 라이브와 다릅니다(`index.html`, `js/game/dogs.js`·`rooms.js`·`yard.js`, `js/ui/touch.js`, 테스트 전용 `js/movement-old.js`·`studio-trial.js`·`test-extras.js`). **테스트 파일을 라이브에 통째로 복사하지 말고** 바꾼 부분만 옮깁니다. 저장소의 다른 폴더(`v4/`, 루트 `index.html` 등)는 커뮤니티 페이지라 게임 일에서는 건드리지 않습니다.

## 되돌리기
PR 단위로 revert 합니다. 최신 것부터 차례로.

## 남은 일
- 남은 일 목록은 `docs/TODO.md` 로 옮겨 두었습니다. 이 파일에는 적지 않습니다.

## 3D 동작을 구울 때
- `retarget.py` → `meshopt_pack.mjs` 순서. 두 스크립트와 `glbio.py` 는 저장소에 없고 주인이 따로 줍니다. **유료 원본 모델은 저장소·외부에 올리지 않습니다.**
- meshopt 압축은 **버전 0만**(새 버전은 게임이 못 읽음).
- 클립 이름: Walk Trot Gallop Idle Sit Sniff Sleep Belly Jump / ITH_AskToPlay ITH_Bark ITH_Flip ITH_Idle ITH_Lie ITH_LieHappy ITH_Run ITH_Sit ITH_Sleep ITH_Turn ITH_Walk ITH_GivePaw, 고양이 ITH_Stretch.
- 바닥은 y=0, 디딘 발이 바닥 아래로 내려가지 않게.
- 참고 용량: 강아지 한 마리 동작 GLB 약 0.8~1.1MB.

## 주인에게 말할 때
짧고 쉬운 말로, 영어 먼저 그다음 한국어. 정할 것이 있으면 한 번에 하나만 묻습니다.
