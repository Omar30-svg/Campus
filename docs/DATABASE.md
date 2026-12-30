# FixIt Campus — Database Design (MongoDB / Mongoose)

All collections include `createdAt` and `updatedAt` via `{ timestamps: true }`. References are stored as `Schema.Types.ObjectId` and validated in services before writes.

## 1. Enumerations
- **Role:** `USER`, `TECHNICIAN`, `MANAGER`, `ADMIN`
- **Specialty:** `IT`, `ELECTRICAL`, `PLUMBING`, `HVAC`, `FURNITURE`, `SECURITY`, `OTHER`
- **RoomType:** `CLASSROOM`, `LAB`, `EXAM_ROOM`, `OFFICE`, `OTHER`
- **TicketStatus:** `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REJECTED`
- **Priority:** `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- **NotificationType:** `TICKET_ASSIGNED`, `STATUS_CHANGED`, `TICKET_REJECTED`, `SLA_OVERDUE`, `DUPLICATE_LINKED`, `NEW_COMMENT`

## 2. Collections

### `users`
| Field | Type | Constraints |
|---|---|---|
| `firstName` | String | required, trimmed |
| `lastName` | String | required, trimmed |
| `email` | String | required, unique, lowercase |
| `passwordHash` | String | required, `select: false` |
| `role` | Role | default `USER` |
| `specialty` | Specialty | optional; required/allowed for `TECHNICIAN` |
| `isActive` | Boolean | default `true` |
| `refreshTokenHash` | String | optional, `select: false` |

### `buildings`
| Field | Type | Constraints |
|---|---|---|
| `name` | String | required |
| `code` | String | required, unique, uppercase |
| `address` | String | optional |
| `isActive` | Boolean | default `true` |

### `rooms`
| Field | Type | Constraints |
|---|---|---|
| `name` | String | required (unique per `buildingId`) |
| `floor` | Number | default `0` |
| `type` | RoomType | required |
| `criticality` | Number | integer `1..3` |
| `buildingId` | ObjectId → `Building` | required, indexed |
| `isActive` | Boolean | default `true` |

### `equipment`
| Field | Type | Constraints |
|---|---|---|
| `name` | String | required |
| `type` | String | required |
| `serialNumber` | String | required, unique |
| `qrCode` | String | unique payload/URL reference |
| `roomId` | ObjectId → `Room` | required, indexed |
| `isCritical` | Boolean | default `false` |
| `isActive` | Boolean | default `true` |

### `categories`
| Field | Type | Constraints |
|---|---|---|
| `name` | String | required, unique |
| `baseSeverity` | Number | integer `1..3` |
| `requiredSpecialty` | Specialty | required |
| `description` | String | optional |
| `isActive` | Boolean | default `true` |

### `counters`
| Field | Type | Constraints |
|---|---|---|
| `_id` | String | e.g., `ticket-2026` |
| `seq` | Number | atomically incremented |

### `tickets`
| Field | Type | Constraints |
|---|---|---|
| `reference` | String | required, unique (`FIX-YYYY-NNNN`) |
| `title` | String | required |
| `description` | String | required |
| `status` | TicketStatus | default `OPEN`, indexed |
| `priority` | Priority | calculated, indexed |
| `priorityScore` | Number | calculated |
| `dueAt` | Date | `createdAt + SLA(priority)` |
| `isOverdue` | Boolean | default `false`, indexed |
| `escalatedAt` | Date | nullable |
| `authorId` | ObjectId → `User` | required, indexed |
| `technicianId` | ObjectId → `User` | nullable, indexed |
| `categoryId` | ObjectId → `Category` | required, indexed |
| `roomId` | ObjectId → `Room` | required, indexed |
| `equipmentId` | ObjectId → `Equipment` | nullable, indexed |
| `duplicateOfId` | ObjectId → `Ticket` | nullable, indexed |
| `similarReportsCount` | Number | default `0` |
| `resolvedAt` | Date | nullable |
| `closedAt` | Date | nullable |

Text index: `{ reference: 'text', title: 'text', description: 'text' }`.
Compound index: `{ status: 1, priority: 1, createdAt: -1 }`.

### `comments`
`ticketId` (indexed), `authorId`, `content`.

### `interventions`
`ticketId` (indexed), `technicianId`, `description`, `startedAt`, `endedAt` (`endedAt > startedAt`), `partsUsed`.

### `ratings`
`ticketId` (unique), `userId`, `score` (`1..5`), `comment`.

### `ticket_history` (immutable)
`ticketId` (indexed), `fromStatus`, `toStatus`, `changedById`, `reason`. No update or delete endpoints.

### `attachments`
`ticketId` (indexed), `uploadedById`, `originalName`, `storedName`, `mimeType`, `size`, `path`.

### `notifications`
`userId` (indexed), `type`, `message`, `ticketId` (optional), `isRead` (default `false`).

### `audit_logs` (immutable)
`actorId`, `action`, `targetType`, `targetId`, `details` (Mixed). Records role changes, user activations/deactivations, and reference data deletions/archives.

## 3. Referential Integrity Policy
- Deleting a `Building`, `Room`, `Equipment`, or `Category` linked to child documents or `Ticket` documents returns **409 Conflict**.
- Archiving sets `isActive = false` so historical tickets keep valid references.
