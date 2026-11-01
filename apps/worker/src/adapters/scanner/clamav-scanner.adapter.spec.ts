import { describe, it, expect, vi } from 'vitest';
import net from 'node:net';
import { EventEmitter } from 'node:events';
import { ClamAVScannerAdapter } from './clamav-scanner.adapter.js';

vi.mock('node:net');

describe('ClamAVScannerAdapter', () => {
  it('should return clean when ClamAV responds stream: OK', async () => {
    const mockSocket = new EventEmitter() as any;
    mockSocket.write = vi.fn().mockReturnValue(true);
    mockSocket.setTimeout = vi.fn();
    mockSocket.destroy = vi.fn();
    mockSocket.connect = vi.fn((_port, _host, callback) => {
      callback();
      // Simulate daemon replying OK
      mockSocket.emit('data', Buffer.from('stream: OK\n'));
      mockSocket.emit('end');
    });

    vi.mocked(net.Socket).mockReturnValue(mockSocket);

    const adapter = new ClamAVScannerAdapter('localhost', 3310);
    const result = await adapter.scan(Buffer.from('hello world'), 'clean.pdf');

    expect(result.clean).toBe(true);
    expect(result.infected).toBe(false);
    expect(result.provider).toBe('clamav');
  });

  it('should return infected and parse threat name when ClamAV responds stream: FOUND', async () => {
    const mockSocket = new EventEmitter() as any;
    mockSocket.write = vi.fn().mockReturnValue(true);
    mockSocket.setTimeout = vi.fn();
    mockSocket.destroy = vi.fn();
    mockSocket.connect = vi.fn((_port, _host, callback) => {
      callback();
      mockSocket.emit('data', Buffer.from('stream: Win.Trojan.Generic-1234 FOUND\n'));
      mockSocket.emit('end');
    });

    vi.mocked(net.Socket).mockReturnValue(mockSocket);

    const adapter = new ClamAVScannerAdapter('localhost', 3310);
    const result = await adapter.scan(Buffer.from('virus payload'), 'virus.pdf');

    expect(result.clean).toBe(false);
    expect(result.infected).toBe(true);
    expect(result.virusName).toBe('Win.Trojan.Generic-1234');
    expect(result.provider).toBe('clamav');
  });

  it('should return error status when ClamAV responds stream: ERROR', async () => {
    const mockSocket = new EventEmitter() as any;
    mockSocket.write = vi.fn().mockReturnValue(true);
    mockSocket.setTimeout = vi.fn();
    mockSocket.destroy = vi.fn();
    mockSocket.connect = vi.fn((_port, _host, callback) => {
      callback();
      mockSocket.emit('data', Buffer.from('stream: Size limit exceeded ERROR\n'));
      mockSocket.emit('end');
    });

    vi.mocked(net.Socket).mockReturnValue(mockSocket);

    const adapter = new ClamAVScannerAdapter('localhost', 3310);
    const result = await adapter.scan(Buffer.from('big file'), 'file.pdf');

    expect(result.clean).toBe(false);
    expect(result.infected).toBe(false);
    expect(result.error).toContain('ERROR');
  });

  it('should reject with timeout error when socket times out', async () => {
    const mockSocket = new EventEmitter() as any;
    mockSocket.write = vi.fn().mockReturnValue(true);
    mockSocket.setTimeout = vi.fn();
    mockSocket.destroy = vi.fn();
    mockSocket.connect = vi.fn((_port, _host, callback) => {
      callback();
      mockSocket.emit('timeout');
    });

    vi.mocked(net.Socket).mockReturnValue(mockSocket);

    const adapter = new ClamAVScannerAdapter('localhost', 3310, 500);
    await expect(adapter.scan(Buffer.from('test'), 'test.pdf')).rejects.toThrow(
      /timed out/i
    );
  });

  it('should return true on ping when PONG is received', async () => {
    const mockSocket = new EventEmitter() as any;
    mockSocket.write = vi.fn().mockReturnValue(true);
    mockSocket.setTimeout = vi.fn();
    mockSocket.destroy = vi.fn();
    mockSocket.connect = vi.fn((_port, _host, callback) => {
      callback();
      mockSocket.emit('data', Buffer.from('PONG\n'));
      mockSocket.emit('end');
    });

    vi.mocked(net.Socket).mockReturnValue(mockSocket);

    const adapter = new ClamAVScannerAdapter('localhost', 3310);
    const isAvail = await adapter.isAvailable();
    expect(isAvail).toBe(true);
  });
});
