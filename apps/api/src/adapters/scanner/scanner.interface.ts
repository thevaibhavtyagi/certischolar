export interface ScannerResult {
  clean: boolean;
  infected: boolean;
  virusName?: string;
  error?: string;
  provider: string;
  scannedAt: Date;
}

export interface IScannerProvider {
  scan(buffer: Buffer, filename: string): Promise<ScannerResult>;
  isAvailable(): Promise<boolean>;
}
