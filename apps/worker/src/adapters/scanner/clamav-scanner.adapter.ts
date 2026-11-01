import net from 'node:net';
import type { IScannerProvider, ScannerResult } from './scanner.interface.js';

const DEFAULT_TIMEOUT_MS = 30000; // 30 seconds timeout
const CHUNK_SIZE = 64 * 1024; // 64 KB per chunk

export class ClamAVScannerAdapter implements IScannerProvider {
  private readonly host: string;
  private readonly port: number;
  private readonly timeoutMs: number;

  constructor(host: string = 'localhost', port: number = 3310, timeoutMs: number = DEFAULT_TIMEOUT_MS) {
    this.host = host;
    this.port = port;
    this.timeoutMs = timeoutMs;
  }

  /**
   * Scans a file buffer using ClamAV daemon INSTREAM command over TCP
   */
  public async scan(buffer: Buffer, _filename: string): Promise<ScannerResult> {
    return new Promise<ScannerResult>((resolve, reject) => {
      const socket = new net.Socket();
      let responseData = '';
      let isSettled = false;

      const cleanup = () => {
        socket.removeAllListeners();
        socket.destroy();
      };

      const fail = (err: Error) => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          reject(err);
        }
      };

      socket.setTimeout(this.timeoutMs);

      socket.on('timeout', () => {
        fail(new Error(`ClamAV scan timed out after ${this.timeoutMs}ms for host ${this.host}:${this.port}`));
      });

      socket.on('error', (err) => {
        fail(new Error(`ClamAV TCP connection error on ${this.host}:${this.port}: ${err.message}`));
      });

      socket.on('data', (chunk) => {
        responseData += chunk.toString('utf-8');
      });

      socket.on('end', () => {
        if (isSettled) return;
        isSettled = true;
        cleanup();

        const trimmed = responseData.trim();
        const scannedAt = new Date();

        // Expected response examples:
        // "stream: OK"
        // "stream: Eicar-Test-Signature FOUND"
        // "stream: ... ERROR"
        if (trimmed.includes('FOUND')) {
          const match = trimmed.match(/stream:\s*(.+?)\s+FOUND/i);
          const virusName = match && match[1] ? match[1].trim() : 'Unknown-Threat';
          resolve({
            clean: false,
            infected: true,
            virusName,
            provider: 'clamav',
            scannedAt,
          });
        } else if (trimmed.includes('OK')) {
          resolve({
            clean: true,
            infected: false,
            provider: 'clamav',
            scannedAt,
          });
        } else if (trimmed.includes('ERROR')) {
          resolve({
            clean: false,
            infected: false,
            error: trimmed,
            provider: 'clamav',
            scannedAt,
          });
        } else {
          // Unexpected response format from scanner
          resolve({
            clean: false,
            infected: false,
            error: `Unexpected ClamAV response: "${trimmed}"`,
            provider: 'clamav',
            scannedAt,
          });
        }
      });

      socket.connect(this.port, this.host, () => {
        // Send INSTREAM command with null delimiter
        socket.write('zINSTREAM\0');

        // Stream buffer in chunks
        let offset = 0;
        const totalLength = buffer.length;

        const writeNextChunk = () => {
          while (offset < totalLength) {
            const end = Math.min(offset + CHUNK_SIZE, totalLength);
            const chunk = buffer.subarray(offset, end);
            offset = end;

            // Prefix chunk with 4-byte unsigned integer in big-endian network byte order
            const lengthHeader = Buffer.alloc(4);
            lengthHeader.writeUInt32BE(chunk.length, 0);

            socket.write(lengthHeader);
            const canContinue = socket.write(chunk);

            if (!canContinue) {
              socket.once('drain', writeNextChunk);
              return;
            }
          }

          // Terminate the INSTREAM session with a 4-byte 0 length header
          const zeroLength = Buffer.alloc(4, 0);
          socket.write(zeroLength);
        };

        writeNextChunk();
      });
    });
  }

  /**
   * Health check via ClamAV PING command
   */
  public async isAvailable(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const socket = new net.Socket();
      let response = '';

      const cleanup = () => {
        socket.removeAllListeners();
        socket.destroy();
      };

      socket.setTimeout(5000); // 5s timeout for health check

      socket.on('timeout', () => {
        cleanup();
        resolve(false);
      });

      socket.on('error', () => {
        cleanup();
        resolve(false);
      });

      socket.on('data', (chunk) => {
        response += chunk.toString('utf-8');
      });

      socket.on('end', () => {
        cleanup();
        resolve(response.trim() === 'PONG');
      });

      socket.connect(this.port, this.host, () => {
        socket.write('zPING\0');
      });
    });
  }
}
