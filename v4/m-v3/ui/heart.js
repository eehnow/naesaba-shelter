/* 내사바 v4 · m-v3 · 좋아요 하트 (v4.14 — 유기견TV 파스텔 에메랄드 퍼스널 컬러)
   - 모든 좋아요 버튼(아이들 피드 · 게시글 · 댓글)이 같은 인라인 SVG 하트를 쓴다(이모지 없음).
   - 색은 CSS 한 곳에서만 정한다(v3.css):
       OFF = 회민트 아웃라인 #8AA8A0 · ON = 파스텔 에메랄드 채움 #42C4A4
       ON 배경 틴트 #E7F8F3 · 테두리 #9FE0CF */
export function likeHeartSvg(size) {
  const s = Number(size) || 16;
  return '<svg class="v4-hrt" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' +
    '<path d="M12 20.4s-7.4-4.5-9.3-8.6C1.3 8.6 3.5 5 6.9 5c2 0 3.7 1.1 5.1 2.8C13.4 6.1 15.1 5 17.1 5c3.4 0 5.6 3.6 4.2 6.8-1.9 4.1-9.3 8.6-9.3 8.6Z"/>' +
  '</svg>';
}
