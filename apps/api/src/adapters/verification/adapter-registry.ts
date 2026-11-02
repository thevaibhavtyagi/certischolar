import { DocumentCategory, type VerificationAdapterInfo } from '@certischolar/shared';
import type { IVerificationAdapter } from './verification-adapter.interface.js';
import { logger } from '../../config/logger.js';

export class VerificationAdapterRegistry {
  private adapters = new Map<string, IVerificationAdapter>();

  public registerAdapter(adapter: IVerificationAdapter): void {
    const isProduction = process.env.NODE_ENV === 'production';

    // Strict Production Block: Simulated verification is forbidden in production
    if (isProduction && adapter.isSimulated()) {
      const errMessage =
        `CRITICAL SECURITY VIOLATION: Simulated verification adapter '${adapter.getIdentifier()}' ` +
        `is strictly prohibited in production environments. System startup aborted.`;
      logger.error(errMessage);
      throw new Error(errMessage);
    }

    this.adapters.set(adapter.getIdentifier(), adapter);
    logger.info(`Verification adapter registered: ${adapter.getIdentifier()} (${adapter.getName()})`, {
      isSimulated: adapter.isSimulated(),
      targetAuthority: adapter.getTargetAuthority(),
      supportedCategories: adapter.getSupportedCategories(),
    });
  }

  public getAdapter(identifier: string): IVerificationAdapter {
    const adapter = this.adapters.get(identifier);
    if (!adapter) {
      throw new Error(`Verification adapter '${identifier}' is not registered`);
    }
    return adapter;
  }

  public hasAdapter(identifier: string): boolean {
    return this.adapters.has(identifier);
  }

  public selectAdapter(
    category: DocumentCategory,
    requestedIdentifier?: string
  ): IVerificationAdapter {
    // 1. If explicit adapter requested by officer, respect if valid
    if (requestedIdentifier) {
      const explicit = this.adapters.get(requestedIdentifier);
      if (explicit && explicit.getSupportedCategories().includes(category)) {
        return explicit;
      }
      if (explicit) {
        logger.warn(
          `Requested adapter '${requestedIdentifier}' does not support category '${category}'. Falling back to default.`
        );
      }
    }

    // 2. Select real/production adapter matching category if available
    for (const adapter of this.adapters.values()) {
      if (!adapter.isSimulated() && adapter.isAvailable() && adapter.getSupportedCategories().includes(category)) {
        return adapter;
      }
    }

    // 3. Fallback to any real adapter for category (even if credentials unconfigured)
    for (const adapter of this.adapters.values()) {
      if (!adapter.isSimulated() && adapter.getSupportedCategories().includes(category)) {
        return adapter;
      }
    }

    // 4. Non-production fallback: Simulated adapter
    if (process.env.NODE_ENV !== 'production') {
      const simulated = this.adapters.get('SIMULATED_PROVIDER');
      if (simulated) {
        return simulated;
      }
    }

    throw new Error(`No verification adapter available for document category: ${category}`);
  }

  public listAdapters(): VerificationAdapterInfo[] {
    return Array.from(this.adapters.values()).map((adapter) => ({
      identifier: adapter.getIdentifier(),
      name: adapter.getName(),
      targetAuthority: adapter.getTargetAuthority(),
      supportedCategories: adapter.getSupportedCategories(),
      isSimulated: adapter.isSimulated(),
      isAvailable: adapter.isAvailable(),
      activeEnvironment: process.env.NODE_ENV || 'development',
    }));
  }

  public clear(): void {
    this.adapters.clear();
  }
}

export const verificationAdapterRegistry = new VerificationAdapterRegistry();
