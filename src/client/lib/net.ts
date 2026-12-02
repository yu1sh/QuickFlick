import type { ClientMsg, ServerMsg } from '../../shared/protocol';

export class Net {
  onmessage: (msg: ServerMsg) => void = () => {};
  onclose: () => void = () => {};

  private constructor(private ws: WebSocket) {
    ws.onmessage = (e) => this.onmessage(JSON.parse(e.data));
    ws.onclose = () => this.onclose();
  }

  static open(): Promise<Net> {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    return new Promise((resolve, reject) => {
      ws.onopen = () => resolve(new Net(ws));
      ws.onerror = () => reject(new Error('サーバーにつながりませんでした'));
    });
  }

  send(msg: ClientMsg) {
    this.ws.send(JSON.stringify(msg));
  }

  close() {
    this.ws.onclose = null;
    this.ws.close();
  }
}
