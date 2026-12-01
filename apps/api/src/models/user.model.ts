import mongoose, { type Document, type Model, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole } from '@certischolar/shared';
import { env } from '../config/env.js';

export interface IUser {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  phone?: string;
  department?: string;
  institution?: string;
  rollNumber?: string;
  profileUpdateCount?: number;
  lastProfileUpdateDate?: Date;
  isActive: boolean;
  mustChangePassword?: boolean;
  invitedBy?: mongoose.Types.ObjectId;
  passwordChangedAt?: Date;
  statusUpdatedAt?: Date;
  statusUpdatedBy?: mongoose.Types.ObjectId;
  lastLogin?: Date;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>;
}

export type UserDocument = Document<mongoose.Types.ObjectId, Record<string, never>, IUser> &
  IUser &
  IUserMethods & {
    _id: mongoose.Types.ObjectId;
  };

export type UserModel = Model<IUser, Record<string, never>, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: 100,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.STUDENT,
      required: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 150,
    },
    institution: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    rollNumber: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    profileUpdateCount: {
      type: Number,
      default: 0,
    },
    lastProfileUpdateDate: {
      type: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    passwordChangedAt: {
      type: Date,
    },
    statusUpdatedAt: {
      type: Date,
    },
    statusUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    lastLogin: {
      type: Date,
    },
    resetPasswordToken: {
      type: String,
      index: true,
    },
    resetPasswordExpires: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpires;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Virtual field for password to handle hashing
userSchema
  .virtual('password')
  .set(function (this: { _password?: string }, password: string) {
    this._password = password;
  })
  .get(function (this: { _password?: string }) {
    return this._password;
  });

// Pre-validate hook to hash password if set or modified before validation triggers
userSchema.pre('validate', async function (next) {
  const self = this as unknown as { _password?: string; passwordHash?: string };
  if (self._password && !self.passwordHash) {
    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    self.passwordHash = await bcrypt.hash(self._password, salt);
    delete self._password;
  }
  next();
});

// Pre-save hook to hash password if set or modified
userSchema.pre('save', async function (next) {
  const self = this as unknown as { _password?: string; passwordHash: string; isModified: (path: string) => boolean };
  if (self._password) {
    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    self.passwordHash = await bcrypt.hash(self._password, salt);
    delete self._password;
  }
  next();
});

// Instance method to compare password
userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

export const User = mongoose.model<IUser, UserModel>('User', userSchema);
