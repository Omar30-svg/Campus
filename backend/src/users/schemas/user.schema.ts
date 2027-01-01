import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from '../../common/enums/role.enum';
import { Specialty } from '../../common/enums/specialty.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({
  collection: 'users',
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret: Record<string, any>) => {
      ret.id = ret._id?.toString?.() ?? ret.id;
      delete ret._id;
      delete ret.passwordHash;
      delete ret.refreshTokenHash;
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret: Record<string, any>) => {
      ret.id = ret._id?.toString?.() ?? ret.id;
      return ret;
    },
  },
})
export class User {
  id: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, maxlength: 255 })
  email: string;

  /** Jamais renvoyé : exclu des requêtes par défaut (select: false). */
  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  firstName: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  lastName: string;

  @Prop({ type: String, enum: Role, default: Role.USER })
  role: Role;

  /** Renseignée uniquement pour un TECHNICIAN (sert à l'affectation intelligente). */
  @Prop({ type: String, enum: Specialty, default: null })
  specialty: Specialty | null;

  @Prop({ default: true })
  isActive: boolean;

  /** Hash SHA-256 du refresh token courant (rotation à chaque refresh). */
  @Prop({ type: String, default: null, select: false })
  refreshTokenHash: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
