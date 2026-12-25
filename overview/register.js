if ('serviceWorker' in navigator) {
  const url = new URL('sw.js',document.currentScript.src);
  const button = document.querySelector('#offline');
  const statusLine = document.querySelector('#status');
  navigator.serviceWorker.register(url).then(()=>navigator.serviceWorker.ready).then(reg => {
    if (!button) return reg.active.postMessage('visit');
    function check(action) {
      const channel = new MessageChannel();
      channel.port1.onmessage = ({data}) => {
        button.hidden = false;
        button.disabled = data;
        button.textContent = data ? 'Alle Spiele offline verfügbar' : 'Alle Spiele herunterladen';
        statusLine.textContent = !data && action==='download' ? 'Download unvollständig. Bitte erneut versuchen.' : '';
        channel.port1.close();
      };
      reg.active.postMessage(action,[channel.port2]);
    }
    button.onclick = () => {
      button.disabled = true;
      statusLine.textContent = 'Spiele werden gespeichert …';
      check('download');
    };
    check('status');
  }).catch(()=>{if(statusLine) statusLine.textContent='Offline-Speicherung ist hier nicht verfügbar.'});
}
