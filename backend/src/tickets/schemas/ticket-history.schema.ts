import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { TicketStatus } from './ticket.schema';

export type TicketHistoryDocument = HydratedDocument<TicketHistory>;

/** Historique immuable des transitions de statut d'un ticket. */
@Schema({
  collection: 'ticket_history',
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
})
export class TicketHistory {
  id: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Ticket', required: true, index: true })
  ticketId: Types.ObjectId;

  @Prop({ type: String, enum: TicketStatus, default: null })
  fromStatus: TicketStatus | null;

  @Prop({ type: String, enum: TicketStatus, required: true })
  toStatus: TicketStatus;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  changedById: Types.ObjectId;

  @Prop({ type: String, trim: true, maxlength: 1000, default: null })
  reason: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export const TicketHistorySchema = SchemaFactory.createForClass(TicketHistory);
TicketHistorySchema.index({ ticketId: 1, createdAt: 1 });
