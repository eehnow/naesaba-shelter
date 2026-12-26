/* 내사바 v4 · m-v2 · 화면 조각끼리 부르는 작은 연결고리
   셸(shell.js)이 시동할 때 handlers 를 꽂고, 각 뷰는 여기로만 부른다(순환 import 없음). */
let H = {
  setTab: function () {},
  setSubline: function () {},
  openDog: function () {},
  openPost: function () {},
  requestLogin: function () {},
};

export function bindHandlers(h) { H = Object.assign({}, H, h || {}); }
export function setTab(name) { return H.setTab(name); }
export function setSubline(s) { return H.setSubline(s); }
export function openDog(id) { return H.openDog(id); }
export function openPost(id) { return H.openPost(id); }
export function requestLogin(reopen) { return H.requestLogin(reopen); }
