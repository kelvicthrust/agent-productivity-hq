import "./rolldown-runtime.js";
// src/server/service-lines.js
function serviceLines({ socket, maxRead, maxWrite, onMessage }) {
	const decode = new TextDecoder("utf-8", { fatal: true });
	let buffered = "";
	let size = 0;
	socket.on("data", (chunk) => {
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
				const value = JSON.parse(buffered);
				size = 0;
				buffered = "";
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
			if (!socket.writable || socket.writableLength > maxWrite || Buffer.byteLength(line) > maxWrite) throw new Error("HQ service message cannot be sent.");
			await new Promise((resolve, reject) => {
				socket.write(line + "\n", (error) => error ? reject(error) : resolve());
			});
		} catch (error) {
			socket.destroy();
			throw error;
		}
	};
}
var paseoMessageBytes = 8388608;
export { serviceLines as n, paseoMessageBytes as t };
