/* world3d · js/data/shop-items.js — 상점 목록과 가격표 (탭 · 의상 · 후원품 · 펫 · 도구)
   · index.html 본문에서 그대로 옮긴 표입니다 (2026-12-31 파일 나누기 1단계). 본문 스크립트보다 먼저 불러옵니다.
   · 다른 코드가 부르는 이름이라 바꾸면 안 됩니다: V4_SHOP_TABS, V4_WEAR_PRICE, V4_GIVE_PRICE, V4_PET_PRICE, V4_TOOL_DEF, V4_TOOL_SKIN, V4_DONATE_DEF
   · 값을 바꿔도 진짜 판매 값은 서버 목록(app_config.shop_catalog)과 같아야 팔립니다. */
  var V4_SHOP_TABS = [
    { k: 'cloth', t: '의상', kinds: ['any'] },
    { k: 'pet', t: '펫', kinds: ['dog', 'cat', 'petitem'] },
    { k: 'donate', t: '후원품', kinds: ['__donate'] },
    { k: 'tool', t: '도구', kinds: ['__tool'] }
  ];

  /* ============================================================
     2026-12-30 상점 가격표 — 의상 · 후원품 · 도구도 동전으로 산다 (펫은 기존 목록 그대로)
       · 값은 아래 표 한 곳. 진짜로 팔리려면 서버 목록(app_config.shop_catalog)에 같은 번호·값이 있어야 한다
       · 가진 것 = 기존 보유 목록(owned_items) 그대로 — 저장 형식(v:1)은 바꾸지 않는다
       · 테스트 페이지(V4SIM.on)에서는 서버에 아무것도 보내지 않고 시험 동전으로만 산다
     ============================================================ */
  /* 동전 1개 = 100원. 값은 2026-12 한국 온라인 상점의 흔한 가격에서 0 두 개를 뺀 것 */
  /* 2027-01-02 가격·등급 다시 정함: 일반 100~700 · 희귀 1,500~3,000 · 전설 6,000 */
  var V4_WEAR_PRICE = { volunteer_vest: 100, shorts_tee: 150, leggings: 200, trackpants: 200, navy_sweat: 300, overalls: 400, overalls_tee: 400, cardigan: 500, shirt_slacks: 600, quilted_vest: 700,
    raincoat: 1500, kimjang_vest: 2000, coverall: 2500, puffer: 3000, dress: 6000 };   // 하늘색 후드티 = 기본(무료) · 같은 옷은 한 번 사면 여·남 함께

  var V4_GIVE_PRICE = { food_bowl: 100, water_bowl: 100, rope_toy: 50, prop_feed_bag: 400, prop_donut_bed: 200, prop_toy_basket: 150, prop_bowl_stand: 350, snowman: 100, prop_hose_reel: 650, prop_blue_tank: 400, prop_wood_bench: 1500, prop_cat_tower: 1700 };

  var V4_PET_PRICE = { dog: 500, cat: 500, pet_raincoat: 170, pet_jersey: 150, pet_flower_collar: 100, pet_check_knit: 170, pet_winter_coat: 1000 };   // 입양비 · 펫 옷 (진짜 게임은 서버 목록 값이 정본 — 테스트 페이지에서만 덮어쓴다)

  var V4_PET_GRADE = { pet_winter_coat: '희귀' };   // 살 수 있는 펫 옷 중 등급 표시 (아이들은 등급을 매기지 않는다)

  var V4_TOOL_DEF = [['homi', '호미', 70], ['shovel', '삽', 100], ['dustpan_orange', '쓰레받기', 80], ['broom', '빗자루', 100]];

  var V4_TOOL_SKIN = [['base', '', '기본', 0], ['mint', '민트 ', '일반', 1], ['gold', '황금 ', '전설', 5000]];

  /* ---------- 84: 후원품(오브제) 탭 목록 ---------- */
  var V4_DONATE_DEF = [
    ['prop_wood_bench', '야외 나무 벤치'], ['prop_cat_tower', '미니 캣타워'], ['prop_donut_bed', '도넛 방석'],
    ['prop_bowl_stand', '2구 밥·물그릇 스탠드'], ['prop_feed_bag', '사료 포대'], ['prop_blue_tank', '파란 대형 물통'],
    ['prop_hose_reel', '정원 호스 릴'], ['prop_toy_basket', '장난감 바구니'], ['snowman', '눈사람'],
    ['food_bowl', '밥그릇'], ['water_bowl', '물그릇'], ['rope_toy', '로프토이']
  ];
