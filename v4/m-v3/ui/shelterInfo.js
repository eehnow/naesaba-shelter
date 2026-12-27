/* 내사바 v4 · m-v3 · 보호소 안내 시트 (헤더의 '내사바' 를 누르면 열림)
   - overlayManager 에 'shelterInfo' 로 등록해 뒤로가기·Esc·바깥 탭·닫기 버튼으로 닫힌다.
   - 소개 · 주소 · 연락처 · 후원 계좌는 저장소(v4 홈 '공식 보호소 안내' · 보호소 기록)에서 확인한 값만 적는다.
     (전화번호·계좌번호는 추측하지 않는다. 바뀌면 아래 SHELTER_INFO 만 고치면 된다.)
   - 계좌번호·전화·카페 주소는 클릭되지 않는 일반 글자(user-select: text)로만 둔다 — 길게 눌러 복사만 가능. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import { esc } from '../data/format.js';
import { BACK_SVG } from './cards.js';

/* 확인 출처
   - v4/m-v3/ui/homeView.js '공식 보호소 안내' (전화 02-2644-2545 · 신한은행 100-025-864908 내사랑바둑이(정경순) ·
     cafe.naver.com/ilovedogbob)
   - 보호소 기록(2026-12-05 확인): 대표 정경순 · 사업자번호 844-80-00834 · 서울시 비영리민간단체 등록 제2161호
   - v4 수정: 상세 주소(지번·층·호수)는 적지 않는다 — 넓은 지역명만 남긴다 */
export const SHELTER_INFO = Object.freeze({
  name: '내사랑바둑이',
  kind: '비영리 민간 유기견 보호소',
  shelter1: '경기도 김포시 양촌읍',
  shelter2: '경기도 김포시 양촌읍',
  office: '서울특별시 양천구',
  ceo: '정경순',
  bizNo: '844-80-00834',
  registration: '서울시 비영리민간단체 등록 제2161호',
  phone: '02-2644-2545',
  cafe: 'cafe.naver.com/ilovedogbob',
  bankName: '신한은행',
  bankAccount: '100-025-864908',
  bankHolder: '내사랑바둑이(정경순)',
  bankDisplay: '신한은행 100-025-864908 내사랑바둑이(정경순)',
});

let el = null;
let built = false;

function bodyHtml() {
  const s = SHELTER_INFO;
  return [
    '<article class="v4-shelter">',
    '  <div class="v4-shelter-head">',
    '    <img class="v4-shelter-ico" src="./icons/icon-192.png" alt="" width="52" height="52" decoding="async">',
    '    <div class="v4-shelter-headtext">',
    '      <h2 class="v4-shelter-title" id="v4-shelter-title">내사랑바둑이 1보호소</h2>',
    '      <p class="v4-shelter-sub">' + esc(s.kind) + ' · 김포 양촌읍</p>',
    '    </div>',
    '  </div>',
    '  <p class="v4-shelter-lead">' + esc(s.name) + '는 유기견을 보호하며 새 가족을 만나게 하는 ' + esc(s.kind) + '예요. 이 앱은 1보호소(경기도 김포시 양촌읍) 아이들의 소식을 전해요.</p>',

    '  <section class="v4-shelter-card" aria-labelledby="v4-shelter-info-h">',
    '    <h3 class="v4-shelter-h" id="v4-shelter-info-h">보호소 정보</h3>',
    '    <dl class="v4-shelter-list">',
    '      <div><dt>1보호소</dt><dd>' + esc(s.shelter1) + '</dd></div>',
    '      <div><dt>2보호소</dt><dd>' + esc(s.shelter2) + '</dd></div>',
    '      <div><dt>사무실</dt><dd>' + esc(s.office) + '</dd></div>',
    '      <div><dt>대표</dt><dd>' + esc(s.ceo) + '</dd></div>',
    '      <div><dt>등록</dt><dd>' + esc(s.registration) + '</dd></div>',
    /* v4.16(55번): 사업자번호는 윗항목과 한 줄 띄워 따로 한 줄로 */
    '      <div class="v4-shelter-biz"><dt>사업자번호</dt><dd>' + esc(s.bizNo) + '</dd></div>',
    '      <div><dt>전화</dt><dd><span class="v4-plain-url">' + esc(s.phone) + '</span></dd></div>',
    '      <div><dt>공식 카페</dt><dd><span class="v4-plain-url">' + esc(s.cafe) + '</span></dd></div>',
    '    </dl>',
    '  </section>',

    '  <section class="v4-shelter-card v4-shelter-donate" aria-labelledby="v4-shelter-donate-h">',
    '    <h3 class="v4-shelter-h" id="v4-shelter-donate-h">후원 계좌</h3>',
    /* v4.16(55번): 계좌는 2줄 — 1줄 은행·계좌번호 / 2줄 예금주(내사랑바둑이(정경순) 단어 잘림 금지 · keep-all) */
    '    <div class="v4-shelter-account">',
    '      <p class="v4-shelter-bank"><span class="v4-plain-url">' + esc(s.bankName + ' ' + s.bankAccount) + '</span></p>',
    '      <p class="v4-shelter-holder"><span class="v4-plain-url">' + esc(s.bankHolder) + '</span></p>',
    '    </div>',
    '    <p class="v4-shelter-hint">계좌번호를 길게 눌러 복사할 수 있어요.</p>',
    '  </section>',

    '  <p class="v4-shelter-note">실제 입양과 후원은 보호소 공식 창구로 안내해요. 앱 안의 가상 아이템(황금 동전 등)은 실제 후원·입양과 무관한 <strong>비금전·비환불</strong> 게임 요소입니다.</p>',
    '</article>',
  ].join('\n');
}

export function initShelterInfo() {
  if (built) return;
  built = true;
  el = document.createElement('section');
  el.className = 'v4-overlay v2-detail-overlay';
  el.id = 'v4-shelter-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v4-shelter-title');
  el.innerHTML =
    '<div class="v2-detail-sheet" role="document">' +
      '<header class="v2-detail-bar">' +
        '<button type="button" class="v2-icon-btn" data-close aria-label="닫기">' + BACK_SVG + '</button>' +
        '<span class="v2-detail-bar-title">보호소 안내</span>' +
        '<span class="v2-icon-spacer" aria-hidden="true"></span>' +
      '</header>' +
      '<div class="v2-detail-body" id="v4-shelter-body">' + bodyHtml() + '</div>' +
    '</div>';

  overlayManager.registerOverlay({
    id: 'shelterInfo',
    el: el,
    dismissible: true,
    ttlMs: 10 * 60 * 1000,
  });

  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('shelterInfo', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('shelterInfo', 'close_button'); }
  });
}

export function open() {
  initShelterInfo();
  overlayManager.openOverlay('shelterInfo');
}

export function close() { overlayManager.closeOverlay('shelterInfo', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('shelterInfo') >= 0; }
