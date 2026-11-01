import net from 'node:net';
import type { IScannerProvider, ScannerResult } from './scanner.interface.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

export class ClamAVScannerAdapter implements IScannerProvider {
  private readonly host: string;
  private readonly port: number;
  private readonly timeoutMs: number;

  constructor(host = env.CLAMAV_HOST, port = env.CLAMAV_PORT, timeoutMs = 15000) {
    this.host = host;
    this.port = port;
    this.timeoutMs = timeoutMs;
  }

  async isAvailable(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(3000);

      socket.connect(this.port, this.host, () => {
        socket.write('nPING\n');
      });

      socket.on('data', (data) => {
        const response = data.toString().trim();
        socket.destroy();
        resolve(response === 'PONG');
      });

      socket.on('error', () => {
        socket.destroy();
        resolve(false);
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });
    });
  }

  async scan(buffer: Buffer, _filename: string): Promise<ScannerResult> {
    return new Promise<ScannerResult>((resolve) => {
      const socket = new net.Socket();
      let responseData = '';
      let isResolved = false;

      const safeResolve = (res: ScannerResult) => {
        if (!isResolved) {
          isResolved = true;
          socket.destroy();
          resolve(res);
        }
      };

      socket.setTimeout(this.timeoutMs);

      socket.connect(this.port, this.host, () => {
        // ClamAV INSTREAM protocol:
        // 1. send 'zINSTREAM\0'
        socket.write('zINSTREAM\0');

        // 2. stream buffer in chunks: [4 bytes uint32 big-endian length][chunk data]
        const CHUNK_SIZE = 64 * 1024;
        let offset = 0;

        while (offset < buffer.length) {
          const length = Math.min(CHUNK_SIZE, buffer.length - offset);
          const chunk = buffer.subarray(offset, offset + length);
          const header = Buffer.alloc(4);
          header.writeUInt32BE(length, 0);

          socket.write(header);
          socket.write(chunk);
          offset += length;
        }

        // 3. terminate stream with 4 zero bytes
        const zeroChunk = Buffer.alloc(4);
        zeroChunk.writeUInt32BE(0, 0);
        socket.write(zeroChunk);
      });

      socket.on('data', (data) => {
        responseData += data.toString('utf8');
      });

      socket.on('end', () => {
        const trimmed = responseData.trim();
        logger.debug(`ClamAV raw response: ${trimmed}`);

        // Parsing response: e.g. "stream: OK" or "stream: Win.Test.EICAR_HDB-1 FOUND"
        if (trimmed.endsWith('OK')) {
          safeResolve({
            clean: true,
            infected: false,
            provider: 'clamav',
            scannedAt: new Date(),
          });
        } else if (trimmed.includes('FOUND')) {
          const match = trimmed.match(/stream:\s*(.+)\s*FOUND/i);
          const virusName = match && match[1] ? match[1].trim() : 'Malware Detected';
          safeResolve({
            clean: false,
            infected: true,
            virusName,
            provider: 'clamav',
            scannedAt: new Date(),
          });
        } else {
          safeResolve({
            clean: false,
            infected: false,
            error: trimmed || 'Unknown ClamAV response',
            provider: 'clamav',
            scannedAt: new Date(),
          });
        }
      });

      socket.on('error', (err) => {
        logger.error('ClamAV TCP socket error:', { error: err.message, host: this.host, port: this.port });
        safeResolve({
          clean: false,
          infected: false,
          error: `ClamAV connection error: ${err.message}`,
          provider: 'clamav',
          scannedAt: new Date(),
        });
      });

      socket.on('timeout', () => {
        logger.warn('ClamAV scan timeout exceeded');
        safeResolve({
          clean: false,
          infected: false,
          error: 'ClamAV scan timeout',
          provider: 'clamav',
          scannedAt: new Date(),
        });
      });
    });
  }
}
