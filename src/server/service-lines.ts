import type { Duplex } from 'node:stream';

// Both limits count UTF-8 bytes before the LF. The caller supplies an authenticated
// socket, owns error/close handling and resumes it once the session is installed.
export function serviceLines({
  socket,
  maxRead,
  maxWrite,
  onMessage,
}: {
  socket: Duplex;
  maxRead: number;
  maxWrite: number;
  onMessage: (message: unknown) => void;
}): (message: unknown) => Promise<void> {
  const decode = new TextDecoder('utf-8', { fatal: true });
  let buffered = '';
  let size = 0;
  socket.on('data', (chunk: Buffer) => {
    try {
      for (let start = 0; start < chunk.length && !socket.destroyed;) {
        const end = chunk.indexOf(10, start);
        const part = chunk.subarray(start, end < 0 ? chunk.length : end);
        size += part.length;
        if (size > maxRead) {
          socket.destroy();
          return;
        }
        buffered += decode.decode(part, { stream: end < 0 });
        if (end < 0) return;
        const value: unknown = JSON.parse(buffered);
        size = 0;
        buffered = '';
        onMessage(value);
        start = end + 1;
      }
    } catch {
      socket.destroy();
    }
  });

  return async (message) => {
    try {
      const line = JSON.stringify(message);
      if (
        !socket.writable ||
        socket.writableLength > maxWrite ||
        Buffer.byteLength(line) > maxWrite
      ) {
        throw new Error('HQ service message cannot be sent.');
      }
      await new Promise<void>((resolve, reject) => {
        socket.write(line + '\n', (error) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      socket.destroy();
      throw error;
    }
  };
}
export const paseoMessageBytes = 8 * 1024 * 1024;
