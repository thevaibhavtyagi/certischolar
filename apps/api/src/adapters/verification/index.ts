import { verificationAdapterRegistry } from './adapter-registry.js';
import { SimulatedVerificationAdapter } from './simulated-verification.adapter.js';
import { DigiLockerNadAdapter } from './digilocker-nad.adapter.js';
import { CentralBoardAdapter } from './central-board.adapter.js';
import { StateRevenueAdapter } from './state-revenue.adapter.js';

// Register standard authority adapters
verificationAdapterRegistry.registerAdapter(new DigiLockerNadAdapter());
verificationAdapterRegistry.registerAdapter(new CentralBoardAdapter());
verificationAdapterRegistry.registerAdapter(new StateRevenueAdapter());

// Register simulated adapter strictly in non-production environments
if (process.env.NODE_ENV !== 'production') {
  verificationAdapterRegistry.registerAdapter(new SimulatedVerificationAdapter());
}

export * from './verification-adapter.interface.js';
export * from './adapter-registry.js';
export * from './simulated-verification.adapter.js';
export * from './digilocker-nad.adapter.js';
export * from './central-board.adapter.js';
export * from './state-revenue.adapter.js';
export { verificationAdapterRegistry };
