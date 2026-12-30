/* world3d · js/data/outfits.js — 의상 목록 [번호, 이름, 등급, 3D 파일 이름] (f = 여, m = 남)
   · index.html 본문에서 그대로 옮긴 표입니다 (2026-12-31 파일 나누기 1단계). 본문 스크립트보다 먼저 불러옵니다.
   · 다른 코드가 부르는 이름이라 바꾸면 안 됩니다: V4_OUTFIT_LIST
   · 번호(첫 칸)는 보유 목록·저장에 쓰이므로 바꾸지 않습니다. 3D 파일 이름은 assets/chars 에 있는 것만 씁니다. */
    /* 67번 (2026-12-28): 확정 의상 · assets/chars/ — 9차 ①: 케이프 여·남 제외 → 여 12 + 남 10 = 22벌 (GLB·썸네일 파일은 보관) */
  var V4_OUTFIT_LIST = {
      f: [
        ['hoodie_skyblue', '하늘색 후드티', '기본', 'f11_hoodie_skyblue'],
        ['coverall', '다크 방진복', '희귀', 'f07_coverall'],
        ['volunteer_vest', '봉사조끼', '일반', 'f12_volunteer_vest_mixamo_pbr_lite'],
        ['kimjang_vest', '김장 조끼', '희귀', 'f_kimjang_vest_mixamo_pbr_lite'],
        ['leggings', '흰티·검정 레깅스', '일반', 'f_leggings_mixamo_pbr_lite'],
        ['quilted_vest', '누빔 조끼', '일반', 'f_quilted_vest_mixamo_pbr_lite'],
        ['shorts_tee', '반팔·반바지', '일반', 'f_shorts_tee_mixamo_pbr_lite'],
        ['overalls', '멜빵바지', '일반', 'f_overalls_mixamo_pbr_lite'],
        ['puffer', '크림 숏패딩', '희귀', 'f_puffer_mixamo_pbr_lite'],
        ['cardigan', '니트 가디건', '일반', 'f_cardigan_mixamo_pbr_lite'],
        ['dress', '퍼프 원피스', '희귀', 'f_dress_mixamo_pbr_lite'],
        ['raincoat', '노란 우비', '희귀', 'f_raincoat_mixamo_pbr_lite']
      ],
      m: [
        ['hoodie_skyblue', '하늘색 후드티', '기본', 'm01_hoodie_skyblue'],
        ['coverall', '다크 방진복', '희귀', 'm06_coverall'],
        ['overalls_tee', '멜빵바지+반팔티', '일반', 'm07_overalls_tee'],
        ['shorts_tee', '반팔 티·반바지', '일반', 'm09_shorts_tee'],
        ['volunteer_vest', '봉사조끼', '일반', 'm_volunteer_vest_mixamo_pbr_lite'],
        ['navy_sweat', '네이비 맨투맨', '일반', 'm_navy_sweat_mixamo_pbr_lite'],
        ['shirt_slacks', '셔츠+슬랙스', '일반', 'm_shirt_slacks_mixamo_pbr_lite'],
        ['trackpants', '흰티·트랙팬츠', '일반', 'm_trackpants_mixamo_pbr_lite'],
        ['puffer', '크림 숏패딩', '희귀', 'm_puffer_mixamo_pbr_lite'],
        ['raincoat', '노란 우비', '희귀', 'm_raincoat_mixamo_pbr_lite']
      ]
    };
