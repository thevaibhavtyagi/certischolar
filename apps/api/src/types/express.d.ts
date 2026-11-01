import type { UserDocument } from '../models/user.model.js';

declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
      user?: UserDocument;
    }
  }
}

export {};
