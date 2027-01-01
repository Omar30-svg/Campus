import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum TicketStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export type TicketDocument = HydratedDocument<Ticket>;

@Schema({
  collection: 'tickets',
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret: Record<string, any>) => {
      ret.id = ret._id?.toString?.() ?? ret.id;
      delete ret._id;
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
export class Ticket {
  id: string;

  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  reference: string;

  @Prop({ required: true, trim: true, maxlength: 180 })
  title: string;

  @Prop({ required: true, trim: true, maxlength: 5000 })
  description: string;

  @Prop({ type: String, enum: TicketStatus, default: TicketStatus.OPEN, index: true })
  status: TicketStatus;

  @Prop({ type: String, enum: Priority, required: true, index: true })
  priority: Priority;

  @Prop({ type: Number, required: true, default: 0 })
  priorityScore: number;

  @Prop({ type: Date, required: true })
  dueAt: Date;

  @Prop({ type: Boolean, default: false, index: true })
  isOverdue: boolean;

  @Prop({ type: Date, default: null })
  escalatedAt: Date | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  authorId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', default: null, index: true })
  technicianId: Types.ObjectId | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Category', required: true, index: true })
  categoryId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Room', required: true, index: true })
  roomId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Equipment', default: null, index: true })
  equipmentId: Types.ObjectId | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Ticket', default: null, index: true })
  duplicateOfId: Types.ObjectId | null;

  @Prop({ type: Number, default: 0, min: 0 })
  similarReportsCount: number;

  @Prop({ type: Date, default: null })
  resolvedAt: Date | null;

  @Prop({ type: Date, default: null })
  closedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export const TicketSchema = SchemaFactory.createForClass(Ticket);

TicketSchema.index({ reference: 'text', title: 'text', description: 'text' });
TicketSchema.index({ status: 1, priority: 1, createdAt: -1 });
TicketSchema.index({ roomId: 1, categoryId: 1, status: 1 });
