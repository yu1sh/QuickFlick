/**
 * アプリ領域を「実際に見えている範囲」に合わせる（アドレスバーの出入りや、ホーム画面の名前入力での OS キーボードに追従）。
 * ゲーム中はアプリ内のフリックキーボードを使うので、OS のキーボードは出ない。
 * - Android Chrome: 見える範囲の分だけ visualViewport.height が縮む
 * - iOS Safari: レイアウトは縮まず画面がスクロールされるので、offsetTop 分ずらして固定する
 */
export function trackViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement;
  if (!vv) return;
  const update = () => {
    root.style.setProperty('--app-h', `${vv.height}px`);
    root.style.setProperty('--app-top', `${vv.offsetTop}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}
