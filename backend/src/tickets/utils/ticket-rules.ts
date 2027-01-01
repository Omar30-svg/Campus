import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { Specialty } from '../../common/enums/specialty.enum';
import { Priority, TicketStatus } from '../schemas/ticket.schema';

export const SLA_HOURS: Record<Priority, number> = {
  [Priority.CRITICAL]: 4,
  [Priority.HIGH]: 12,
  [Priority.MEDIUM]: 24,
  [Priority.LOW]: 72,
};

export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.OPEN]: [TicketStatus.ASSIGNED, TicketStatus.REJECTED],
  [TicketStatus.ASSIGNED]: [TicketStatus.IN_PROGRESS, TicketStatus.ASSIGNED, TicketStatus.REJECTED],
  [TicketStatus.IN_PROGRESS]: [TicketStatus.RESOLVED, TicketStatus.REJECTED],
  [TicketStatus.RESOLVED]: [TicketStatus.CLOSED, TicketStatus.OPEN],
  [TicketStatus.CLOSED]: [TicketStatus.OPEN],
  [TicketStatus.REJECTED]: [TicketStatus.OPEN],
};

export interface PriorityInput {
  baseSeverity?: number;
  roomCriticality?: number;
  equipmentIsCritical?: boolean;
  similarReportsCount?: number;
  keywordsText?: string;
}

export interface PriorityBreakdown {
  baseSeverityScore: number;
  roomCriticalityScore: number;
  equipmentCriticalBonus: number;
  similarReportsBonus: number;
  urgencyKeywordBonus: number;
  totalScore: number;
  priority: Priority;
}

const URGENCY_KEYWORDS = [
  'incendie',
  'fire',
  'fumée',
  'smoke',
  'gaz',
  'gas',
  'inondation',
  'flood',
  'électrocution',
  'court-circuit',
  'urgent',
  'danger',
  'sécurité',
  'safety',
  'panne totale',
  'examen',
];

export function clampInt(value: number | undefined, min: number, max: number, fallback: number): number {
  if (value === undefined || Number.isNaN(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function calculatePriority(input: PriorityInput): PriorityBreakdown {
  const baseSeverity = clampInt(input.baseSeverity, 1, 3, 2);
  const roomCriticality = clampInt(input.roomCriticality, 1, 3, 1);

  const baseSeverityScore = baseSeverity * 2;
  const roomCriticalityScore = roomCriticality * 2;
  const equipmentCriticalBonus = input.equipmentIsCritical ? 3 : 0;
  const similarReportsBonus = Math.min(Math.max(0, input.similarReportsCount ?? 0), 3);

  const text = (input.keywordsText ?? '').toLowerCase();
  const hasUrgentKeyword = URGENCY_KEYWORDS.some((kw) => text.includes(kw));
  const urgencyKeywordBonus = hasUrgentKeyword ? 2 : 0;

  const totalScore =
    baseSeverityScore +
    roomCriticalityScore +
    equipmentCriticalBonus +
    similarReportsBonus +
    urgencyKeywordBonus;

  return {
    baseSeverityScore,
    roomCriticalityScore,
    equipmentCriticalBonus,
    similarReportsBonus,
    urgencyKeywordBonus,
    totalScore,
    priority: scoreToPriority(totalScore),
  };
}

export function scoreToPriority(score: number): Priority {
  if (score >= 11) return Priority.CRITICAL;
  if (score >= 8) return Priority.HIGH;
  if (score >= 5) return Priority.MEDIUM;
  return Priority.LOW;
}

export function computeSlaDueAt(createdAt: Date, priority: Priority): Date {
  const hours = SLA_HOURS[priority];
  return new Date(createdAt.getTime() + hours * 60 * 60 * 1000);
}

export function formatTicketReference(year: number, seq: number): string {
  return `FIX-${year}-${String(seq).padStart(4, '0')}`;
}

export function assertValidStatusTransition(from: TicketStatus, to: TicketStatus, role: Role): void {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(`Transition de statut non autorisée : ${from} → ${to}`);
  }

  if (to === TicketStatus.REJECTED && role !== Role.MANAGER && role !== Role.ADMIN) {
    throw new ForbiddenException('Seul un responsable ou administrateur peut rejeter un ticket');
  }

  if (to === TicketStatus.ASSIGNED && role !== Role.MANAGER && role !== Role.ADMIN) {
    throw new ForbiddenException('Seul un responsable ou administrateur peut affecter un ticket');
  }
}

export interface TechnicianCandidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  specialty: Specialty | null;
  openTicketsCount: number;
}

export interface RankedTechnician extends TechnicianCandidate {
  specialtyMatch: boolean;
  score: number;
}

/** Classe les techniciens actifs : priorité à la spécialité puis à la charge minimale. */
export function rankTechnicians(
  candidates: TechnicianCandidate[],
  requiredSpecialty?: Specialty | null,
): RankedTechnician[] {
  return candidates
    .map((candidate) => {
      const specialtyMatch = Boolean(requiredSpecialty && candidate.specialty === requiredSpecialty);
      const score = (specialtyMatch ? 100 : 0) - candidate.openTicketsCount * 10;
      return { ...candidate, specialtyMatch, score };
    })
    .sort((a, b) => b.score - a.score || a.openTicketsCount - b.openTicketsCount);
}
