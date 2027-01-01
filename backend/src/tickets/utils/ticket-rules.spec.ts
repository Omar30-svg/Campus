import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { Specialty } from '../../common/enums/specialty.enum';
import { Priority, TicketStatus } from '../schemas/ticket.schema';
import {
  assertValidStatusTransition,
  calculatePriority,
  computeSlaDueAt,
  formatTicketReference,
  rankTechnicians,
  scoreToPriority,
  SLA_HOURS,
} from './ticket-rules';

describe('ticket-rules', () => {
  describe('formatTicketReference', () => {
    it('formats year and padded sequence correctly', () => {
      expect(formatTicketReference(2026, 1)).toBe('FIX-2026-0001');
      expect(formatTicketReference(2027, 42)).toBe('FIX-2027-0042');
      expect(formatTicketReference(2027, 12345)).toBe('FIX-2027-12345');
    });
  });

  describe('scoreToPriority', () => {
    it('maps scores to the expected priority tiers', () => {
      expect(scoreToPriority(2)).toBe(Priority.LOW);
      expect(scoreToPriority(4)).toBe(Priority.LOW);
      expect(scoreToPriority(5)).toBe(Priority.MEDIUM);
      expect(scoreToPriority(7)).toBe(Priority.MEDIUM);
      expect(scoreToPriority(8)).toBe(Priority.HIGH);
      expect(scoreToPriority(10)).toBe(Priority.HIGH);
      expect(scoreToPriority(11)).toBe(Priority.CRITICAL);
      expect(scoreToPriority(15)).toBe(Priority.CRITICAL);
    });
  });

  describe('calculatePriority', () => {
    it('computes breakdown with defaults', () => {
      const result = calculatePriority({});
      expect(result.baseSeverityScore).toBe(4);
      expect(result.roomCriticalityScore).toBe(2);
      expect(result.equipmentCriticalBonus).toBe(0);
      expect(result.similarReportsBonus).toBe(0);
      expect(result.urgencyKeywordBonus).toBe(0);
      expect(result.totalScore).toBe(6);
      expect(result.priority).toBe(Priority.MEDIUM);
    });

    it('boosts score for critical equipment, similar reports, and urgency keywords', () => {
      const result = calculatePriority({
        baseSeverity: 3,
        roomCriticality: 3,
        equipmentIsCritical: true,
        similarReportsCount: 5, // capped at 3
        keywordsText: 'Urgent: fumée détectée dans le local',
      });
      expect(result.baseSeverityScore).toBe(6);
      expect(result.roomCriticalityScore).toBe(6);
      expect(result.equipmentCriticalBonus).toBe(3);
      expect(result.similarReportsBonus).toBe(3);
      expect(result.urgencyKeywordBonus).toBe(2);
      expect(result.totalScore).toBe(20);
      expect(result.priority).toBe(Priority.CRITICAL);
    });

    it('computes LOW priority for minor issue in non-critical room', () => {
      const result = calculatePriority({
        baseSeverity: 1,
        roomCriticality: 1,
      });
      expect(result.totalScore).toBe(4);
      expect(result.priority).toBe(Priority.LOW);
    });
  });

  describe('computeSlaDueAt', () => {
    it('adds exact SLA hours based on priority', () => {
      const created = new Date('2027-01-01T10:00:00.000Z');
      for (const priority of Object.values(Priority)) {
        const due = computeSlaDueAt(created, priority);
        const diffHours = (due.getTime() - created.getTime()) / (60 * 60 * 1000);
        expect(diffHours).toBe(SLA_HOURS[priority]);
      }
    });
  });

  describe('assertValidStatusTransition', () => {
    it('allows valid workflow transitions', () => {
      expect(() =>
        assertValidStatusTransition(TicketStatus.OPEN, TicketStatus.ASSIGNED, Role.MANAGER),
      ).not.toThrow();
      expect(() =>
        assertValidStatusTransition(TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS, Role.TECHNICIAN),
      ).not.toThrow();
      expect(() =>
        assertValidStatusTransition(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, Role.TECHNICIAN),
      ).not.toThrow();
      expect(() =>
        assertValidStatusTransition(TicketStatus.RESOLVED, TicketStatus.CLOSED, Role.USER),
      ).not.toThrow();
      expect(() =>
        assertValidStatusTransition(TicketStatus.CLOSED, TicketStatus.OPEN, Role.USER),
      ).not.toThrow();
    });

    it('throws BadRequestException for invalid transitions', () => {
      expect(() =>
        assertValidStatusTransition(TicketStatus.OPEN, TicketStatus.CLOSED, Role.ADMIN),
      ).toThrow(BadRequestException);
      expect(() =>
        assertValidStatusTransition(TicketStatus.OPEN, TicketStatus.RESOLVED, Role.TECHNICIAN),
      ).toThrow(BadRequestException);
    });

    it('throws ForbiddenException when unauthorized role rejects or assigns', () => {
      expect(() =>
        assertValidStatusTransition(TicketStatus.OPEN, TicketStatus.REJECTED, Role.TECHNICIAN),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertValidStatusTransition(TicketStatus.OPEN, TicketStatus.ASSIGNED, Role.USER),
      ).toThrow(ForbiddenException);
    });
  });

  describe('rankTechnicians', () => {
    it('prioritizes matching specialty and lowest open workload', () => {
      const ranked = rankTechnicians(
        [
          { id: '1', firstName: 'Ali', lastName: 'A', email: 'a@x.tn', specialty: Specialty.PLUMBING, openTicketsCount: 0 },
          { id: '2', firstName: 'Sara', lastName: 'B', email: 'b@x.tn', specialty: Specialty.IT, openTicketsCount: 3 },
          { id: '3', firstName: 'Omar', lastName: 'C', email: 'c@x.tn', specialty: Specialty.IT, openTicketsCount: 1 },
        ],
        Specialty.IT,
      );

      expect(ranked.map((t) => t.id)).toEqual(['3', '2', '1']);
      expect(ranked[0].specialtyMatch).toBe(true);
      expect(ranked[2].specialtyMatch).toBe(false);
    });
  });
});
